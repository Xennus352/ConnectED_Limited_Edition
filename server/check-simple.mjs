const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
const headers = { Authorization: `Bearer ${token}` };

const cls = await fetch(`${BASE}/classes`, { headers });
const clj = await cls.json();
for (const c of (clj.data ?? []).filter(c => c.teacherId === j.data.user.id)) {
  console.log(`\n=== ${c.name} (${c._id}) ===`);
  for (const endpoint of [`/lessons?classId=${c._id}&limit=50`]) {
    const r = await fetch(`${BASE}${endpoint}`, { headers });
    const jj = await r.json();
    const data = jj.data ?? [];
    const other = data.filter((d) => {
      const t = d.teacher?.fullName ?? d.lesson?.teacher?.fullName;
      return t && t !== name;
    });
    console.log(endpoint, 'count:', data.length, '| other:', other.length);
    for (const d of data.slice(0, 8)) {
      console.log('  ', d.day, '|', d.name, '|', d.subject?.name, '|', d.teacher?.fullName);
    }
  }
}
