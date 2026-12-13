const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
console.log('User:', name, 'ID:', j.data.user.id);
const headers = { Authorization: `Bearer ${token}` };

const cls = await fetch(`${BASE}/classes`, { headers });
const clj = await cls.json();
console.log('Classes data:', JSON.stringify(clj.data, null, 2).slice(0, 2000));
