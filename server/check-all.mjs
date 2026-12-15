const BASE = 'http://localhost:8000/api';

async function signIn(email, password) {
  const res = await fetch(`${BASE}/auth/sign-in`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const j = await res.json();
  return j.data?.token;
}

async function checkEndpoints() {
  // Test driver login
  const driverToken = await signIn('driver@taungooedu.edu.mm', 'Driver@123');
  console.log('Driver token:', driverToken ? 'OK' : 'FAIL');
  
  const endpoints = [
    '/buses?limit=10',
    '/routes?limit=10',
    '/bus-locations?limit=10',
    '/trips?limit=10',
    '/bus-assignments?limit=10',
    '/route-stops?limit=10',
  ];
  
  for (const ep of endpoints) {
    const r = await fetch(`${BASE}${ep}`, { headers: { Authorization: `Bearer ${driverToken}` }});
    console.log(`DRIVER ${ep}: ${r.status}`);
  }
  
  // Test parent login
  const parentToken = await signIn('parent@gmail.com', 'Parent@123');
  console.log('\nParent token:', parentToken ? 'OK' : 'FAIL');
  
  for (const ep of ['/buses?limit=10', '/routes?limit=10', '/bus-locations?limit=10', '/trips?limit=10', '/parent/bus-tracking?limit=10']) {
    const r = await fetch(`${BASE}${ep}`, { headers: { Authorization: `Bearer ${parentToken}` }});
    console.log(`PARENT ${ep}: ${r.status}`);
  }
}

checkEndpoints();
