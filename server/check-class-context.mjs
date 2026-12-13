const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
const headers = { Authorization: `Bearer ${token}` };

for (const endpoint of ['/lessons?class=9 B&limit=50', '/exams?class=9 B&limit=50', '/assignments?class=9 B&limit=50']) {
  const r = await fetch(`${BASE}${endpoint}`, { headers });
  const jj = await r.json();
  const data = jj.data ?? [];
  const other = data.filter((d) => {
    const t = d.teacher?.fullName ?? d.lesson?.teacher?.fullName;
    return t && t !== name;
  });
  console.log(endpoint, 'count:', data.length, '| by OTHER teachers:', other.length);
  for (const d of data.slice(0, 6)) {
    console.log('  ', d.day ?? '', '|', d.name ?? '', '| class:', d.class?.name ?? d.lesson?.class?.name ?? '', '| subject:', d.subject?.name ?? d.lesson?.subject?.name ?? '', '| teacher:', d.teacher?.fullName ?? d.lesson?.teacher?.fullName ?? '');
  }
}
