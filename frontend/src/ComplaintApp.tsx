import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import './Account.css'
import './AdminDashboard.css'

const API = import.meta.env.VITE_API_URL || '/api'
const SAVED_LOGIN_EMAILS_KEY = 'caredesk_login_emails'
const API_UNAVAILABLE_MESSAGE = 'Cannot connect to CareDesk. Make sure the backend is running and try again.'

async function readApiResponse<T>(response: Response): Promise<T> {
  const body = await response.text()
  if (!body) {
    throw new Error(response.ok
      ? 'The server returned an empty response.'
      : `The API is unavailable (HTTP ${response.status}). Make sure the backend is running and try again.`)
  }

  try {
    return JSON.parse(body) as T
  } catch {
    throw new Error(response.ok
      ? 'The server returned an invalid response.'
      : `The API is unavailable (HTTP ${response.status}). Make sure the backend is running and try again.`)
  }
}

type AuthUser = { id: string; name: string; email: string; phone?: string; address?: string; role: 'user'|'admin' }
type ComplaintAttachment = { attachmentId: string; filename: string; contentType: string; size: number }
type Complaint = {
  _id: string; ticketId: string; name: string; email: string; category: string
  subject: string; description: string; priority: 'Low'|'Medium'|'High'|'Urgent'
  status: 'Submitted'|'In Review'|'Resolved'|'Closed'; adminResponse: string; createdAt: string
  messages?: ComplaintMessage[]; attachments?: ComplaintAttachment[]
}
type ComplaintMessage = { _id?: string; senderRole: 'user'|'admin'; senderName: string; content: string; createdAt: string }
type TrackedComplaint = Pick<Complaint, 'ticketId'|'category'|'subject'|'priority'|'status'|'adminResponse'|'createdAt'>
type StatusMetric = { label: string; count: number; tone: 'blue'|'amber'|'green' }

function StatusVisualization({ total, metrics }: { total: number; metrics: StatusMetric[] }) {
  const maximum = Math.max(total, 1)

  return <section className="status-visualization card" aria-labelledby="status-visualization-title">
    <div className="visualization-heading">
      <div><p className="eyebrow">CURRENT OVERVIEW</p><h2 id="status-visualization-title">Complaints by status</h2></div>
      <div className="visualization-total"><b>{total}</b><span>Total complaints</span></div>
    </div>
    <div className="visualization-bars">
      {metrics.map(metric => {
        const percentage = total ? Math.round((metric.count / total) * 100) : 0
        return <div className="visualization-row" key={metric.label}>
          <div className="visualization-label"><span>{metric.label}</span><b>{metric.count}</b></div>
          <div className="visualization-track" role="progressbar" aria-label={`${metric.label} complaints`} aria-valuenow={metric.count} aria-valuemin={0} aria-valuemax={maximum}>
            <span className={`visualization-fill ${metric.tone}`} style={{ width: `${percentage}%` }} />
          </div>
          <span className="visualization-percentage">{percentage}%</span>
        </div>
      })}
    </div>
  </section>
}

const emptyForm = { name: '', email: '', category: 'Infrastructure', subject: '', description: '', priority: 'Medium' }

export default function ComplaintApp() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('caredesk_user')
    return saved ? JSON.parse(saved) : null
  })
  const [token, setToken] = useState(() => localStorage.getItem('caredesk_token') || '')
  const [authMode, setAuthMode] = useState<'login'|'signup'|'initialAdminSignup'>('login')
  const [initialAdminAvailable, setInitialAdminAvailable] = useState(false)
  const [loginRole, setLoginRole] = useState<'user'|'admin'>('user')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [savedLoginEmails, setSavedLoginEmails] = useState(() => {
    const savedEmails = localStorage.getItem(SAVED_LOGIN_EMAILS_KEY)
    return savedEmails ? savedEmails.split('\n').filter(Boolean) : []
  })
  const [showSavedEmails, setShowSavedEmails] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [view, setView] = useState<'overview'|'submit'|'track'|'profile'|'settings'|'createAdmin'>('overview')
  const [form, setForm] = useState(emptyForm)
  const [proofFiles, setProofFiles] = useState<File[]>([])
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '', address: '' })
  const [adminSignupForm, setAdminSignupForm] = useState({ name: '', email: '', password: '' })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [deletePassword, setDeletePassword] = useState('')
  const [ticket, setTicket] = useState('')
  const [tracked, setTracked] = useState<TrackedComplaint | null>(null)
  const [mine, setMine] = useState<Complaint[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [selectedComplaintId, setSelectedComplaintId] = useState('')
  const [registeredEmails, setRegisteredEmails] = useState<string[]>([])
  const [selectedEmail, setSelectedEmail] = useState('')
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, urgent: 0 })
  const [message, setMessage] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const conversationRef = useRef<HTMLDivElement>(null)

  const authHeaders = useCallback(
    () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
    [token],
  )

  const rememberLoginEmail = (email: string) => {
    const existingEmails = (localStorage.getItem(SAVED_LOGIN_EMAILS_KEY) || '').split('\n').filter(Boolean)
    const emails = [email, ...existingEmails.filter(savedEmail => savedEmail.toLowerCase() !== email.toLowerCase())].slice(0, 20)
    localStorage.setItem(SAVED_LOGIN_EMAILS_KEY, emails.join('\n'))
    setSavedLoginEmails(emails)
  }

  const logout = () => {
    localStorage.removeItem('caredesk_token'); localStorage.removeItem('caredesk_user')
    setToken(''); setAuthUser(null); setError(''); setMessage('')
    setView('overview')
  }

  const createAdmin = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/auth/admin/signup`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(adminSignupForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setAdminSignupForm({ name: '', email: '', password: '' })
      setMessage(data.message)
      await loadAdmin()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create administrator account') }
    finally { setLoading(false) }
  }

  const completeSignIn = (data: { token: string; data: AuthUser }) => {
    localStorage.setItem('caredesk_token', data.token)
    localStorage.setItem('caredesk_user', JSON.stringify(data.data))
    rememberLoginEmail(data.data.email)
    setToken(data.token)
    setAuthUser(data.data)
    setAuthForm({ name: '', email: '', password: '' })
    setView('overview')
    setProfileForm({
      name: data.data.name,
      email: data.data.email,
      phone: data.data.phone || '',
      address: data.data.address || '',
    })
  }

  useEffect(() => {
    if (authUser) return
    let active = true
    fetch(`${API}/auth/admin/initial-setup`)
      .then(async response => {
        const data = await readApiResponse<{ available: boolean; message?: string }>(response)
        if (!response.ok) throw new Error(data.message || `API request failed (HTTP ${response.status}).`)
        if (active) setInitialAdminAvailable(data.available)
      })
      .catch(err => {
        if (active) setError(err instanceof TypeError ? API_UNAVAILABLE_MESSAGE : err instanceof Error ? err.message : 'Could not check initial administrator setup')
      })
    return () => { active = false }
  }, [authUser])

  const authenticate = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const creatingAccount = authMode !== 'login'
      const body = creatingAccount
        ? authForm
        : { email: authForm.email, password: authForm.password }
      const endpoint = authMode === 'signup'
        ? 'signup'
        : authMode === 'initialAdminSignup'
          ? 'admin/initial-setup'
          : `${loginRole}/login`
      const response = await fetch(`${API}/auth/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await readApiResponse<{ token: string; data: AuthUser; message: string }>(response)
      if (!response.ok) throw new Error(data.message || `Authentication failed (HTTP ${response.status}).`)
      if (creatingAccount) {
        completeSignIn(data)
        setInitialAdminAvailable(false)
        setMessage(authMode === 'initialAdminSignup' ? 'Initial administrator created and signed in.' : 'Account created and signed in.')
        return
      }
      completeSignIn(data)
    } catch (err) { setError(err instanceof TypeError ? API_UNAVAILABLE_MESSAGE : err instanceof Error ? err.message : 'Authentication failed') }
    finally { setLoading(false) }
  }

  const updateProfile = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/auth/me`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(profileForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      completeSignIn(data)
      setMessage('Profile updated successfully.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update profile') }
    finally { setLoading(false) }
  }

  const updatePassword = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('')
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`${API}/auth/me/password`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      completeSignIn(data)
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setMessage('Password updated successfully.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update password') }
    finally { setLoading(false) }
  }

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('')
    if (!window.confirm('Delete your account? Your submitted complaints will be kept with your name and email anonymized.')) return

    setLoading(true)
    try {
      const response = await fetch(`${API}/auth/me`, {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword: deletePassword }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      localStorage.removeItem('caredesk_token')
      localStorage.removeItem('caredesk_user')
      setToken('')
      setAuthUser(null)
      setDeletePassword('')
      setAuthMode('login')
      setMessage(data.message)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete account') }
    finally { setLoading(false) }
  }

  const loadMine = useCallback(async () => {
    if (!token) return
    try {
      const response = await fetch(`${API}/complaints/mine`, { headers: authHeaders() })
      const data = await response.json(); if (data.success) setMine(data.data)
    } catch { setError('Unable to load your complaints') }
  }, [authHeaders, token])

  const loadAdmin = useCallback(async () => {
    if (!token) return
    try {
      const [listRes, statsRes, emailsRes] = await Promise.all([
        fetch(`${API}/complaints`, { headers: authHeaders() }),
        fetch(`${API}/complaints/stats`, { headers: authHeaders() }),
        fetch(`${API}/auth/registered-emails`, { headers: authHeaders() }),
      ])
      const list = await listRes.json(); const stat = await statsRes.json(); const emailList = await emailsRes.json()
      if (!listRes.ok) throw new Error(list.message)
      if (!emailsRes.ok) throw new Error(emailList.message)
      if (list.success) setComplaints(list.data)
      if (stat.success) setStats(stat.data)
      if (emailList.success) setRegisteredEmails(emailList.data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load administrator data') }
  }, [authHeaders, token])

  useEffect(() => {
    if (!authUser) return
    // oxlint-disable-next-line react/set-state-in-effect
    setProfileForm({
      name: authUser.name,
      email: authUser.email,
      phone: authUser.phone || '',
      address: authUser.address || '',
    })
  }, [authUser])

  useEffect(() => {
    if (!authUser) return
    // Load dashboard data after authentication; state changes follow the network responses.
    // oxlint-disable-next-line react/set-state-in-effect
    if (authUser.role === 'admin') void loadAdmin()
    // oxlint-disable-next-line react/set-state-in-effect
    else void loadMine()
  }, [authUser, loadAdmin, loadMine])

  useEffect(() => {
    if (!authUser || authUser.role !== 'admin') return
    const selected = complaints.find(item => item._id === selectedComplaintId) ?? complaints[0]
    const conversation = conversationRef.current
    if (selected && conversation) conversation.scrollTop = conversation.scrollHeight
  }, [authUser, complaints, selectedComplaintId])

  const submitComplaint = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage(''); setSubmitSuccess('')
    try {
      const requestBody = new FormData()
      const complaintDetails = { ...form, name: authUser?.name ?? form.name, email: authUser?.email ?? form.email }
      Object.entries(complaintDetails).forEach(([key, value]) => requestBody.append(key, value))
      proofFiles.forEach(file => requestBody.append('attachments', file))
      const response = await fetch(`${API}/complaints`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: requestBody,
      })
      const data = await response.json(); if (!response.ok) throw new Error(data.message)
      setSubmitSuccess(`Submitted successfully. Your ticket is ${data.data.ticketId}`)
      setForm(emptyForm)
      setProofFiles([])
      await loadMine()
    } catch (err) { setError(err instanceof Error ? err.message : 'Submission failed') }
    finally { setLoading(false) }
  }

  const addProofFiles = (selectedFiles: FileList | File[]) => {
    const files = Array.from(selectedFiles)
    if (files.some(file => !['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type))) {
      setError('Proof files must be PDF, JPEG, PNG, GIF, or WEBP.')
      return
    }
    if (files.some(file => file.size > 5 * 1024 * 1024)) {
      setError('Each proof file must be 5 MB or smaller.')
      return
    }
    if (proofFiles.length + files.length > 5) {
      setError('You can attach up to 5 proof files.')
      return
    }
    setError('')
    setProofFiles(current => [...current, ...files])
  }

  const downloadProof = async (complaintId: string, attachment: ComplaintAttachment) => {
    setError('')
    try {
      const response = await fetch(`${API}/complaints/${complaintId}/attachments/${attachment.attachmentId}`, {
        headers: authHeaders(),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Could not download proof file')
      }
      const fileUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = fileUrl
      link.download = attachment.filename
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not download proof file') }
  }

  const trackComplaint = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setTracked(null)
    try {
      const response = await fetch(`${API}/complaints/track/${encodeURIComponent(ticket.trim())}`)
      const data = await response.json(); if (!response.ok) throw new Error(data.message)
      setTracked(data.data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Ticket not found') }
  }

  const updateComplaint = async (id: string, updates: Partial<Complaint>) => {
    try {
      const response = await fetch(`${API}/complaints/${id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(updates) })
      if (!response.ok) throw new Error('Update failed')
      await loadAdmin()
    } catch (err) { setError(err instanceof Error ? err.message : 'Update failed') }
  }

  const addComplaintMessage = async (id: string, content: string) => {
    const response = await fetch(`${API}/complaints/${id}/messages`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ content }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Message could not be sent')
  }

  const deleteComplaint = async (id: string, ticketId: string) => {
    if (!window.confirm(`Delete complaint ${ticketId}?`)) return
    try {
      const response = await fetch(`${API}/complaints/${id}`, { method: 'DELETE', headers: authHeaders() })
      if (!response.ok) throw new Error('Delete failed')
      setMessage(`Deleted complaint ${ticketId}`); await loadAdmin()
    } catch (err) { setError(err instanceof Error ? err.message : 'Delete failed') }
  }

  if (!authUser) {
    return <main className="auth-page">
      <section className="auth-visual"><div className="brand auth-brand"><span className="brand-mark">C</span><div><strong>CareDesk</strong><small>Complaint Management</small></div></div><div className="auth-art"><span>Resolve</span><h1>Every complaint matters.</h1><p>Submit issues, follow progress, and receive clear administrator responses.</p></div></section>
      <section className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">WELCOME TO CAREDESK</p><h2>{authMode === 'login' ? `${loginRole === 'admin' ? 'Administrator' : 'User'} sign in` : authMode === 'initialAdminSignup' ? 'Create first administrator' : 'Create your account'}</h2>
          {authMode === 'login' && <div className="role-tabs" aria-label="Sign-in portal"><button type="button" className={loginRole === 'user' ? 'active' : ''} aria-pressed={loginRole === 'user'} onClick={() => { setLoginRole('user'); setError(''); setMessage('') }}>User login</button><button type="button" className={loginRole === 'admin' ? 'active' : ''} aria-pressed={loginRole === 'admin'} onClick={() => { setLoginRole('admin'); setError(''); setMessage('') }}>Admin login</button></div>}
          {error && <div className="alert error">{error}</div>}{message && <div className="alert success">{message}</div>}
          {authMode === 'initialAdminSignup' && <p className="verification-note">One-time setup is available only on this computer and closes after the first administrator is created.</p>}
          <>
            <form onSubmit={authenticate} className="auth-form" autoComplete="off">
              {authMode !== 'login' && <label>Full name<input required autoComplete="off" value={authForm.name} onChange={e => setAuthForm({...authForm, name: e.target.value})} placeholder="Enter your name" /></label>}
              <label>Email address{authMode === 'login'
                ? <div className="auth-email-picker" onBlur={event => {
                    const nextTarget = event.relatedTarget
                    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setShowSavedEmails(false)
                  }}>
                    <input required type="email" name="login-email" autoComplete="off" value={authForm.email} onFocus={() => setShowSavedEmails(true)} onChange={event => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" aria-expanded={showSavedEmails} aria-controls="saved-login-emails" />
                    {showSavedEmails && <div className="auth-email-suggestions" id="saved-login-emails" role="listbox" aria-label="Emails saved on this device">
                      {savedLoginEmails.length === 0
                        ? <p>No previously used emails on this device.</p>
                        : savedLoginEmails.map(email => <button key={email} type="button" role="option" aria-selected={authForm.email === email} onMouseDown={event => event.preventDefault()} onClick={() => { setAuthForm({ ...authForm, email }); setShowSavedEmails(false) }}>{email}</button>)}
                    </div>}
                  </div>
                : <input required type="email" name="email" autoComplete="email" value={authForm.email} onChange={event => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" />}</label>
              <label>Password<div className="password-field"><input required type={showPassword ? 'text' : 'password'} name={authMode !== 'login' ? 'password' : 'login-password'} autoComplete="new-password" minLength={authMode !== 'login' ? 8 : undefined} value={authForm.password} onChange={e => setAuthForm({...authForm, password: e.target.value})} placeholder={authMode !== 'login' ? '8+ characters, uppercase, number, symbol' : 'Enter your password'} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
              <button className="primary" disabled={loading}>{loading ? 'Please wait...' : authMode === 'login' ? `Sign in as ${loginRole === 'admin' ? 'administrator' : 'user'}` : authMode === 'initialAdminSignup' ? 'Create administrator' : 'Create account'}</button>
            </form>
            {authMode === 'login' && initialAdminAvailable && <button className="auth-switch" type="button" onClick={() => { setAuthMode('initialAdminSignup'); setAuthForm({ name: '', email: '', password: '' }); setError(''); setMessage('') }}>Create the first administrator</button>}
            {authMode === 'login' && loginRole === 'admin'
              ? <p className="verification-note">Administrator accounts can be created by a signed-in administrator.</p>
              : <button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthForm({ name: '', email: '', password: '' }); setShowPassword(false); setError(''); setMessage('') }}>{authMode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button>}
          </>
        </div>
      </section>
    </main>
  }

  const isAdmin = authUser.role === 'admin'
  const sortedComplaints = [...complaints].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const selectedComplaint = sortedComplaints.find(item => item._id === selectedComplaintId) ?? sortedComplaints[0]
  const userInProgressCount = mine.filter(item => item.status === 'In Review').length
  const userResolvedCount = mine.filter(item => item.status === 'Resolved' || item.status === 'Closed').length
  const userOpenCount = mine.filter(item => item.status === 'Submitted').length
  const priorityComplaints = sortedComplaints.filter(item => item.priority === 'Urgent' || item.priority === 'High').slice(0, 5)
  const inProgressComplaints = sortedComplaints.filter(item => item.status === 'In Review')
  const newComplaints = sortedComplaints.filter(item => item.status === 'Submitted')
  const completedComplaints = sortedComplaints.filter(item => item.status === 'Resolved' || item.status === 'Closed')
  const conversationMessages: ComplaintMessage[] = selectedComplaint
    ? selectedComplaint.messages?.length
      ? selectedComplaint.messages
      : selectedComplaint.adminResponse
        ? [{ senderRole: 'admin', senderName: 'Administrator', content: selectedComplaint.adminResponse, createdAt: selectedComplaint.createdAt }]
        : []
    : []

  return <main className={isAdmin ? 'app-shell admin-shell' : 'app-shell'}>
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">C</span><div><strong>CareDesk</strong><small>{isAdmin ? 'Administrator' : 'User Dashboard'}</small></div></div>
      <nav>
        {isAdmin ? <>
          <button className={view === 'overview' ? 'nav-active' : ''} onClick={() => { setView('overview'); void loadAdmin() }}>▦ <span>All Complaints</span></button>
          <button className={view === 'createAdmin' ? 'nav-active' : ''} onClick={() => setView('createAdmin')}>＋ <span>Create Admin</span></button>
        </> : <>
          <button className={view === 'overview' ? 'nav-active' : ''} onClick={() => setView('overview')}>⌂ <span>My Complaints</span></button>
          <button className={view === 'submit' ? 'nav-active' : ''} onClick={() => setView('submit')}>＋ <span>Submit Complaint</span></button>
          <button className={view === 'track' ? 'nav-active' : ''} onClick={() => setView('track')}>⌕ <span>Track Complaint</span></button>
        </>}
        <button className={view === 'profile' ? 'nav-active' : ''} onClick={() => setView('profile')}>◉ <span>Profile</span></button>
        <button className={view === 'settings' ? 'nav-active' : ''} onClick={() => setView('settings')}>⚙ <span>Settings</span></button>
      </nav>
      <button className="logout" onClick={logout}>↪ <span>Log out</span></button>
    </aside>

    <section className="content">
      <header><div><p className="eyebrow">{isAdmin ? 'ADMINISTRATION PORTAL' : 'USER PORTAL'}</p><h1>{view === 'profile' ? 'Profile' : view === 'settings' ? 'Settings' : isAdmin && view === 'createAdmin' ? 'Create Administrator Account' : isAdmin ? 'Admin Dashboard' : view === 'submit' ? 'Submit a Complaint' : view === 'track' ? 'Track a Complaint' : 'My Complaints'}</h1></div><div className="avatar" title={authUser.name}>{authUser.name.charAt(0).toUpperCase()}</div></header>
      {error && <div className="alert error">{error}</div>}{message && <div className="alert success">{message}</div>}
      {!isAdmin && view === 'submit' && submitSuccess && <div className="alert success">{submitSuccess}</div>}

      {isAdmin && view === 'createAdmin' ? <form className="card complaint-form account-form" onSubmit={createAdmin}>
        <h2>Admin account details</h2>
        <label>Full name<input required maxLength={80} autoComplete="name" value={adminSignupForm.name} onChange={event => setAdminSignupForm({ ...adminSignupForm, name: event.target.value })} placeholder="Enter administrator name" /></label>
        <label>Email address<input required type="email" autoComplete="email" value={adminSignupForm.email} onChange={event => setAdminSignupForm({ ...adminSignupForm, email: event.target.value })} placeholder="admin@example.com" /></label>
        <label>Password<input required type="password" minLength={8} autoComplete="new-password" value={adminSignupForm.password} onChange={event => setAdminSignupForm({ ...adminSignupForm, password: event.target.value })} placeholder="8+ characters, uppercase, number, symbol" /></label>
        <button className="primary" disabled={loading}>{loading ? 'Creating...' : 'Create administrator'}</button>
      </form> : view === 'profile' ? <form className="card complaint-form account-form" onSubmit={updateProfile}>
        <h2>Account details</h2>
        <label>Full name<input required maxLength={80} value={profileForm.name} onChange={event => setProfileForm({ ...profileForm, name: event.target.value })} /></label>
        <label>Email address<input required type="email" value={profileForm.email} onChange={event => setProfileForm({ ...profileForm, email: event.target.value })} /></label>
        <label>Phone number<input type="tel" maxLength={30} autoComplete="tel" value={profileForm.phone} onChange={event => setProfileForm({ ...profileForm, phone: event.target.value })} /></label>
        <label>Address<textarea maxLength={250} autoComplete="street-address" value={profileForm.address} onChange={event => setProfileForm({ ...profileForm, address: event.target.value })} /></label>
        <button className="primary" disabled={loading}>{loading ? 'Saving...' : 'Save profile'}</button>
      </form> : view === 'settings' ? <div className="account-settings">
        <form className="card complaint-form" onSubmit={updatePassword}>
          <h2>Change password</h2>
          <label>Current password<input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={event => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label>
          <label>New password<input required type="password" minLength={8} autoComplete="new-password" value={passwordForm.newPassword} onChange={event => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} placeholder="8+ characters, uppercase, number, symbol" /></label>
          <label>Confirm new password<input required type="password" minLength={8} autoComplete="new-password" value={passwordForm.confirmPassword} onChange={event => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} /></label>
          <button className="primary" disabled={loading}>{loading ? 'Updating...' : 'Update password'}</button>
        </form>
        <form className="card complaint-form danger-zone" onSubmit={deleteAccount}>
          <h2>Delete account</h2>
          <p>Your complaints will be retained, but your name and email will be anonymized.</p>
          <label>Confirm your password<input required type="password" autoComplete="current-password" value={deletePassword} onChange={event => setDeletePassword(event.target.value)} /></label>
          <button className="delete-action" disabled={loading}>{loading ? 'Deleting...' : 'Delete my account'}</button>
        </form>
      </div> : isAdmin ? <>
        <div className="dashboard-metrics" aria-label="Complaint summary">
          <div className="metric-card metric-total"><span className="metric-icon">▤</span><span><small>Total complaints</small><b>{stats.total}</b></span></div>
          <div className="metric-card metric-open"><span className="metric-icon">◷</span><span><small>Open</small><b>{stats.open}</b></span></div>
          <div className="metric-card metric-resolved"><span className="metric-icon">✓</span><span><small>Resolved</small><b>{stats.resolved}</b></span></div>
          <div className="metric-card metric-urgent"><span className="metric-icon">!</span><span><small>Urgent</small><b>{stats.urgent}</b></span></div>
        </div>
        <StatusVisualization total={sortedComplaints.length} metrics={[
          { label: 'New', count: newComplaints.length, tone: 'blue' },
          { label: 'In progress', count: inProgressComplaints.length, tone: 'amber' },
          { label: 'Resolved', count: completedComplaints.length, tone: 'green' },
        ]} />
        <div className="admin-dashboard">
          <div className="admin-worklist">
            <section className="priority-section" aria-labelledby="priority-heading">
              <div className="section-heading">
                <div><p className="eyebrow">NEEDS ATTENTION</p><h2 id="priority-heading">Priority requests <span>({priorityComplaints.length})</span></h2></div>
                <button className="refresh-button" onClick={() => void loadAdmin()}>Refresh</button>
              </div>
              {priorityComplaints.length === 0
                ? <p className="dashboard-empty">No high-priority requests right now.</p>
                : <div className="priority-cards">
                  {priorityComplaints.map((item, index) => <button
                    key={item._id}
                    type="button"
                    className={`priority-card priority-card-${index % 3} ${selectedComplaint?._id === item._id ? 'selected' : ''}`}
                    onClick={() => setSelectedComplaintId(item._id)}
                  >
                    <span className="priority-card-top"><b>{item.ticketId}</b><span className={`priority-pill ${item.priority.toLowerCase()}`}>{item.priority}</span></span>
                    <strong>{item.subject}</strong>
                    <span className="priority-preview">{item.description}</span>
                    <span className="priority-card-bottom"><span>{item.name}</span><span>{new Date(item.createdAt).toLocaleDateString()}</span></span>
                  </button>)}
                </div>}
            </section>

            {[
              { title: 'In progress', items: inProgressComplaints },
              { title: 'New requests', items: newComplaints },
              { title: 'Recently resolved', items: completedComplaints },
            ].map(group => <section className="request-section" key={group.title}>
              <div className="section-heading"><h2>{group.title} <span>({group.items.length})</span></h2></div>
              {group.items.length === 0
                ? <p className="dashboard-empty">Nothing to show here.</p>
                : <div className="request-list">
                  <div className="request-list-heading"><span>Request #</span><span>Topic</span><span>Priority</span><span>Date</span></div>
                  {group.items.map(item => <button
                    key={item._id}
                    type="button"
                    className={`request-row ${selectedComplaint?._id === item._id ? 'selected' : ''}`}
                    onClick={() => setSelectedComplaintId(item._id)}
                  >
                    <span className="request-id" title={item.ticketId}>{item.ticketId}</span>
                    <span className="request-subject"><b>{item.subject}</b><small>{item.name}</small></span>
                    <span><span className={`priority-pill ${item.priority.toLowerCase()}`}>{item.priority}</span></span>
                    <span className="request-date">{new Date(item.createdAt).toLocaleDateString()}</span>
                  </button>)}
                </div>}
            </section>)}
          </div>

          <aside className="complaint-detail card" aria-label="Selected complaint details">
            {selectedComplaint ? <>
              <div className="detail-customer">
                <span className="customer-avatar">{selectedComplaint.name.charAt(0).toUpperCase()}</span>
                <div><h2>{selectedComplaint.name}</h2><p>{selectedComplaint.email}</p></div>
              </div>
              <div className="detail-tabs"><span className="active">Complaint details</span><span>Ticket activity</span></div>
              <section className="detail-summary">
                <div className="detail-summary-title"><h3>{selectedComplaint.subject}</h3><b>{selectedComplaint.ticketId}</b></div>
                <dl>
                  <div><dt>Category</dt><dd>{selectedComplaint.category}</dd></div>
                  <div><dt>Submitted</dt><dd>{new Date(selectedComplaint.createdAt).toLocaleDateString()}</dd></div>
                  <div><dt>Priority</dt><dd><select aria-label="Complaint priority" className={`priority-select priority-${selectedComplaint.priority.toLowerCase()}`} value={selectedComplaint.priority} onChange={event => void updateComplaint(selectedComplaint._id, { priority: event.target.value as Complaint['priority'] })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></dd></div>
                  <div><dt>Status</dt><dd><select aria-label="Complaint status" value={selectedComplaint.status} onChange={event => void updateComplaint(selectedComplaint._id, { status: event.target.value as Complaint['status'] })}><option>Submitted</option><option>In Review</option><option>Resolved</option><option>Closed</option></select></dd></div>
                </dl>
              </section>
              {selectedComplaint.attachments?.length ? <section className="detail-attachments" aria-label="Complaint proof files">
                <h3>Attached proof <span>({selectedComplaint.attachments.length})</span></h3>
                {selectedComplaint.attachments.map(attachment => <button key={attachment.attachmentId} type="button" onClick={() => void downloadProof(selectedComplaint._id, attachment)}>
                  <span aria-hidden="true">▧</span><span>{attachment.filename}<small>{(attachment.size / (1024 * 1024)).toFixed(2)} MB</small></span><b>Download</b>
                </button>)}
              </section> : null}
              <div className="conversation" ref={conversationRef} role="log" aria-label="Complaint conversation">
                <p className="conversation-date">Customer request</p>
                <div className="message-row"><span className="message-avatar">{selectedComplaint.name.charAt(0).toUpperCase()}</span><p>{selectedComplaint.description}</p></div>
                {conversationMessages.map((chatMessage, index) => {
                  const isAdminMessage = chatMessage.senderRole === 'admin'
                  return <div className="conversation-entry" key={chatMessage._id || `${chatMessage.createdAt}-${index}`}>
                    <p className="conversation-date response-date">{chatMessage.senderName} · {chatMessage.createdAt ? new Date(chatMessage.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Administrator response'}</p>
                    <div className={`message-row ${isAdminMessage ? 'admin-message' : ''}`}>
                      {!isAdminMessage && <span className="message-avatar">{chatMessage.senderName.charAt(0).toUpperCase()}</span>}
                      <p>{chatMessage.content}</p>
                      {isAdminMessage && <span className="message-avatar admin-avatar">{chatMessage.senderName.charAt(0).toUpperCase()}</span>}
                    </div>
                  </div>
                })}
              </div>
              <form key={selectedComplaint._id} className="response-composer" onSubmit={async event => {
                event.preventDefault()
                const composer = event.currentTarget
                const formData = new FormData(composer)
                const content = String(formData.get('content') ?? '').trim()
                if (!content || loading) return
                setLoading(true)
                setError('')
                try {
                  await addComplaintMessage(selectedComplaint._id, content)
                  composer.reset()
                  await loadAdmin()
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Message could not be sent')
                } finally {
                  setLoading(false)
                }
              }}>
                <label className="visually-hidden" htmlFor="admin-response">Write an administrator response</label>
                <textarea
                  id="admin-response"
                  name="content"
                  required
                  maxLength={2000}
                  placeholder="Write a message..."
                  onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
                    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                    event.preventDefault()
                    event.currentTarget.form?.requestSubmit()
                  }}
                />
                <button className="send-response" type="submit" aria-label="Send response" disabled={loading}>➤</button>
              </form>
              <button className="detail-delete" onClick={() => void deleteComplaint(selectedComplaint._id, selectedComplaint.ticketId)}>Delete complaint</button>
            </> : <div className="detail-empty"><span>✦</span><h2>Select a request</h2><p>Choose a complaint from your worklist to review its details.</p></div>}
          </aside>
        </div>
        <div className="card registered-email-picker">
          <label htmlFor="registered-email">Registered email addresses</label>
          <select id="registered-email" value={selectedEmail} onChange={event => setSelectedEmail(event.target.value)}>
            <option value="">Select a registered email</option>
            {registeredEmails.map(email => <option key={email} value={email}>{email}</option>)}
          </select>
        </div>
      </> : <>
        {view === 'overview' && <>
          <section className="user-welcome">
            <div>
              <p className="eyebrow">YOUR SUPPORT SPACE</p>
              <h2>Welcome back, {authUser.name.split(' ')[0]}!</h2>
              <p>Submit a complaint and follow every update from your personal dashboard.</p>
              <button className="primary" onClick={() => { setView('submit'); setSubmitSuccess('') }}>＋ Submit a complaint <span>→</span></button>
            </div>
            <div className="welcome-shield" aria-hidden="true">✓</div>
          </section>
          <div className="user-metrics" aria-label="Your complaint summary">
            <div className="user-metric"><span className="metric-icon blue-icon">▤</span><span><small>My complaints</small><b>{mine.length}</b></span></div>
            <div className="user-metric"><span className="metric-icon green-icon">◷</span><span><small>In progress</small><b>{userInProgressCount}</b></span></div>
            <div className="user-metric"><span className="metric-icon purple-icon">✓</span><span><small>Resolved</small><b>{userResolvedCount}</b></span></div>
            <div className="user-metric"><span className="metric-icon orange-icon">!</span><span><small>Open</small><b>{userOpenCount}</b></span></div>
          </div>
          <StatusVisualization total={mine.length} metrics={[
            { label: 'New', count: userOpenCount, tone: 'blue' },
            { label: 'In progress', count: userInProgressCount, tone: 'amber' },
            { label: 'Resolved', count: userResolvedCount, tone: 'green' },
          ]} />
          <div className="table-card card">
            <div className="table-head"><h2>My complaints</h2><button onClick={() => void loadMine()}>Refresh</button></div>
            {mine.length === 0 ? <div className="empty-state"><span className="empty-state-icon">▤</span><h3>No complaints yet</h3><p>When you submit a complaint, you can follow its progress here.</p><button className="secondary-action" onClick={() => setView('submit')}>Submit your first complaint</button></div> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Subject</th><th>Priority</th><th>Status</th><th>Proof</th><th>Admin response</th></tr></thead><tbody>{mine.map(item => <tr key={item._id}>
              <td><b>{item.ticketId}</b><small>{new Date(item.createdAt).toLocaleDateString()}</small></td>
              <td><b>{item.subject}</b><small>{item.category}</small></td>
              <td>{item.priority}</td>
              <td><span className={`badge ${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span></td>
              <td>{item.attachments?.length ? <div className="table-proof-list">{item.attachments.map(attachment => <button key={attachment.attachmentId} type="button" onClick={() => void downloadProof(item._id, attachment)}>{attachment.filename}</button>)}</div> : '—'}</td>
              <td>{item.adminResponse || 'Waiting for response'}</td>
            </tr>)}</tbody></table></div>}
          </div>
        </>}
        {view === 'submit' && <div className="submit-layout">
          <aside className="submit-prompt">
            <div className="submit-illustration" aria-hidden="true">
              <div className="illustration-paper"><i /><i /><i /><i /></div>
              <span className="illustration-alert">!</span>
              <span className="illustration-leaf leaf-left">✦</span>
              <span className="illustration-leaf leaf-right">✦</span>
            </div>
            <h2>Let us know your concern</h2>
            <p>We're here to help. Submit your complaint and we'll take care of it.</p>
            <div className="submit-secure-note"><span>✓</span> Your information is handled securely</div>
          </aside>
          <section className="submit-card card">
            <div className="submit-card-heading"><h2>Submit a Complaint</h2><p>Share the details and attach any proof that can help us investigate.</p></div>
            <form className="complaint-form submit-form" onSubmit={submitComplaint}>
              <div className="grid-two">
                <label>Category <span className="required-mark">*</span>
                  <select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>
                    <option>Infrastructure</option><option>Service</option><option>Product</option><option>Billing</option><option>Other</option>
                  </select>
                </label>
                <label>Priority <span className="required-mark">*</span>
                  <select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}>
                    <option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
                  </select>
                </label>
              </div>
              <label>Subject <span className="required-mark">*</span>
                <input required maxLength={140} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} placeholder="Enter a short subject" />
              </label>
              <label>Description <span className="required-mark">*</span>
                <textarea required minLength={10} maxLength={2000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Describe your issue in detail..." />
              </label>
              <div className="proof-field">
                <span className="proof-label">Proof <span className="optional-mark">(optional)</span></span>
                <label
                  className={`proof-dropzone ${isDraggingFiles ? 'dragging' : ''}`}
                  htmlFor="proof-files"
                  onDragEnter={event => { event.preventDefault(); setIsDraggingFiles(true) }}
                  onDragOver={event => event.preventDefault()}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={event => {
                    event.preventDefault()
                    setIsDraggingFiles(false)
                    addProofFiles(event.dataTransfer.files)
                  }}
                >
                  <input
                    id="proof-files"
                    className="visually-hidden"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/gif,image/webp"
                    multiple
                    onChange={event => {
                      if (event.target.files) addProofFiles(event.target.files)
                      event.target.value = ''
                    }}
                  />
                  <span className="proof-upload-icon" aria-hidden="true">↥</span>
                  <span><b>Drag and drop files here or <strong>browse</strong></b><small>PDF, JPEG, PNG, GIF or WEBP · up to 5 MB each · max 5 files</small></span>
                </label>
                {proofFiles.length > 0 && <ul className="proof-file-list">
                  {proofFiles.map((file, index) => <li key={`${file.name}-${file.lastModified}-${index}`}>
                    <span className="proof-file-icon" aria-hidden="true">▧</span>
                    <span className="proof-file-name"><b>{file.name}</b><small>{(file.size / (1024 * 1024)).toFixed(2)} MB</small></span>
                    <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setProofFiles(current => current.filter((_, fileIndex) => fileIndex !== index))}>×</button>
                  </li>)}
                </ul>}
              </div>
              <button className="primary submit-action" disabled={loading}>{loading ? 'Submitting...' : '➤  Submit Complaint'}</button>
            </form>
          </section>
        </div>}
        {view === 'track' && <div className="track-wrap"><form className="card track-form" onSubmit={trackComplaint}><label>Complaint ticket ID<input value={ticket} onChange={e => setTicket(e.target.value)} placeholder="CMP-YYYYMMDD-XXXXXXXXXXXXXXXX" required /></label><button className="primary">Track status</button></form>{tracked && <article className="card ticket-card"><div className="ticket-head"><div><span>Ticket</span><h2>{tracked.ticketId}</h2></div><span className={`badge ${tracked.status.toLowerCase().replace(' ', '-')}`}>{tracked.status}</span></div><div className="timeline"><div className="done">Submitted</div><div className={tracked.status !== 'Submitted' ? 'done' : ''}>In Review</div><div className={['Resolved','Closed'].includes(tracked.status) ? 'done' : ''}>Resolved</div></div><div className="detail-grid"><p><span>Subject</span><b>{tracked.subject}</b></p><p><span>Priority</span><b>{tracked.priority}</b></p><p><span>Category</span><b>{tracked.category}</b></p><p><span>Submitted</span><b>{new Date(tracked.createdAt).toLocaleDateString()}</b></p></div>{tracked.adminResponse && <div className="response"><span>Admin response</span><p>{tracked.adminResponse}</p></div>}</article>}</div>}
      </>}
    </section>
  </main>
}
