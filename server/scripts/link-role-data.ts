#!/usr/bin/env tsx
/**
 * Links the bulk-created role accounts so every role has working, related data.
 *
 *   parent  -> children (students)
 *   student -> class, parent, bus/route/stops, attendance
 *   driver  -> bus, route, riders, trips, location history
 *   teacher -> classes, subjects, teaching assignments
 *
 * Safe to re-run: every step checks what already exists first.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

import { attendanceSessionKey } from "../src/modules/records/attendance-domain";

const prisma = new PrismaClient();

const FIRST_NAMES = [
  "မောင်မောင်", "ကိုးကိုး", "သူရာဦး", "စင်စင်", "ထွန်းထွန်းအောင်",
  "မြင့်မြင့်", "နိုင်နိုင်", "စိုးစိုးချစ်", "အောင်", "လှလှ",
  "ထိုး", "စစ်စစ်", "တန်းတန်း", "ဝင်းဝင်း", "ချစ်ချစ်",
  "မေတ္တာ", "နေဦးစိုး", "တင်ထိုင်း", "မော်လမိုး", "သီရိသူ",
];
const SURNAMES = [
  "ဦးနေဝင်း", "ဒေါ်စုစု", "ဦးရဟန်း", "ဦးထွန်း", "ဒေါ်လှလှ",
  "ဦးမောင်မောင်", "ဒေါ်သီရိ", "ဦးစိုးစိုး", "ဒေါ်မြတ်မြတ်", "ဦးကျော်ကျော်",
  "ဒေါ်နိုင်နိုင်", "ဦးသန့်", "ဒေါ်အေးအေး", "ဦးထက်ထက်", "ဒေါ်နှလိုင်",
  "ဦးသစ်သစ်", "ဒေါ်ပြည်ပြည်", "ဦးမြင့်မြင့်", "ဒေါ်ချစ်ချစ်", "ဦးဇော်ဝင်း",
];
const ADDRESS = "တောင်ငူမြို့၊ ပဲခူးတိုင်းဒေသကြီး (အရှေ့)";

const ymd = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const weekday = (date: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Yangon", weekday: "short" }).format(date);

const main = async () => {
  const [classes, subjects, routes] = await Promise.all([
    prisma.class.findMany({ orderBy: { name: "asc" } }),
    prisma.subject.findMany({ orderBy: { name: "asc" } }),
    prisma.route.findMany({
      include: { stops: { orderBy: { sequence: "asc" } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!classes.length || !subjects.length || !routes.length) {
    throw new Error("Base seed data is missing (classes, subjects or routes). Run the seed first.");
  }

  const studentPassword = await bcrypt.hash("Student@123", 10);
  let students = await prisma.student.findMany({ orderBy: { username: "asc" } });
  const parents = await prisma.parent.findMany({ orderBy: { username: "asc" } });

  const suffixOf = (username: string) => {
    const match = username.match(/^student(\d+)$/);
    return match ? Number(match[1]) : 0;
  };
  let nextSuffix = Math.max(...students.map((s) => suffixOf(s.username)), 100) + 1;
  const nameAt = (index: number) =>
    `${FIRST_NAMES[index % FIRST_NAMES.length]} ${SURNAMES[(index * 3) % SURNAMES.length]}`;

  let createdStudents = 0;
  const createStudent = async (parentId: string | null, classId: string) => {
    const number = nextSuffix++;
    const username = `student${number}`;
    const student = await prisma.student.create({
      data: {
        fullName: nameAt(number),
        username,
        email: `${username}@student.taungooedu.edu.mm`,
        password: studentPassword,
        phoneNumber: `09${String(700000000 + number).slice(-9)}`,
        address: ADDRESS,
        birthday: new Date(Date.UTC(2008 + (number % 5), number % 12, (number % 27) + 1)),
        gender: number % 2 === 0 ? "female" : "male",
        classId,
        parentId: parentId ?? undefined,
        status: "enrolled",
        bio: `Student at ${classes.find((c) => c.id === classId)?.name ?? "Taungoo Education Complex"}.`,
        profilePhoto: `https://api.dicebear.com/7.x/notionists/svg?seed=${username}`,
      },
    });
    createdStudents++;
    return student;
  };

  // ------------------------------------------------------- 1. parents/children
  const childrenByParent = new Map<string, number>();
  students.forEach((student) => {
    if (student.parentId) {
      childrenByParent.set(student.parentId, (childrenByParent.get(student.parentId) ?? 0) + 1);
    }
  });

  const unlinkedStudents = students.filter((student) => !student.parentId);

  for (let i = 0; i < parents.length; i++) {
    const parent = parents[i];
    if ((childrenByParent.get(parent.id) ?? 0) > 0) continue;
    const student = unlinkedStudents.shift();
    if (student) {
      await prisma.student.update({ where: { id: student.id }, data: { parentId: parent.id } });
    } else {
      await createStudent(parent.id, classes[i % classes.length].id);
    }
    childrenByParent.set(parent.id, (childrenByParent.get(parent.id) ?? 0) + 1);
  }

  for (const student of unlinkedStudents) {
    let best = parents[0];
    let bestCount = childrenByParent.get(best.id) ?? 0;
    for (const parent of parents) {
      const count = childrenByParent.get(parent.id) ?? 0;
      if (count < bestCount) {
        best = parent;
        bestCount = count;
      }
    }
    await prisma.student.update({ where: { id: student.id }, data: { parentId: best.id } });
    childrenByParent.set(best.id, bestCount + 1);
  }

  students = await prisma.student.findMany({ orderBy: { username: "asc" } });

  // ------------------------------------------------------- 2. bus routes
  const buses = await prisma.bus.findMany({ orderBy: { busNumber: "asc" } });
  const routeById = new Map(routes.map((route) => [route.id, route]));

  let busesRouted = 0;
  for (let i = 0; i < buses.length; i++) {
    const bus = buses[i];
    if (bus.routeId) continue;
    const route = routes[i % routes.length];
    const stop = route.stops[0];
    await prisma.bus.update({
      where: { id: bus.id },
      data: {
        routeId: route.id,
        status: "RUNNING",
        currentLatitude: stop?.latitude ?? 18.9405,
        currentLongitude: stop?.longitude ?? 96.4298,
        lastLocationAt: new Date(),
      },
    });
    bus.routeId = route.id;
    busesRouted++;
  }

  // ------------------------------------------------------- 3. student bus assignments
  const activeAssignments = await prisma.busStudentAssignment.findMany({ where: { isActive: true } });
  const assignedStudentIds = new Set(activeAssignments.map((row) => row.studentId));
  const ridersByBus = new Map<string, number>();
  activeAssignments.forEach((row) =>
    ridersByBus.set(row.busId, (ridersByBus.get(row.busId) ?? 0) + 1)
  );

  const unassigned = students.filter((student) => !assignedStudentIds.has(student.id));
  let assignmentsCreated = 0;

  const assignToBus = async (studentId: string, bus: (typeof buses)[number]) => {
    const route = routeById.get(bus.routeId!);
    if (!route) return false;
    const pickup = route.stops[0];
    const dropoff = route.stops[route.stops.length - 1];
    await prisma.busStudentAssignment.create({
      data: {
        studentId,
        busId: bus.id,
        routeId: route.id,
        pickupStopId: pickup?.id,
        dropoffStopId: dropoff?.id,
        isActive: true,
      },
    });
    ridersByBus.set(bus.id, (ridersByBus.get(bus.id) ?? 0) + 1);
    assignmentsCreated++;
    return true;
  };

  for (const bus of buses) {
    if ((ridersByBus.get(bus.id) ?? 0) > 0) continue;
    let student = unassigned.shift();
    if (!student) {
      const parent = parents[(ridersByBus.size + createdStudents) % parents.length];
      student = await createStudent(parent.id, classes[(buses.indexOf(bus) + 1) % classes.length].id);
    }
    await assignToBus(student.id, bus);
  }

  for (const student of unassigned) {
    let target = buses[0];
    let fewest = Infinity;
    for (const bus of buses) {
      const count = ridersByBus.get(bus.id) ?? 0;
      if (count < fewest) {
        fewest = count;
        target = bus;
      }
    }
    await assignToBus(student.id, target);
  }

  // Keep the Bus.driverId mirror in sync with the authoritative Driver.busId.
  const driverBuses = await prisma.driver.findMany({
    where: { busId: { not: null } },
    select: { id: true, busId: true },
  });
  const busById = new Map(buses.map((bus) => [bus.id, bus]));
  for (const driver of driverBuses) {
    const bus = busById.get(driver.busId!);
    if (!bus || bus.driverId === driver.id) continue;
    await prisma.bus.update({ where: { id: bus.id }, data: { driverId: driver.id } });
    bus.driverId = driver.id;
  }

  // ------------------------------------------------------- 4. trips
  const tripBuses = new Set(
    (await prisma.trip.findMany({ select: { busId: true } })).map((trip) => trip.busId)
  );
  let tripsCreated = 0;
  const now = new Date();
  for (const bus of buses) {
    if (!bus.driverId || !bus.routeId || tripBuses.has(bus.id)) continue;

    const morningStart = new Date(now);
    morningStart.setHours(6, 30, 0, 0);
    const morningEnd = new Date(now);
    morningEnd.setHours(7, 25, 0, 0);
    await prisma.trip.create({
      data: {
        busId: bus.id,
        driverId: bus.driverId,
        routeId: bus.routeId,
        tripType: "MORNING",
        status: "COMPLETED",
        scheduledStartAt: morningStart,
        actualStartAt: new Date(morningStart.getTime() + 2 * 60_000),
        scheduledEndAt: morningEnd,
        actualEndAt: new Date(morningEnd.getTime() - 2 * 60_000),
        startedBy: bus.driverId,
        completedBy: bus.driverId,
        notes: "Morning pickup completed.",
      },
    });

    const afternoonStart = new Date(now);
    afternoonStart.setHours(16, 0, 0, 0);
    await prisma.trip.create({
      data: {
        busId: bus.id,
        driverId: bus.driverId,
        routeId: bus.routeId,
        tripType: "AFTERNOON",
        status: "IN_PROGRESS",
        scheduledStartAt: afternoonStart,
        actualStartAt: new Date(afternoonStart.getTime() + 3 * 60_000),
        startedBy: bus.driverId,
        notes: "Evening drop-off in progress.",
      },
    });
    tripsCreated += 2;
  }

  // ------------------------------------------------------- 5. bus locations
  const locatedBuses = new Set(
    (await prisma.busLocation.findMany({ select: { busId: true } })).map((row) => row.busId)
  );
  let locationsCreated = 0;
  for (const bus of buses) {
    if (locatedBuses.has(bus.id)) continue;
    const route = routeById.get(bus.routeId!);
    const base = route?.stops[0] ?? { latitude: 18.9405, longitude: 96.4298 };
    for (let i = 0; i < 3; i++) {
      await prisma.busLocation.create({
        data: {
          busId: bus.id,
          latitude: base.latitude + (i - 1) * 0.0007,
          longitude: base.longitude + (i - 1) * 0.0009,
          speed: 18 + i * 4,
          heading: (i * 45) % 360,
          accuracy: 5,
          recordedAt: new Date(now.getTime() - (3 - i) * 2 * 60_000),
        },
      });
      locationsCreated++;
    }
  }

  // ------------------------------------------------------- 6. teachers
  const teachers = await prisma.teacher.findMany({ orderBy: { username: "asc" } });
  const teachingAssignments = await prisma.teachingAssignment.findMany();
  const assignmentKeys = new Set(
    teachingAssignments.map((row) => `${row.teacherId}|${row.classId}|${row.subjectId}`)
  );
  let teachersLinked = 0;
  let teachingCreated = 0;

  for (let i = 0; i < teachers.length; i++) {
    const teacher = teachers[i];
    const alreadyAssigned = teachingAssignments.some((row) => row.teacherId === teacher.id);
    if (alreadyAssigned && (teacher.assignedClassIds?.length ?? 0) > 0) continue;

    const classRoom = classes[i % classes.length];
    const subjectOne = subjects[i % subjects.length];
    const subjectTwo = subjects[(i + 3) % subjects.length];

    await prisma.teacher.update({
      where: { id: teacher.id },
      data: {
        assignedClassIds: Array.from(new Set([...(teacher.assignedClassIds ?? []), classRoom.id])),
        subjectIds: Array.from(
          new Set([...(teacher.subjectIds ?? []), subjectOne.id, subjectTwo.id])
        ),
        primaryClassId: teacher.primaryClassId ?? classRoom.id,
      },
    });

    for (const subject of [subjectOne, subjectTwo]) {
      const key = `${teacher.id}|${classRoom.id}|${subject.id}`;
      if (assignmentKeys.has(key)) continue;
      await prisma.teachingAssignment.create({
        data: {
          status: "active",
          teacherId: teacher.id,
          classId: classRoom.id,
          subjectId: subject.id,
        },
      });
      assignmentKeys.add(key);
      teachingCreated++;
    }
    teachersLinked++;
  }

  // ------------------------------------------------------- 7. attendance
  students = await prisma.student.findMany({ orderBy: { username: "asc" } });
  const admin = await prisma.admin.findFirst({ orderBy: { username: "asc" } });
  const todayKey = ymd(now);
  const schoolDays: string[] = [];
  for (let offset = 0; offset < 12 && schoolDays.length < 5; offset++) {
    const date = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    if (weekday(date) === "Sat" || weekday(date) === "Sun") continue;
    schoolDays.push(ymd(date));
  }

  let attendanceCreated = 0;
  for (const classRoom of classes) {
    const roster = students.filter((student) => student.classId === classRoom.id);
    if (!roster.length) continue;

    for (const day of schoolDays) {
      const dayStart = new Date(`${day}T00:00:00+06:30`);
      const dayEnd = new Date(`${day}T23:59:59.999+06:30`);
      const existing = await prisma.attendance.findMany({
        where: { classId: classRoom.id, lessonId: null, date: { gte: dayStart, lte: dayEnd } },
        select: { studentId: true },
      });
      const marked = new Set(existing.map((row) => row.studentId));
      const missing = roster.filter((student) => !marked.has(student.id));
      if (!missing.length) continue;

      const key = attendanceSessionKey(classRoom.id, day, null);
      let session = await prisma.attendanceSession.findUnique({ where: { sessionKey: key } });
      const at = new Date(`${day}T08:30:00+06:30`);
      if (!session) {
        session = await prisma.attendanceSession.create({
          data: {
            sessionKey: key,
            mode: "daily",
            date: at,
            status: day === todayKey ? "in_progress" : "finalized",
            revision: 1,
            classId: classRoom.id,
            createdById: admin?.id,
            createdByModel: "admin",
            finalizedAt: day === todayKey ? null : at,
          },
        });
      }

      for (let index = 0; index < missing.length; index++) {
        const absent = (index + day.length) % 13 === 0;
        const late = !absent && (index + day.length) % 7 === 0;
        await prisma.attendance.create({
          data: {
            date: at,
            present: !absent,
            late,
            minutesLate: late ? 5 + (index % 3) * 5 : 0,
            studentId: missing[index].id,
            classId: classRoom.id,
            lessonId: null,
            sessionId: session.id,
          },
        });
        attendanceCreated++;
      }
    }
  }

  // ------------------------------------------------------- summary
  const [
    studentCount,
    parentCount,
    teacherCount,
    driverCount,
    withParent,
    withBus,
    withAttendance,
    driversWithRiders,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.parent.count(),
    prisma.teacher.count(),
    prisma.driver.count(),
    prisma.student.count({ where: { parentId: { not: null } } }),
    prisma.busStudentAssignment.groupBy({ by: ["studentId"], where: { isActive: true } }),
    prisma.attendance.groupBy({ by: ["studentId"] }),
    prisma.busStudentAssignment.groupBy({ by: ["busId"], where: { isActive: true } }),
  ]);

  console.log("\n=== LINK COMPLETE ===");
  console.log(`students ${studentCount} (new ${createdStudents}) · parents ${parentCount} · teachers ${teacherCount} · drivers ${driverCount}`);
  console.log(`students with parent ${withParent} · with bus ${withBus.length} · with attendance ${withAttendance.length}`);
  console.log(`buses routed ${busesRouted} · assignments +${assignmentsCreated} · trips +${tripsCreated} · locations +${locationsCreated}`);
  console.log(`teachers linked ${teachersLinked} · teaching assignments +${teachingCreated} · attendance rows +${attendanceCreated}`);
  console.log(`buses with riders ${driversWithRiders.length}/${await prisma.bus.count()}`);
};

main()
  .catch((error) => {
    console.error("Link failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
