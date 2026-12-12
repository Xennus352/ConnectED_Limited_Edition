import assert from "node:assert/strict";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

test("attendance API persistence, authorization boundary, idempotency, and transaction rollback (Mongo test DB)", { skip: !testUrl }, async () => {
  const parsed = new URL(testUrl!);
  const databaseName = parsed.pathname.replace(/^\//, "").split("/")[0];
  if (!/(^|[_-])test([_-]|$)/i.test(databaseName)) {
    throw new Error("Refusing to run integration tests: TEST_DATABASE_URL database name must contain 'test'");
  }

  // Prisma reads DATABASE_URL when its singleton is first imported. Keep this
  // opt-in test isolated from the developer's normal or production URL.
  process.env.DATABASE_URL = testUrl;
  const [{ default: createApp }, { prisma }, { signToken }] = await Promise.all([
    import("../src/app"),
    import("../src/config/prisma"),
    import("../src/lib/jwt"),
  ]);

  await prisma.$connect();
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const admin = await prisma.admin.create({ data: {
    fullName: "Attendance Test Admin", username: `attendance-admin-${suffix}`, password: "integration-test",
    birthday: new Date("1990-01-01T00:00:00Z"),
  } });
  const parent = await prisma.parent.create({ data: {
    fullName: "Attendance Test Parent", username: `attendance-parent-${suffix}`, password: "integration-test",
    birthday: new Date("1985-01-01T00:00:00Z"),
  } });
  const otherClass = await prisma.class.create({ data: { name: `Other-${suffix}`, grade: "6" } });
  const klass = await prisma.class.create({ data: { name: `Test-${suffix}`, grade: "6" } });
  const student = await prisma.student.create({ data: {
    fullName: "Attendance Test Student", username: `attendance-student-${suffix}`, password: "integration-test",
    birthday: new Date("2014-01-01T00:00:00Z"), classId: klass.id, parentId: parent.id,
  } });
  const outsider = await prisma.student.create({ data: {
    fullName: "Other Class Student", username: `attendance-outsider-${suffix}`, password: "integration-test",
    birthday: new Date("2014-01-01T00:00:00Z"), classId: otherClass.id,
  } });
  const app = createApp();
  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  const token = signToken({ sub: admin.id, role: admin.role, model: "Admin" });
  let teacherId: string | undefined;
  let assignedLessonId: string | undefined;
  let unassignedLessonId: string | undefined;
  let assignedSubjectId: string | undefined;
  let otherSubjectId: string | undefined;
  const request = (path: string, init: RequestInit = {}) => fetch(`${base}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
  });
  const date = "2026-10-11";
  const sessionKey = `${klass.id}:${date}:daily`;
  try {
    // Confirm Mongo is a transaction-capable replica set and rollback really
    // discards writes. This is a real database check, not a mocked transaction.
    const rollbackKey = `rollback-${suffix}`;
    let transactionCallbackRan = false;
    await assert.rejects(prisma.$transaction(async (tx) => {
      transactionCallbackRan = true;
      await tx.attendanceSession.create({ data: { sessionKey: rollbackKey, classId: klass.id, date: new Date(`${date}T00:00:00Z`) } });
      throw new Error("intentional rollback probe");
    }));
    assert.equal(transactionCallbackRan, true, "MongoDB must permit transaction execution (replica set required)");
    assert.equal(await prisma.attendanceSession.count({ where: { sessionKey: rollbackKey } }), 0);

    const invalid = await request("/attendances/bulk", { method: "POST", body: JSON.stringify({
      classId: klass.id, date, expectedRevision: null, entries: [{ studentId: outsider.id, present: true, late: false, minutesLate: 0 }],
    }) });
    assert.equal(invalid.status, 400);
    assert.equal(await prisma.attendanceSession.count({ where: { sessionKey } }), 0, "invalid batches must not create orphan sessions");

    const saved = await request("/attendances/bulk", { method: "POST", body: JSON.stringify({
      classId: klass.id, date, expectedRevision: null, entries: [{ studentId: student.id, present: false, late: false, minutesLate: 0 }],
    }) });
    assert.equal(saved.status, 200);
    const duplicate = await request("/attendances/bulk", { method: "POST", body: JSON.stringify({
      classId: klass.id, date, expectedRevision: 1, entries: [{ studentId: student.id, present: false, late: false, minutesLate: 0 }],
    }) });
    assert.equal(duplicate.status, 200);
    assert.equal(await prisma.attendance.count({ where: { classId: klass.id, studentId: student.id } }), 1);
    const attendanceRow = await prisma.attendance.findFirstOrThrow({ where: { classId: klass.id, studentId: student.id } });
    const directUpdate = await request(`/attendances/${attendanceRow.id}`, { method: "PUT", body: JSON.stringify({ present: true }) });
    assert.equal(directUpdate.status, 400, "direct edits must not bypass revision checks and audit history");
    const legacyCreate = await request("/attendances/create", { method: "POST", body: JSON.stringify({ classId: klass.id, studentId: student.id, date, present: true }) });
    assert.equal(legacyCreate.status, 400, "legacy writes must not bypass session workflow");
    const openedWorkspace = await request(`/attendances/workspace?classId=${klass.id}&date=${date}`);
    const openedPayload = await openedWorkspace.json() as any;
    assert.equal(openedWorkspace.status, 200);
    assert.equal(openedPayload.data.session.status, "in_progress", "opening saved work must not implicitly finalize it");
    assert.equal(await prisma.attendanceNotification.count({ where: { sessionId: openedPayload.data.session._id } }), 0, "opening a session must not generate notices");

    const [concurrentOne, concurrentTwo] = await Promise.all([
      request("/attendances/bulk", { method: "POST", body: JSON.stringify({ classId: klass.id, date, expectedRevision: 2, entries: [{ studentId: student.id, present: false, late: false, minutesLate: 0 }] }) }),
      request("/attendances/bulk", { method: "POST", body: JSON.stringify({ classId: klass.id, date, expectedRevision: 2, entries: [{ studentId: student.id, present: true, late: false, minutesLate: 0 }] }) }),
    ]);
    assert.deepEqual([concurrentOne.status, concurrentTwo.status].sort(), [200, 409]);
    const session = await prisma.attendanceSession.findUniqueOrThrow({ where: { sessionKey } });
    const finalMark = await request("/attendances/bulk", { method: "POST", body: JSON.stringify({ classId: klass.id, date, expectedRevision: session.revision, entries: [{ studentId: student.id, present: false, late: false, minutesLate: 0 }] }) });
    assert.equal(finalMark.status, 200);
    const finalizedSession = await prisma.attendanceSession.findUniqueOrThrow({ where: { sessionKey } });
    const finalized = await request(`/attendances/sessions/${finalizedSession.id}/finalize`, { method: "POST" });
    assert.equal(finalized.status, 200);
    const retry = await request(`/attendances/sessions/${finalizedSession.id}/finalize`, { method: "POST" });
    assert.equal(retry.status, 200);
    assert.equal(await prisma.attendanceNotification.count({ where: { sessionId: finalizedSession.id, studentId: student.id } }), 2, "absence is notified once to the student and linked parent");

    const finalSessionState = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: finalizedSession.id } });
    const auditsBeforeCorrection = await prisma.attendanceAudit.count({ where: { sessionId: finalizedSession.id, studentId: student.id } });
    const correction = await request("/attendances/bulk", { method: "POST", body: JSON.stringify({ classId: klass.id, date, expectedRevision: finalSessionState.revision, entries: [{ studentId: student.id, present: true, late: false, minutesLate: 0 }] }) });
    assert.equal(correction.status, 200);
    assert.equal(await prisma.attendanceAudit.count({ where: { sessionId: finalizedSession.id, studentId: student.id } }), auditsBeforeCorrection + 1);
    assert.equal(await prisma.attendanceNotification.count({ where: { sessionId: finalizedSession.id, studentId: student.id, type: "correction" } }), 2);

    const parentToken = signToken({ sub: parent.id, role: parent.role, model: "Parent" });
    const ownRecords = await fetch(`${base}/attendances?studentId=${student.id}`, { headers: { Authorization: `Bearer ${parentToken}` } });
    const ownPayload = await ownRecords.text();
    assert.equal(ownRecords.status, 200);
    assert.ok(ownPayload.includes(student.id));
    const unrelatedRecords = await fetch(`${base}/attendances?studentId=${outsider.id}`, { headers: { Authorization: `Bearer ${parentToken}` } });
    assert.equal(unrelatedRecords.status, 200);
    assert.ok(!(await unrelatedRecords.text()).includes(outsider.id));

    const teacher = await prisma.teacher.create({ data: {
      fullName: "Unassigned Teacher", username: `attendance-teacher-${suffix}`, password: "integration-test",
      birthday: new Date("1990-01-01T00:00:00Z"),
    } });
    teacherId = teacher.id;
    const assignedSubject = await prisma.subject.create({ data: { name: `Assigned-${suffix}` } });
    const otherSubject = await prisma.subject.create({ data: { name: `Unassigned-${suffix}` } });
    const lessonStart = new Date("2026-10-11T02:00:00.000Z");
    const lessonEnd = new Date("2026-10-11T03:00:00.000Z");
    const assignedLesson = await prisma.lesson.create({ data: { name: "Assigned lesson", day: "SUNDAY", startTime: lessonStart, endTime: lessonEnd, classId: klass.id, subjectId: assignedSubject.id } });
    const unassignedLesson = await prisma.lesson.create({ data: { name: "Unassigned lesson", day: "SUNDAY", startTime: lessonStart, endTime: lessonEnd, classId: klass.id, subjectId: otherSubject.id } });
    assignedLessonId = assignedLesson.id;
    unassignedLessonId = unassignedLesson.id;
    assignedSubjectId = assignedSubject.id;
    otherSubjectId = otherSubject.id;
    await prisma.teachingAssignment.create({ data: { teacherId: teacher.id, classId: klass.id, subjectId: assignedSubject.id } });
    const teacherToken = signToken({ sub: teacher.id, role: teacher.role, model: "Teacher" });
    const dailyDenied = await fetch(`${base}/attendances/workspace?classId=${klass.id}&date=${date}`, { headers: { Authorization: `Bearer ${teacherToken}` } });
    assert.equal(dailyDenied.status, 403, "subject assignment does not grant daily class attendance");
    const lessonAllowed = await fetch(`${base}/attendances/workspace?classId=${klass.id}&date=${date}&lessonId=${assignedLesson.id}`, { headers: { Authorization: `Bearer ${teacherToken}` } });
    assert.equal(lessonAllowed.status, 200);
    const lessonDenied = await fetch(`${base}/attendances/workspace?classId=${klass.id}&date=${date}&lessonId=${unassignedLesson.id}`, { headers: { Authorization: `Bearer ${teacherToken}` } });
    assert.equal(lessonDenied.status, 403, "a teacher may only open assigned class-subject lessons");

    const studentToken = signToken({ sub: outsider.id, role: outsider.role, model: "Student" });
    const studentRecords = await fetch(`${base}/attendances?studentId=${student.id}`, { headers: { Authorization: `Bearer ${studentToken}` } });
    assert.equal(studentRecords.status, 200);
    assert.ok(!(await studentRecords.text()).includes(student.id), "students cannot read another student's attendance");
    const studentWrite = await fetch(`${base}/attendances/bulk`, { method: "POST", headers: { Authorization: `Bearer ${studentToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ classId: klass.id, date, expectedRevision: 0, entries: [{ studentId: student.id, present: true, late: false, minutesLate: 0 }] }) });
    assert.equal(studentWrite.status, 403);
  } finally {
    server.close();
    if (teacherId) {
      await prisma.teachingAssignment.deleteMany({ where: { teacherId } });
      await prisma.teacher.deleteMany({ where: { id: teacherId } });
    }
    await prisma.lesson.deleteMany({ where: { id: { in: [assignedLessonId, unassignedLessonId].filter((id): id is string => Boolean(id)) } } });
    await prisma.subject.deleteMany({ where: { id: { in: [assignedSubjectId, otherSubjectId].filter((id): id is string => Boolean(id)) } } });
    const sessionIds = (await prisma.attendanceSession.findMany({ where: { classId: { in: [klass.id, otherClass.id] } }, select: { id: true } })).map((row) => row.id);
    await prisma.attendanceNotification.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await prisma.attendanceAudit.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await prisma.attendance.deleteMany({ where: { classId: { in: [klass.id, otherClass.id] } } });
    await prisma.attendanceSession.deleteMany({ where: { classId: { in: [klass.id, otherClass.id] } } });
    await prisma.student.deleteMany({ where: { id: { in: [student.id, outsider.id] } } });
    await prisma.class.deleteMany({ where: { id: { in: [klass.id, otherClass.id] } } });
    await prisma.parent.delete({ where: { id: parent.id } });
    await prisma.admin.delete({ where: { id: admin.id } });
    await prisma.$disconnect();
  }
});
