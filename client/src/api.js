// One place for every call to the backend
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(import.meta.env.VITE_API_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error('Cannot reach the server. Check that it is running.'); });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    localStorage.clear();            // expired login
    window.location.assign('/login');
  }
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}
