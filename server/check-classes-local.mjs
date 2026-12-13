const BASE = 'http://localhost:8000/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
console.log('Logged in as:', name);

const r = await fetch(`${BASE}/classes?limit=20`, { headers: { Authorization: `Bearer ${token}` }});
const jj = await r.json();
console.log('\nClasses count:', jj.data?.length);
for (const c of (jj.data ?? [])) {
  console.log(`  ${c.name} | homeroom: ${c.teacher?.fullName || 'none'} | teacherId: ${c.teacherId} | myId: ${j.data.user.id}`);
}
