import { useState } from 'react'
import { api } from './api'
import Dashboard from './Dashboard.jsx'
import Students from './Students.jsx'
import Manage from './Manage.jsx'

const ROLES = { iti_admin: 'ITI Administrator', district_officer: 'District Skill Training Officer', super_admin: 'Super Administrator' }
const PAGES = { iti_admin: ['Dashboard', 'Students'], district_officer: ['Dashboard', 'Students'], super_admin: ['Dashboard', 'ITIs', 'Users'] }

export default function App() {
  const [user, setUser] = useState(JSON.parse(sessionStorage.user || 'null'))
  const [page, setPage] = useState('Dashboard')
  const [note, setNote] = useState(null)
  const [busy, setBusy] = useState(false)
  const notify = (text, bad) => { setNote({ text, bad }); setTimeout(() => setNote(null), 3500) }

  async function login(e) {
    e.preventDefault(); setBusy(true)
    try {
      const data = await api('/login', 'POST', Object.fromEntries(new FormData(e.target)))
      sessionStorage.token = data.token; sessionStorage.user = JSON.stringify(data.user)
      setUser(data.user); setPage('Dashboard')
    } catch (err) { notify(err.message, true) }
    setBusy(false)
  }
  const toast = note && <div role="status" className={note.bad ? 'toast bad' : 'toast'}>{note.text}</div>

  if (!user) return (
    <main className="login">
      <section><h1>ITI ConnectX</h1><p>One shared register of SC/ST trainees across the district’s Industrial Training Institutes.</p></section>
      <form onSubmit={login}>
        <h2>Log in</h2>
        <label>Username<input name="username" required autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        <button disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      {toast}
    </main>)

  return (
    <div className="shell">
      <nav>
        <strong>ITI ConnectX</strong>
        {PAGES[user.role].map(p => <button key={p} className={p === page ? 'on' : ''} onClick={() => setPage(p)}>{p}</button>)}
        <button className="out" onClick={() => { sessionStorage.clear(); setUser(null) }}>Log out</button>
      </nav>
      <main>
        <header><h1>{page}</h1><span>{ROLES[user.role]}: {user.username}</span></header>
        {page === 'Dashboard' && <Dashboard user={user} notify={notify} />}
        {page === 'Students' && <Students user={user} notify={notify} />}
        {(page === 'ITIs' || page === 'Users') && <Manage key={page} type={page} notify={notify} />}
      </main>
      {toast}
    </div>)
}
