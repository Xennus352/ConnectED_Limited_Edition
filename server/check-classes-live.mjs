const BASE = 'https://connect-ed-production.up.railway.app/api';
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
console.log('\nFull response keys:', Object.keys(jj));
console.log('Data keys:', jj.data ? Object.keys(jj.data) : 'none');
console.log('Data:', JSON.stringify(jj.data, null, 2).slice(0, 2000));
