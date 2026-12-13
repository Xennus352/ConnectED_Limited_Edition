const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
console.log('Logged in as:', name);
const headers = { Authorization: `Bearer ${token}` };

for (const endpoint of ['/lessons?limit=50', '/exams?limit=50', '/assignments?limit=50']) {
  const r = await fetch(`${BASE}${endpoint}`, { headers });
  const jj = await r.json();
  const data = jj.data ?? [];
  const other = data.filter((d) => {
    const t = d.teacher?.fullName ?? d.lesson?.teacher?.fullName;
    return t && t !== name;
  });
  console.log(endpoint, 'count:', data.length, '| by OTHER teachers:', other.length);
}
