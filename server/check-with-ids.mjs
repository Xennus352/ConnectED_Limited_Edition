const BASE = 'https://connect-ed-production.up.railway.app/api';
const res = await fetch(`${BASE}/auth/sign-in`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'yewinhtun@taungooedu.edu.mm', password: 'Teacher@123' })
});
const j = await res.json();
const token = j.data?.token;
const name = j.data.user.fullName;
const headers = { Authorization: `Bearer ${token}` };

// First get classes
const cls = await fetch(`${BASE}/classes`, { headers });
const clj = await cls.json();
console.log('Classes:');
for (const c of (clj.data ?? [])) {
  console.log(`  ${c.name} | id: ${c._id} | teacher: ${c.teacher?.fullName}`);
}

// Now check lessons for each class the teacher owns
for (const c of (clj.data ?? []).filter(c => c.teacherId === j.data.user.id)) {
  console.log(`\n--- Class ${c.name} (${c._id}) ---`);
  for (const endpoint of [`/lessons?classId=${c._id}&limit=50`, `/exams?classId=${c._id}&limit=50`, `/assignments?classId=${c._id}&limit=50`]) {
    const r = await fetch(`${BASE}${endpoint}`, { headers });
    const jj = await r.json();
    const data = jj.data ?? [];
    const other = data.filter((d) => {
      const t = d.teacher?.fullName ?? d.lesson?.teacher?.fullName;
      return t && t !== name;
    });
    console.log(endpoint, 'count:', data.length, '| by OTHER teachers:', other.length);
    for (const d of data.slice(0, 6)) {
      console.log('  ', d.day ?? '', '|', d.name ?? '', '| subject:', d.subject?.name ?? d.lesson?.subject?.name ?? '', '| teacher:', d.teacher?.fullName ?? d.lesson?.teacher?.fullName ?? '');
    }
  }
}
