import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // 1. Normalize gender casing across all 5 user collections so analytics totals match 100%
  const normalizeModel = async (
    label: string,
    findMany: () => Promise<Array<{ id: string; gender: string | null }>>,
    updateOne: (id: string, gender: string) => Promise<unknown>
  ) => {
    const rows = await findMany();
    let count = 0;
    for (const r of rows) {
      const lower = String(r.gender ?? "").trim().toLowerCase();
      if ((lower === "male" || lower === "female") && r.gender !== lower) {
        await updateOne(r.id, lower);
        count++;
      }
    }
    console.log(`${label}: normalized ${count} gender values`);
  };

  await normalizeModel(
    "Students",
    () => prisma.student.findMany({ select: { id: true, gender: true } }),
    (id, gender) => prisma.student.update({ where: { id }, data: { gender } })
  );
  await normalizeModel(
    "Teachers",
    () => prisma.teacher.findMany({ select: { id: true, gender: true } }),
    (id, gender) => prisma.teacher.update({ where: { id }, data: { gender } })
  );
  await normalizeModel(
    "Admins",
    () => prisma.admin.findMany({ select: { id: true, gender: true } }),
    (id, gender) => prisma.admin.update({ where: { id }, data: { gender } })
  );
  await normalizeModel(
    "Parents",
    () => prisma.parent.findMany({ select: { id: true, gender: true } }),
    (id, gender) => prisma.parent.update({ where: { id }, data: { gender } })
  );
  await normalizeModel(
    "Drivers",
    () => prisma.driver.findMany({ select: { id: true, gender: true } }),
    (id, gender) => prisma.driver.update({ where: { id }, data: { gender } })
  );

  // 2. Replace university terminology in Events with private school (K-12) events
  const events = await prisma.event.findMany({ select: { id: true, name: true, description: true } });
  let eventsUpdated = 0;
  for (const ev of events) {
    if (/university|college/i.test(`${ev.name} ${ev.description ?? ""}`)) {
      await prisma.event.update({
        where: { id: ev.id },
        data: {
          name: "Grade 12 Parent-Teacher Academic Seminar",
          description: "Academic progress and matriculation preparation session for Grade 12 students and parents.",
        },
      });
      eventsUpdated++;
    }
  }
  console.log(`Events: updated ${eventsUpdated} university records to private school events`);

  // 3. Replace university terminology in Announcements (if any exist in DB)
  const announcements = await prisma.announcement.findMany({ select: { id: true, name: true, description: true } });
  let annUpdated = 0;
  for (const ann of announcements) {
    if (/university|college/i.test(`${ann.name} ${ann.description ?? ""}`)) {
      await prisma.announcement.update({
        where: { id: ann.id },
        data: {
          name: "Grade 12 Matriculation Exam Preparation Workshop",
          description: "Guided review and exam strategy workshop for Grade 12 private school students.",
        },
      });
      annUpdated++;
    }
  }
  console.log(`Announcements: updated ${annUpdated} university records`);

  // 4. Replace university terminology in Routes & Drivers
  const routes = await prisma.route.findMany({ select: { id: true, name: true, description: true } });
  let routesUpdated = 0;
  for (const rt of routes) {
    if (/university|college|တက္ကသိုလ်/i.test(`${rt.name} ${rt.description ?? ""}`)) {
      await prisma.route.update({
        where: { id: rt.id },
        data: {
          name: rt.name.replace(/University Line/gi, "North School Express").replace(/University/gi, "North School"),
          description: "မြောက်ပိုင်း ကျောင်းကားလမ်းကြောင်း — ဈေးကြီးမှ မြောက်ပိုင်းရပ်ကွက်များတစ်လျှောက် ကျောင်းသို့။",
        },
      });
      routesUpdated++;
    }
  }
  console.log(`Routes: updated ${routesUpdated} university route records`);

  const drivers = await prisma.driver.findMany({ select: { id: true, bio: true } });
  let driversUpdated = 0;
  for (const d of drivers) {
    if (d.bio && /university|college/i.test(d.bio)) {
      await prisma.driver.update({
        where: { id: d.id },
        data: { bio: d.bio.replace(/University line/gi, "North School Express route") },
      });
      driversUpdated++;
    }
  }
  console.log(`Drivers: updated ${driversUpdated} driver bios`);

  const students = await prisma.student.findMany({ select: { id: true, bio: true } });
  let studentsUpdated = 0;
  for (const s of students) {
    if (s.bio && /university|college/i.test(s.bio)) {
      await prisma.student.update({
        where: { id: s.id },
        data: { bio: "Grade 12 student, honors mathematics track." },
      });
      studentsUpdated++;
    }
  }
  console.log(`Students: updated ${studentsUpdated} student bios`);
}

main()
  .catch((err) => {
    console.error("Failed to clean private school data:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
