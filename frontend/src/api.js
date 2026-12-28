const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export async function api(path, method = 'GET', body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.token || ''}` },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error('Cannot reach the server. Check that Flask is running.') })
  if (res.status === 401 && path !== '/login') { sessionStorage.clear(); location.reload() }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed')
  return res.headers.get('Content-Type').includes('csv') ? res.blob() : res.json()
}
