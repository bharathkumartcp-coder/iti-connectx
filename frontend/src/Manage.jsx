import { useEffect, useState } from 'react'
import { api } from './api'

export default function Manage({ type, notify }) {
  const isUsers = type === 'Users'
  const path = isUsers ? '/users' : '/itis'
  const [rows, setRows] = useState(null)
  const [itis, setItis] = useState([])
  const [edit, setEdit] = useState(null)
  const load = () => Promise.all([api(path), api('/itis')])
    .then(([r, i]) => { setRows(r); setItis(i) }).catch(e => notify(e.message, true))
  useEffect(() => { load() }, [])

  async function save(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    data.active = data.active === 'on'
    try {
      await api(path + (edit.id ? '/' + edit.id : ''), edit.id ? 'PUT' : 'POST', data)
      notify('Saved'); setEdit(null); load()
    } catch (err) { notify(err.message, true) }
  }
  if (!rows) return <p>Loading…</p>
  return <>
    <div className="tools"><button onClick={() => setEdit({ active: true, role: 'iti_admin' })}>{isUsers ? 'Add user' : 'Add ITI'}</button></div>
    <div className="scroll"><table>
      <thead><tr><th>{isUsers ? 'Username' : 'ITI name'}</th>{isUsers && <><th>Role</th><th>ITI</th></>}<th>Access</th><th>Actions</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>
        <td>{r.username || r.name}</td>
        {isUsers && <><td>{r.role.replace('_', ' ')}</td><td>{itis.find(i => i.id === r.iti_id)?.name}</td></>}
        <td>{r.active ? 'Enabled' : 'Disabled'}</td>
        <td><button onClick={() => setEdit(r)}>Edit</button></td>
      </tr>)}</tbody>
    </table></div>
    {edit && <div className="overlay"><form className="panel" onSubmit={save}>
      <h2>{edit.id ? 'Edit' : 'Add'} {isUsers ? 'user' : 'ITI'}</h2>
      {isUsers ? <>
        <label>Username<input name="username" required defaultValue={edit.username} /></label>
        <label>{edit.id ? 'New password (optional)' : 'Password'}<input name="password" type="password" minLength="8" required={!edit.id} autoComplete="new-password" /></label>
        <label>Role<select name="role" defaultValue={edit.role}>
          <option value="iti_admin">ITI Administrator</option><option value="district_officer">District Officer</option><option value="super_admin">Super Administrator</option></select></label>
        <label>ITI (for ITI administrators)<select name="iti_id" defaultValue={edit.iti_id || ''}>
          <option value="">None</option>{itis.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
      </> : <label>ITI name<input name="name" required defaultValue={edit.name} /></label>}
      {(isUsers || edit.id) && <label className="check"><input type="checkbox" name="active" defaultChecked={!!edit.active} />Access enabled</label>}
      <button>Save</button><button type="button" onClick={() => setEdit(null)}>Close</button>
    </form></div>}
  </>
}
