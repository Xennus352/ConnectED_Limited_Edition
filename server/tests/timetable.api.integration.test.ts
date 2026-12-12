import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";

const testUrl = process.env.TEST_DATABASE_URL;

test("timetable draft, authorization, repeated lessons, publication retry, notifications, and export (Mongo test DB)", { skip: !testUrl }, async () => {
  const parsed = new URL(testUrl!);
  const databaseName = parsed.pathname.replace(/^\//, "").split("/")[0];
  if (!/(^|[_-])test([_-]|$)/i.test(databaseName)) throw new Error("Refusing timetable integration test: TEST_DATABASE_URL database name must contain 'test'");
  process.env.DATABASE_URL = testUrl;
  const [{ default: createApp }, { prisma }, { signToken }] = await Promise.all([
    import("../src/app"), import("../src/config/prisma"), import("../src/lib/jwt"),
  ]);
  await prisma.$connect();
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let adminId = "", teacherId = "", studentId = "", parentId = "", classId = "", subjectId = "", versionId = "";
  const admin = await prisma.admin.create({ data: { fullName: "Timetable Test Admin", username: `tt-admin-${suffix}`, password: "test", birthday: new Date("1990-01-01Z") } }); adminId = admin.id;
  const teacher = await prisma.teacher.create({ data: { fullName: "Timetable Test Teacher", username: `tt-teacher-${suffix}`, password: "test", birthday: new Date("1990-01-01Z") } }); teacherId = teacher.id;
  const parent = await prisma.parent.create({ data: { fullName: "Timetable Test Parent", username: `tt-parent-${suffix}`, password: "test", birthday: new Date("1985-01-01Z") } }); parentId = parent.id;
  const klass = await prisma.class.create({ data: { name: `Timetable Test ${suffix}`, grade: "9" } }); classId = klass.id;
  const subject = await prisma.subject.create({ data: { name: `Biology ${suffix}` } }); subjectId = subject.id;
  const student = await prisma.student.create({ data: { fullName: "Timetable Test Student", username: `tt-student-${suffix}`, password: "test", birthday: new Date("2014-01-01Z"), classId, parentId } }); studentId = student.id;
  await prisma.teachingAssignment.create({ data: { teacherId, classId, subjectId, status: "active" } });
  const app = createApp(); const server = app.listen(0);
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  const tokens = {
    admin: signToken({ sub: adminId, role: admin.role, model: "Admin" }),
    teacher: signToken({ sub: teacherId, role: teacher.role, model: "Teacher" }),
    student: signToken({ sub: studentId, role: student.role, model: "Student" }),
    parent: signToken({ sub: parentId, role: parent.role, model: "Parent" }),
  };
  const request = (role: keyof typeof tokens, path: string, init: RequestInit = {}) => fetch(`${base}${path}`, { ...init, headers: { Authorization: `Bearer ${tokens[role]}`, ...(init.headers ?? {}) } });
  try {
    const rows = [
      { academicYear: "2099-2100", term: "Test term", classId, className: klass.name, day: "MONDAY", periodNumber: 1, start: "08:30", end: "09:15", subjectId, subjectName: subject.name, teacherId, teacherName: teacher.fullName, roomName: "" },
      { academicYear: "2099-2100", term: "Test term", classId, className: klass.name, day: "MONDAY", periodNumber: 4, start: "13:00", end: "13:45", subjectId, subjectName: subject.name, teacherId, teacherName: teacher.fullName, roomName: "" },
    ];
    const draftResponse = await request("admin", "/timetables/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows }) });
    assert.equal(draftResponse.status, 201);
    const draftPayload = await draftResponse.json() as any; versionId = draftPayload.data[0].id;
    const draftLessons = await prisma.lesson.findMany({ where: { timetableVersionId: versionId } });
    assert.equal(draftLessons.length, 2);
    assert.notEqual(draftLessons[0].id, draftLessons[1].id, "same-subject periods must remain separate records");

    const studentDraftRead = await request("student", "/lessons?limit=100");
    assert.equal(studentDraftRead.status, 200);
    assert.ok(!(await studentDraftRead.text()).includes(versionId), "students must not read unpublished lesson data");
    assert.equal((await request("teacher", "/timetables/versions")).status, 403);
    assert.equal((await request("student", "/timetables/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows }) })).status, 403);

    const publishResults = await Promise.all([
      request("admin", `/timetables/versions/${versionId}/publish`, { method: "POST" }),
      request("admin", `/timetables/versions/${versionId}/publish`, { method: "POST" }),
    ]);
    assert.ok(publishResults.every(response => response.status === 200), "concurrent publication retries should be idempotent");
    const publishedVersion = await prisma.timetableVersion.findUniqueOrThrow({ where: { id: versionId } });
    assert.equal(publishedVersion.status, "published");
    assert.equal(await prisma.timetableNotification.count({ where: { versionId } }), 3, "one notice each for teacher, student, and linked parent");
    const studentLessons = await request("student", "/lessons?limit=100");
    assert.equal(studentLessons.status, 200);
    const studentPayload = await studentLessons.json() as any;
    assert.equal(studentPayload.data.filter((lesson: any) => lesson.timetableVersionId === versionId).length, 2);
    const parentLessons = await request("parent", `/lessons?childId=${studentId}&limit=100`);
    assert.equal(parentLessons.status, 200);
    assert.equal((await parentLessons.text()).includes(versionId), true);
    assert.equal((await request("teacher", "/lessons?limit=100")).status, 200);
    assert.equal((await request("teacher", "/timetables/my-notifications")).status, 200);

    const xlsx = await request("admin", "/timetables/export.xlsx?classId=" + classId);
    assert.equal(xlsx.status, 200);
    assert.match(xlsx.headers.get("content-type") ?? "", /spreadsheetml/);
    const exportedWorkbook = new ExcelJS.Workbook(); await exportedWorkbook.xlsx.load(Buffer.from(await xlsx.arrayBuffer()));
    assert.equal(exportedWorkbook.getWorksheet("Timetables")?.rowCount, 3);
    const forbiddenExport = await request("student", "/timetables/export.xlsx");
    assert.equal(forbiddenExport.status, 403);
    const history = await prisma.timetableAudit.findMany({ where: { versionId } });
    assert.ok(history.some(entry => entry.action === "published"));
  } finally {
    server.close();
    if (versionId) {
      await prisma.timetableNotification.deleteMany({ where: { versionId } });
      await prisma.timetableAudit.deleteMany({ where: { versionId } });
      await prisma.lesson.deleteMany({ where: { timetableVersionId: versionId } });
      await prisma.timetableVersion.deleteMany({ where: { id: versionId } });
    }
    if (teacherId && classId && subjectId) await prisma.teachingAssignment.deleteMany({ where: { teacherId, classId, subjectId } });
    if (studentId) await prisma.student.deleteMany({ where: { id: studentId } });
    if (parentId) await prisma.parent.deleteMany({ where: { id: parentId } });
    if (teacherId) await prisma.teacher.deleteMany({ where: { id: teacherId } });
    if (subjectId) await prisma.subject.deleteMany({ where: { id: subjectId } });
    if (classId) await prisma.class.deleteMany({ where: { id: classId } });
    if (adminId) await prisma.admin.deleteMany({ where: { id: adminId } });
    await prisma.$disconnect();
  }
});
