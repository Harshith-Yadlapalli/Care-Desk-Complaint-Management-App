import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './Account.css'

const API = import.meta.env.VITE_API_URL || '/api'

type AuthUser = { id: string; name: string; email: string; phone?: string; address?: string; role: 'user'|'admin' }
type Complaint = {
  _id: string; ticketId: string; name: string; email: string; category: string
  subject: string; description: string; priority: 'Low'|'Medium'|'High'|'Urgent'
  status: 'Submitted'|'In Review'|'Resolved'|'Closed'; adminResponse: string; createdAt: string
}
type TrackedComplaint = Pick<Complaint, 'ticketId'|'category'|'subject'|'priority'|'status'|'adminResponse'|'createdAt'>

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
  const [showPassword, setShowPassword] = useState(false)
  const [view, setView] = useState<'overview'|'submit'|'track'|'profile'|'settings'|'createAdmin'>('overview')
  const [form, setForm] = useState(emptyForm)
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '', address: '' })
  const [adminSignupForm, setAdminSignupForm] = useState({ name: '', email: '', password: '' })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [deletePassword, setDeletePassword] = useState('')
  const [ticket, setTicket] = useState('')
  const [tracked, setTracked] = useState<TrackedComplaint | null>(null)
  const [mine, setMine] = useState<Complaint[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [registeredEmails, setRegisteredEmails] = useState<string[]>([])
  const [selectedEmail, setSelectedEmail] = useState('')
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, urgent: 0 })
  const [message, setMessage] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const authHeaders = useCallback(
    () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
    [token],
  )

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
        const data = await response.json()
        if (!response.ok) throw new Error(data.message)
        if (active) setInitialAdminAvailable(data.available)
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Could not check initial administrator setup')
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
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      if (creatingAccount) {
        completeSignIn(data)
        setInitialAdminAvailable(false)
        setMessage(authMode === 'initialAdminSignup' ? 'Initial administrator created and signed in.' : 'Account created and signed in.')
        return
      }
      completeSignIn(data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed') }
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

  const submitComplaint = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage(''); setSubmitSuccess('')
    try {
      const response = await fetch(`${API}/complaints`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(form) })
      const data = await response.json(); if (!response.ok) throw new Error(data.message)
      setSubmitSuccess(`Submitted successfully. Your ticket is ${data.data.ticketId}`); setForm(emptyForm)
      await loadMine()
    } catch (err) { setError(err instanceof Error ? err.message : 'Submission failed') }
    finally { setLoading(false) }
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
              <label>Email address<input required type="email" name={authMode !== 'login' ? 'signup-email' : 'signin-email'} autoComplete="off" value={authForm.email} onChange={e => setAuthForm({...authForm, email: e.target.value})} placeholder="you@example.com" /></label>
              <label>Password<div className="password-field"><input required type={showPassword ? 'text' : 'password'} name={authMode !== 'login' ? 'signup-password' : 'signin-password'} autoComplete={authMode !== 'login' ? 'new-password' : 'off'} minLength={authMode !== 'login' ? 8 : undefined} value={authForm.password} onChange={e => setAuthForm({...authForm, password: e.target.value})} placeholder={authMode !== 'login' ? '8+ characters, uppercase, number, symbol' : 'Enter your password'} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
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
  return <main className="app-shell">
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
        <div className="stats"><article><span>Total complaints</span><strong>{stats.total}</strong></article><article><span>Open</span><strong>{stats.open}</strong></article><article><span>Resolved</span><strong>{stats.resolved}</strong></article><article className="urgent"><span>Urgent</span><strong>{stats.urgent}</strong></article></div>
        <div className="table-card card"><div className="table-head"><h2>All complaints</h2><button onClick={loadAdmin}>Refresh</button></div>
          {complaints.length === 0 ? <p className="empty">No complaints found.</p> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Complaint</th><th>Priority</th><th>Status</th><th>Response</th><th>Action</th></tr></thead><tbody>
            {complaints.map(item => <tr key={item._id}><td><b>{item.ticketId}</b><small>{item.name}</small></td><td><b>{item.subject}</b><small>{item.category}</small></td>
            <td><select className={`priority-${item.priority.toLowerCase()}`} value={item.priority} onChange={e => updateComplaint(item._id, { priority: e.target.value as Complaint['priority'] })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></td>
            <td><select value={item.status} onChange={e => updateComplaint(item._id, { status: e.target.value as Complaint['status'] })}><option>Submitted</option><option>In Review</option><option>Resolved</option><option>Closed</option></select></td>
            <td><input className="response-input" defaultValue={item.adminResponse} onBlur={e => { if (e.target.value !== item.adminResponse) void updateComplaint(item._id, { adminResponse: e.target.value }) }} placeholder="Write a response..." /></td>
            <td><button className="delete-action" onClick={() => deleteComplaint(item._id, item.ticketId)}>Delete</button></td></tr>)}</tbody></table></div>}
        </div>
        <div className="card registered-email-picker">
          <label htmlFor="registered-email">Registered email addresses</label>
          <select id="registered-email" value={selectedEmail} onChange={event => setSelectedEmail(event.target.value)}>
            <option value="">Select a registered email</option>
            {registeredEmails.map(email => <option key={email} value={email}>{email}</option>)}
          </select>
        </div>
      </> : <>
        {view === 'overview' && <div className="table-card card"><div className="table-head"><h2>Recent complaints</h2><button onClick={loadMine}>Refresh</button></div>{mine.length === 0 ? <p className="empty">You have not submitted any complaints.</p> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Subject</th><th>Priority</th><th>Status</th><th>Admin response</th></tr></thead><tbody>{mine.map(item => <tr key={item._id}><td><b>{item.ticketId}</b><small>{new Date(item.createdAt).toLocaleDateString()}</small></td><td><b>{item.subject}</b><small>{item.category}</small></td><td>{item.priority}</td><td><span className={`badge ${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span></td><td>{item.adminResponse || 'Waiting for response'}</td></tr>)}</tbody></table></div>}</div>}
        {view === 'submit' && <form className="card complaint-form" onSubmit={submitComplaint}><div className="grid-two"><label>Full name *<input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Enter your full name" /></label><label>Email address *<input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="you@example.com" /></label></div><div className="grid-two"><label>Category *<select value={form.category} onChange={e => setForm({...form, category: e.target.value})}><option>Infrastructure</option><option>Service</option><option>Product</option><option>Billing</option><option>Other</option></select></label><label>Priority<select value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></label></div><label>Subject *<input required value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Brief summary" /></label><label>Description *<textarea required minLength={10} value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe what happened..." /></label><button className="primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Complaint'} <span>→</span></button></form>}
        {view === 'track' && <div className="track-wrap"><form className="card track-form" onSubmit={trackComplaint}><label>Complaint ticket ID<input value={ticket} onChange={e => setTicket(e.target.value)} placeholder="CMP-YYYYMMDD-XXXXXXXXXXXXXXXX" required /></label><button className="primary">Track status</button></form>{tracked && <article className="card ticket-card"><div className="ticket-head"><div><span>Ticket</span><h2>{tracked.ticketId}</h2></div><span className={`badge ${tracked.status.toLowerCase().replace(' ', '-')}`}>{tracked.status}</span></div><div className="timeline"><div className="done">Submitted</div><div className={tracked.status !== 'Submitted' ? 'done' : ''}>In Review</div><div className={['Resolved','Closed'].includes(tracked.status) ? 'done' : ''}>Resolved</div></div><div className="detail-grid"><p><span>Subject</span><b>{tracked.subject}</b></p><p><span>Priority</span><b>{tracked.priority}</b></p><p><span>Category</span><b>{tracked.category}</b></p><p><span>Submitted</span><b>{new Date(tracked.createdAt).toLocaleDateString()}</b></p></div>{tracked.adminResponse && <div className="response"><span>Admin response</span><p>{tracked.adminResponse}</p></div>}</article>}</div>}
      </>}
    </section>
  </main>
}
