const BASE = 'https://connect-ed-production.up.railway.app/api';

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
    '/buses',
    '/routes',
    '/bus-locations',
    '/trips',
    '/driver/workspace',
    '/driver/map',
  ];
  
  for (const ep of endpoints) {
    const r = await fetch(`${BASE}${ep}`, { headers: { Authorization: `Bearer ${driverToken}` }});
    console.log(`DRIVER ${ep}: ${r.status}`);
  }
  
  // Test parent login
  const parentToken = await signIn('parent@gmail.com', 'Parent@123');
  console.log('\nParent token:', parentToken ? 'OK' : 'FAIL');
  
  for (const ep of ['/parent/bus-tracking', '/buses', '/routes']) {
    const r = await fetch(`${BASE}${ep}`, { headers: { Authorization: `Bearer ${parentToken}` }});
    console.log(`PARENT ${ep}: ${r.status}`);
  }
}

checkEndpoints();
