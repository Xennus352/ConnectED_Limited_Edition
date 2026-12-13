const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
console.log('Logged in as:', name);

// Check teaching assignments - try different endpoint
const ta = await fetch(`${BASE}/teaching-assignments`, { headers: { Authorization: `Bearer ${token}` }});
const taj = await ta.json();
console.log('\nTeaching assignments response:');
console.log('keys:', Object.keys(taj));
console.log('data keys:', taj.data ? Object.keys(taj.data) : 'none');
console.log('data:', JSON.stringify(taj.data, null, 2).slice(0, 3000));
