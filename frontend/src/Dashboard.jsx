import { useEffect, useRef, useState } from 'react'
import Chart from 'chart.js/auto'
import { api } from './api'

function Graph({ title, rows, type = 'bar' }) {
  const ref = useRef()
  useEffect(() => {
    const chart = new Chart(ref.current, {
      type,
      data: { labels: rows.map(r => r.label), datasets: [{ label: 'Students', data: rows.map(r => r.total),
        backgroundColor: type === 'bar' ? '#1d5fa8' : ['#0b2a55', '#5aa9e6', '#b9d9f5'] }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: type !== 'bar' } },
        scales: type === 'bar' ? { y: { beginAtZero: true, ticks: { precision: 0 } } } : {} },
    })
    return () => chart.destroy()
  }, [rows, type])
  return <figure><figcaption>{title}</figcaption><div><canvas ref={ref} /></div></figure>
}

export default function Dashboard({ user, notify }) {
  const [data, setData] = useState(null)
  useEffect(() => { api('/dashboard').then(setData).catch(e => notify(e.message, true)) }, [])
  if (!data) return <p>Loading statistics…</p>
  const count = (list, label) => list.find(r => r.label === label)?.total || 0
  const cards = [['Total beneficiaries', data.total], ['SC students', count(data.category, 'SC')],
    ['ST students', count(data.category, 'ST')], ['Active students', count(data.status, 'Active')]]
  return <>
    <div className="cards">{cards.map(([label, n]) => <div key={label}><b>{n}</b>{label}</div>)}</div>
    <div className="charts">
      {user.role !== 'iti_admin' && <Graph title="Students by ITI" rows={data.iti} />}
      <Graph title="Students by category" rows={data.category} type="doughnut" />
      <Graph title="Students by course" rows={data.course} />
      <Graph title="Students by status" rows={data.status} type="doughnut" />
    </div>
  </>
}
