const BASE = 'https://connect-ed-production.up.railway.app';
const api = BASE + '/api';

async function signIn() {
  const res = await fetch(`${api}/auth/sign-in`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
  });
  const j = await res.json();
  return j.data?.token;
}

async function checkPage(path) {
  const token = await signIn();
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}` }});
  const text = await res.text();
  return { status: res.status, hasTable: text.includes('<table'), len: text.length };
}

(async () => {
  const [lessons, exams, assignments] = await Promise.all([
    checkPage('/list/lessons'),
    checkPage('/list/exams'),
    checkPage('/list/assignments'),
  ]);
  console.log('LESSONS:', lessons);
  console.log('EXAMS:', exams);
  console.log('ASSIGNMENTS:', assignments);
})();
