const BASE = 'http://localhost:8000/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'driver@taungooedu.edu.mm', password: 'Driver@123' })
});
const j = await res.json();
console.log('signin:', res.status, j.success);
console.log('user:', j.data?.user?.role, j.data?.user?.fullName);
const token = j.data?.token;
const headers = { Authorization: `Bearer ${token}` };

// Test buses endpoint
const r = await fetch(`${BASE}/buses?limit=10`, { headers });
console.log('buses:', r.status);
if (r.status !== 200) {
  const text = await r.text();
  console.log('error:', text);
}

// Test routes endpoint
const r2 = await fetch(`${BASE}/routes?limit=10`, { headers });
console.log('routes:', r2.status);
if (r2.status !== 200) {
  const text = await r2.text();
  console.log('error:', text);
}

// Test bus-locations endpoint
const r3 = await fetch(`${BASE}/bus-locations?limit=10`, { headers });
console.log('bus-locations:', r3.status);
if (r3.status !== 200) {
  const text = await r3.text();
  console.log('error:', text);
}

// Test trips endpoint
const r4 = await fetch(`${BASE}/trips?limit=10`, { headers });
console.log('trips:', r4.status);
if (r4.status !== 200) {
  const text = await r4.text();
  console.log('error:', text);
}
