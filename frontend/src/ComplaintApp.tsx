import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

const API = import.meta.env.VITE_API_URL || '/api'

type AuthUser = { id: string; name: string; email: string; role: 'user'|'admin' }
type Complaint = {
  _id: string; ticketId: string; name: string; email: string; category: string
  subject: string; description: string; priority: 'Low'|'Medium'|'High'|'Urgent'
  status: 'Submitted'|'In Review'|'Resolved'|'Closed'; adminResponse: string; createdAt: string
}

const emptyForm = { name: '', email: '', category: 'Infrastructure', subject: '', description: '', priority: 'Medium' }

export default function ComplaintApp() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('caredesk_user')
    return saved ? JSON.parse(saved) : null
  })
  const [token, setToken] = useState(() => localStorage.getItem('caredesk_token') || '')
  const [authMode, setAuthMode] = useState<'login'|'signup'>('login')
  const [accountRole, setAccountRole] = useState<'user'|'admin'>('user')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', adminCode: '' })
  const [view, setView] = useState<'overview'|'submit'|'track'>('overview')
  const [form, setForm] = useState(emptyForm)
  const [ticket, setTicket] = useState('')
  const [tracked, setTracked] = useState<Complaint | null>(null)
  const [mine, setMine] = useState<Complaint[]>([])
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, urgent: 0 })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` })

  const logout = () => {
    localStorage.removeItem('caredesk_token'); localStorage.removeItem('caredesk_user')
    setToken(''); setAuthUser(null); setError(''); setMessage('')
  }

  const authenticate = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const body = authMode === 'signup'
        ? { ...authForm, role: accountRole }
        : { email: authForm.email, password: authForm.password }
      const response = await fetch(`${API}/auth/${authMode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await response.json(); if (!response.ok) throw new Error(data.message)
      localStorage.setItem('caredesk_token', data.token); localStorage.setItem('caredesk_user', JSON.stringify(data.data))
      setToken(data.token); setAuthUser(data.data)
      setAuthForm({ name: '', email: '', password: '', adminCode: '' })
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed') }
    finally { setLoading(false) }
  }

  const loadMine = async () => {
    if (!token) return
    try {
      const response = await fetch(`${API}/complaints/mine`, { headers: authHeaders() })
      const data = await response.json(); if (data.success) setMine(data.data)
    } catch { setError('Unable to load your complaints') }
  }

  const loadAdmin = async () => {
    if (!token) return
    try {
      const [listRes, statsRes] = await Promise.all([
        fetch(`${API}/complaints`, { headers: authHeaders() }),
        fetch(`${API}/complaints/stats`, { headers: authHeaders() }),
      ])
      const list = await listRes.json(); const stat = await statsRes.json()
      if (!listRes.ok) throw new Error(list.message)
      if (list.success) setComplaints(list.data)
      if (stat.success) setStats(stat.data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load administrator data') }
  }

  useEffect(() => {
    if (!authUser) return
    if (authUser.role === 'admin') void loadAdmin()
    else void loadMine()
  }, [authUser, token])

  const submitComplaint = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/complaints`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(form) })
      const data = await response.json(); if (!response.ok) throw new Error(data.message)
      setMessage(`Submitted successfully. Your ticket is ${data.data.ticketId}`); setForm(emptyForm)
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
          <p className="eyebrow">WELCOME TO CAREDESK</p><h2>{authMode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2>
          <div className="role-tabs"><button className={accountRole === 'user' ? 'active' : ''} onClick={() => setAccountRole('user')}>User</button><button className={accountRole === 'admin' ? 'active' : ''} onClick={() => setAccountRole('admin')}>Administrator</button></div>
          {error && <div className="alert error">{error}</div>}{message && <div className="alert success">{message}</div>}
          <form onSubmit={authenticate} className="auth-form">
            {authMode === 'signup' && <label>Full name<input required value={authForm.name} onChange={e => setAuthForm({...authForm, name: e.target.value})} placeholder="Enter your name" /></label>}
            <label>Email address<input required type="email" value={authForm.email} onChange={e => setAuthForm({...authForm, email: e.target.value})} placeholder="you@example.com" /></label>
            <label>Password<input required type="password" minLength={6} value={authForm.password} onChange={e => setAuthForm({...authForm, password: e.target.value})} placeholder="Minimum 6 characters" /></label>
            {authMode === 'signup' && accountRole === 'admin' && <label>Admin signup code<input required type="password" value={authForm.adminCode} onChange={e => setAuthForm({...authForm, adminCode: e.target.value})} placeholder="Enter administrator code" /></label>}
            <button className="primary" disabled={loading}>{loading ? 'Please wait...' : authMode === 'login' ? `Sign in as ${accountRole}` : `Create ${accountRole} account`}</button>
          </form>
          <button className="auth-switch" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setError('') }}>{authMode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button>
        </div>
      </section>
    </main>
  }

  const isAdmin = authUser.role === 'admin'
  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">C</span><div><strong>CareDesk</strong><small>{isAdmin ? 'Administrator' : 'User Dashboard'}</small></div></div>
      <nav>
        {isAdmin ? <button className="nav-active" onClick={loadAdmin}>▦ <span>All Complaints</span></button> : <>
          <button className={view === 'overview' ? 'nav-active' : ''} onClick={() => setView('overview')}>⌂ <span>My Complaints</span></button>
          <button className={view === 'submit' ? 'nav-active' : ''} onClick={() => setView('submit')}>＋ <span>Submit Complaint</span></button>
          <button className={view === 'track' ? 'nav-active' : ''} onClick={() => setView('track')}>⌕ <span>Track Complaint</span></button>
        </>}
      </nav>
      <button className="logout" onClick={logout}>↪ <span>Log out</span></button>
    </aside>

    <section className="content">
      <header><div><p className="eyebrow">{isAdmin ? 'ADMINISTRATION PORTAL' : 'USER PORTAL'}</p><h1>{isAdmin ? 'Admin Dashboard' : view === 'submit' ? 'Submit a Complaint' : view === 'track' ? 'Track a Complaint' : 'My Complaints'}</h1></div><div className="avatar" title={authUser.name}>{authUser.name.charAt(0).toUpperCase()}</div></header>
      {error && <div className="alert error">{error}</div>}{message && <div className="alert success">{message}</div>}

      {isAdmin ? <>
        <div className="stats"><article><span>Total complaints</span><strong>{stats.total}</strong></article><article><span>Open</span><strong>{stats.open}</strong></article><article><span>Resolved</span><strong>{stats.resolved}</strong></article><article className="urgent"><span>Urgent</span><strong>{stats.urgent}</strong></article></div>
        <div className="table-card card"><div className="table-head"><h2>All complaints</h2><button onClick={loadAdmin}>Refresh</button></div>
          {complaints.length === 0 ? <p className="empty">No complaints found.</p> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Complaint</th><th>Priority</th><th>Status</th><th>Response</th><th>Action</th></tr></thead><tbody>
            {complaints.map(item => <tr key={item._id}><td><b>{item.ticketId}</b><small>{item.name}</small></td><td><b>{item.subject}</b><small>{item.category}</small></td>
            <td><select className={`priority-${item.priority.toLowerCase()}`} value={item.priority} onChange={e => updateComplaint(item._id, { priority: e.target.value as Complaint['priority'] })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></td>
            <td><select value={item.status} onChange={e => updateComplaint(item._id, { status: e.target.value as Complaint['status'] })}><option>Submitted</option><option>In Review</option><option>Resolved</option><option>Closed</option></select></td>
            <td><input className="response-input" defaultValue={item.adminResponse} onBlur={e => { if (e.target.value !== item.adminResponse) void updateComplaint(item._id, { adminResponse: e.target.value }) }} placeholder="Write a response..." /></td>
            <td><button className="delete-action" onClick={() => deleteComplaint(item._id, item.ticketId)}>Delete</button></td></tr>)}</tbody></table></div>}
        </div>
      </> : <>
        {view === 'overview' && <div className="table-card card"><div className="table-head"><h2>Recent complaints</h2><button onClick={loadMine}>Refresh</button></div>{mine.length === 0 ? <p className="empty">You have not submitted any complaints.</p> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Subject</th><th>Priority</th><th>Status</th><th>Admin response</th></tr></thead><tbody>{mine.map(item => <tr key={item._id}><td><b>{item.ticketId}</b><small>{new Date(item.createdAt).toLocaleDateString()}</small></td><td><b>{item.subject}</b><small>{item.category}</small></td><td>{item.priority}</td><td><span className={`badge ${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span></td><td>{item.adminResponse || 'Waiting for response'}</td></tr>)}</tbody></table></div>}</div>}
        {view === 'submit' && <form className="card complaint-form" onSubmit={submitComplaint}><div className="grid-two"><label>Full name *<input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Enter your full name" /></label><label>Email address *<input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="you@example.com" /></label></div><div className="grid-two"><label>Category *<select value={form.category} onChange={e => setForm({...form, category: e.target.value})}><option>Infrastructure</option><option>Service</option><option>Product</option><option>Billing</option><option>Other</option></select></label><label>Priority<select value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></label></div><label>Subject *<input required value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Brief summary" /></label><label>Description *<textarea required minLength={10} value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe what happened..." /></label><button className="primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Complaint'} <span>→</span></button></form>}
        {view === 'track' && <div className="track-wrap"><form className="card track-form" onSubmit={trackComplaint}><label>Complaint ticket ID<input value={ticket} onChange={e => setTicket(e.target.value)} placeholder="CMP-00000000-ABCD" required /></label><button className="primary">Track status</button></form>{tracked && <article className="card ticket-card"><div className="ticket-head"><div><span>Ticket</span><h2>{tracked.ticketId}</h2></div><span className={`badge ${tracked.status.toLowerCase().replace(' ', '-')}`}>{tracked.status}</span></div><div className="timeline"><div className="done">Submitted</div><div className={tracked.status !== 'Submitted' ? 'done' : ''}>In Review</div><div className={['Resolved','Closed'].includes(tracked.status) ? 'done' : ''}>Resolved</div></div><div className="detail-grid"><p><span>Subject</span><b>{tracked.subject}</b></p><p><span>Priority</span><b>{tracked.priority}</b></p><p><span>Category</span><b>{tracked.category}</b></p><p><span>Submitted</span><b>{new Date(tracked.createdAt).toLocaleDateString()}</b></p></div>{tracked.adminResponse && <div className="response"><span>Admin response</span><p>{tracked.adminResponse}</p></div>}</article>}</div>}
      </>}
    </section>
  </main>
}
