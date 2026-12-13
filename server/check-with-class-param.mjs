const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
const headers = { Authorization: `Bearer ${token}` };

// Test with 'class' param (what relationFilters expects)
for (const classId of ['6b1ed2ef82b9caa4a60135c2', '6b1ed2ef82b9caa4a60135c1']) {
  console.log(`\n=== Class ${classId} with 'class' param ===`);
  for (const endpoint of [`/lessons?class=${classId}&limit=50`, `/exams?classId=${classId}&limit=50`, `/assignments?classId=${classId}&limit=50`]) {
    const r = await fetch(`${BASE}${endpoint}`, { headers });
    const jj = await r.json();
    const data = jj.data ?? [];
    const other = data.filter((d) => {
      const t = d.teacher?.fullName ?? d.lesson?.teacher?.fullName;
      return t && t !== name;
    });
    console.log(endpoint, 'count:', data.length, '| other:', other.length);
    for (const d of data.slice(0, 4)) {
      console.log('  ', d.day ?? '', '|', d.name ?? '', '| class:', d.class?.name ?? d.lesson?.class?.name ?? '');
    }
  }
}
