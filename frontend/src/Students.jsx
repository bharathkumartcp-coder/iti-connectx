import { useEffect, useState } from 'react'
import { api } from './api'

const COURSES = ['Electrician', 'Fitter', 'Welder', 'COPA', 'Mechanic Motor Vehicle']
const YEARS = ['2025-2026', '2026-2027']
const FIELDS = [['student_id', 'Student ID'], ['name', 'Name'], ['admission_no', 'Admission no.'],
  ['gender', 'Gender', ['Male', 'Female', 'Other']], ['category', 'Category', ['SC', 'ST']],
  ['course', 'Course', COURSES], ['academic_year', 'Academic year', YEARS],
  ['status', 'Status', ['Active', 'Completed', 'Discontinued']]]

export default function Students({ user, notify }) {
  const admin = user.role === 'iti_admin'
  const [rows, setRows] = useState(null)
  const [itis, setItis] = useState([])
  const [q, setQ] = useState({ sort: 'student_id', order: 'asc' })
  const [open, setOpen] = useState(null) // { row, view }
  const [version, setVersion] = useState(0)
  const fail = e => notify(e.message, true)
  const params = new URLSearchParams(q).toString()

  useEffect(() => { api('/itis').then(setItis).catch(fail) }, [])
  useEffect(() => {
    let current = true
    api('/beneficiaries?' + params).then(r => current && setRows(r)).catch(fail)
    return () => { current = false }
  }, [params, version])

  async function save(e) {
    e.preventDefault()
    const id = open.row.id
    try {
      await api('/beneficiaries' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', Object.fromEntries(new FormData(e.target)))
      notify('Student saved'); setOpen(null); setVersion(version + 1)
    } catch (err) { fail(err) }
  }
  async function remove(row) {
    if (!confirm(`Delete ${row.name}?`)) return
    try { await api('/beneficiaries/' + row.id, 'DELETE'); notify('Student deleted'); setVersion(version + 1) }
    catch (err) { fail(err) }
  }
  async function download() {
    try {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(await api('/report?' + params))
      a.download = 'beneficiaries.csv'; a.click(); URL.revokeObjectURL(a.href)
    } catch (err) { fail(err) }
  }
  const filter = (key, label, options) => (
    <select aria-label={label} value={q[key] || ''} onChange={e => setQ({ ...q, [key]: e.target.value })}>
      <option value="">{label}: all</option>
      {options.map(o => <option key={o.id || o} value={o.id || o}>{o.name || o}</option>)}
    </select>)
  const sortBy = key => setQ({ ...q, sort: key, order: q.sort === key && q.order === 'asc' ? 'desc' : 'asc' })

  return <>
    <div className="tools">
      <input aria-label="Search" placeholder="Search name, ID or admission no." onChange={e => setQ({ ...q, search: e.target.value })} />
      {!admin && filter('iti_id', 'ITI', itis)}
      {filter('category', 'Category', ['SC', 'ST'])}
      {filter('course', 'Course', COURSES)}
      {filter('academic_year', 'Year', YEARS)}
      {filter('status', 'Status', ['Active', 'Completed', 'Discontinued'])}
      <button onClick={download}>Download CSV</button>
      {admin && <button onClick={() => setOpen({ row: {} })}>Add student</button>}
    </div>
    {!rows ? <p>Loading students…</p> : !rows.length ? <p>No students match. Clear a filter or change the search.</p> :
      <div className="scroll"><table>
        <thead><tr>{FIELDS.map(([k, l]) => <th key={k}><button onClick={() => sortBy(k)}>{l}{q.sort === k && (q.order === 'asc' ? ' ▲' : ' ▼')}</button></th>)}<th>ITI</th><th>Actions</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}>
          {FIELDS.map(([k]) => <td key={k}>{r[k]}</td>)}<td>{r.iti}</td>
          <td><button onClick={() => setOpen({ row: r, view: true })}>View</button>
            {admin && <><button onClick={() => setOpen({ row: r })}>Edit</button><button className="danger" onClick={() => remove(r)}>Delete</button></>}</td>
        </tr>)}</tbody>
      </table></div>}
    {open && <div className="overlay"><form className="panel" onSubmit={save}>
      <h2>{open.view ? 'Student details' : open.row.id ? 'Edit student' : 'Add student'}</h2>
      {FIELDS.map(([k, l, options]) => <label key={k}>{l}
        {options ? <select name={k} disabled={open.view} defaultValue={open.row[k]}>
          {[...new Set([open.row[k], ...options])].filter(Boolean).map(o => <option key={o}>{o}</option>)}</select>
          : <input name={k} required readOnly={open.view} defaultValue={open.row[k]} />}
      </label>)}
      {!open.view && <button>Save student</button>}
      <button type="button" onClick={() => setOpen(null)}>Close</button>
    </form></div>}
  </>
}
