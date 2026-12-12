import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

const API = import.meta.env.VITE_API_URL || '/api'

type Complaint = {
  _id: string; ticketId: string; name: string; email: string; category: string
  subject: string; description: string; priority: 'Low'|'Medium'|'High'|'Urgent'
  status: 'Submitted'|'In Review'|'Resolved'|'Closed'; adminResponse: string; createdAt: string
}

const initialForm = { name: '', email: '', category: 'Infrastructure', subject: '', description: '', priority: 'Medium' }

export default function ComplaintApp() {
  const [view, setView] = useState<'submit'|'track'|'admin'>('submit')
  const [form, setForm] = useState(initialForm)
  const [ticket, setTicket] = useState('')
  const [tracked, setTracked] = useState<Complaint|null>(null)
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, urgent: 0 })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const loadAdmin = async () => {
    try {
      const [listRes, statsRes] = await Promise.all([fetch(`${API}/complaints`), fetch(`${API}/complaints/stats`)])
      const list = await listRes.json(); const stat = await statsRes.json()
      if (list.success) setComplaints(list.data)
      if (stat.success) setStats(stat.data)
    } catch { setError('Unable to load complaints') }
  }

  useEffect(() => { if (view === 'admin') void loadAdmin() }, [view])

  const submitComplaint = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('')
    try {
      const response = await fetch(`${API}/complaints`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message)
      setMessage(`Submitted successfully. Your ticket is ${body.data.ticketId}`); setForm(initialForm)
    } catch (err) { setError(err instanceof Error ? err.message : 'Submission failed') }
    finally { setLoading(false) }
  }

  const trackComplaint = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setTracked(null)
    try {
      const response = await fetch(`${API}/complaints/track/${encodeURIComponent(ticket.trim())}`)
      const body = await response.json(); if (!response.ok) throw new Error(body.message)
      setTracked(body.data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Ticket not found') }
  }

  const updateComplaint = async (id: string, updates: Partial<Complaint>) => {
    try {
      const response = await fetch(`${API}/complaints/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) })
      if (!response.ok) throw new Error('Update failed'); await loadAdmin()
    } catch (err) { setError(err instanceof Error ? err.message : 'Update failed') }
  }

  const deleteComplaint = async (id: string, ticketId: string) => {
    if (!window.confirm(`Delete complaint ${ticketId}?`)) return
    try {
      const response = await fetch(`${API}/complaints/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Delete failed')
      setMessage(`Deleted complaint ${ticketId}`)
      await loadAdmin()
    } catch (err) { setError(err instanceof Error ? err.message : 'Delete failed') }
  }

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">C</span><div><strong>CareDesk</strong><small>Complaint Management</small></div></div>
      <nav>
        <button className={view === 'submit' ? 'nav-active' : ''} onClick={() => { setView('submit'); setMessage(''); setError('') }}>＋ <span>Submit Complaint</span></button>
        <button className={view === 'track' ? 'nav-active' : ''} onClick={() => { setView('track'); setError('') }}>⌕ <span>Track Complaint</span></button>
        <button className={view === 'admin' ? 'nav-active' : ''} onClick={() => { setView('admin'); setError('') }}>▦ <span>Admin Dashboard</span></button>
      </nav>
      <div className="support-card"><b>Need help?</b><span>support@caredesk.com</span></div>
    </aside>

    <section className="content">
      <header><div><p className="eyebrow">CAREDESK PORTAL</p><h1>{view === 'submit' ? 'Submit a Complaint' : view === 'track' ? 'Track Your Complaint' : 'Admin Dashboard'}</h1></div><div className="avatar">A</div></header>
      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {view === 'submit' && <form className="card complaint-form" onSubmit={submitComplaint}>
        <div className="grid-two">
          <label>Full name *<input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Enter your full name" /></label>
          <label>Email address *<input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="you@example.com" /></label>
        </div>
        <div className="grid-two">
          <label>Category *<select value={form.category} onChange={e => setForm({...form, category: e.target.value})}><option>Infrastructure</option><option>Service</option><option>Product</option><option>Billing</option><option>Other</option></select></label>
          <label>Priority<select value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></label>
        </div>
        <label>Subject *<input required value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Brief summary" /></label>
        <label>Description *<textarea required minLength={10} value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe what happened..." /></label>
        <button className="primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Complaint'} <span>→</span></button>
      </form>}

      {view === 'track' && <div className="track-wrap">
        <form className="card track-form" onSubmit={trackComplaint}><label>Complaint ticket ID<input value={ticket} onChange={e => setTicket(e.target.value)} placeholder="CMP-00000000-ABCD" required /></label><button className="primary">Track status</button></form>
        {tracked && <article className="card ticket-card">
          <div className="ticket-head"><div><span>Ticket</span><h2>{tracked.ticketId}</h2></div><span className={`badge ${tracked.status.toLowerCase().replace(' ', '-')}`}>{tracked.status}</span></div>
          <div className="timeline"><div className="done">Submitted</div><div className={tracked.status !== 'Submitted' ? 'done' : ''}>In Review</div><div className={['Resolved','Closed'].includes(tracked.status) ? 'done' : ''}>Resolved</div></div>
          <div className="detail-grid"><p><span>Subject</span><b>{tracked.subject}</b></p><p><span>Priority</span><b>{tracked.priority}</b></p><p><span>Category</span><b>{tracked.category}</b></p><p><span>Submitted</span><b>{new Date(tracked.createdAt).toLocaleDateString()}</b></p></div>
          {tracked.adminResponse && <div className="response"><span>Admin response</span><p>{tracked.adminResponse}</p></div>}
        </article>}
      </div>}

      {view === 'admin' && <>
        <div className="stats"><article><span>Total complaints</span><strong>{stats.total}</strong></article><article><span>Open</span><strong>{stats.open}</strong></article><article><span>Resolved</span><strong>{stats.resolved}</strong></article><article className="urgent"><span>Urgent</span><strong>{stats.urgent}</strong></article></div>
        <div className="table-card card"><div className="table-head"><h2>All complaints</h2><button onClick={loadAdmin}>Refresh</button></div>
          {complaints.length === 0 ? <p className="empty">No complaints found.</p> : <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Complaint</th><th>Priority</th><th>Status</th><th>Response</th><th>Action</th></tr></thead><tbody>
            {complaints.map(item => <tr key={item._id}><td><b>{item.ticketId}</b><small>{item.name}</small></td><td><b>{item.subject}</b><small>{item.category}</small></td>
            <td><select className={`priority-${item.priority.toLowerCase()}`} value={item.priority} onChange={e => updateComplaint(item._id, { priority: e.target.value as Complaint['priority'] })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></td>
            <td><select value={item.status} onChange={e => updateComplaint(item._id, { status: e.target.value as Complaint['status'] })}><option>Submitted</option><option>In Review</option><option>Resolved</option><option>Closed</option></select></td>
            <td><input className="response-input" defaultValue={item.adminResponse} onBlur={e => { if (e.target.value !== item.adminResponse) void updateComplaint(item._id, { adminResponse: e.target.value }) }} placeholder="Write a response..." /></td>
            <td><button className="delete-action" onClick={() => deleteComplaint(item._id, item.ticketId)} aria-label={`Delete ${item.ticketId}`}>Delete</button></td></tr>)}
          </tbody></table></div>}
        </div>
      </>}
    </section>
  </main>
}
