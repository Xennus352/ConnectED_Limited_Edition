import { prisma } from "../../config/prisma";
import { teacherClassIds } from "../../lib/authz";
import { resolveDriverBusId } from "../transportation/fleet";
import { AiRole } from "./ai.policy";
import { assignedClassWhere, linkedChildrenWhere, ownStudentWhere } from "./ai.scopes";

const sinceDays = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const published = { in: ["approved", "finished"] };

/** Build a small, role-scoped context. There are intentionally no model tools,
 * raw SQL hooks, or client-provided record identifiers in this service. */
export const buildAiContext = async (role: AiRole, userId: string): Promise<Record<string, unknown>> => {
  if (role === "admin" || role === "super-admin") {
    const after = sinceDays(30);
    const [students, teachers, classes, lessonCount, lessons, exams, assignments, attendanceTotal, presentTotal, recentAttendance, resultStats] = await Promise.all([
      prisma.student.count(), prisma.teacher.count(), prisma.class.count(), prisma.lesson.count(),
      prisma.lesson.findMany({ select: { name: true, day: true, startTime: true, endTime: true, class: { select: { name: true } }, teacher: { select: { fullName: true } }, room: { select: { name: true } } }, take: 150 }),
      prisma.exam.count({ where: { startTime: { gte: new Date() } } }),
      prisma.assignment.count({ where: { dueDate: { gte: new Date() } } }),
      prisma.attendance.count({ where: { date: { gte: after } } }),
      prisma.attendance.count({ where: { date: { gte: after }, present: true } }),
      prisma.attendance.count({ where: { date: { gte: after }, present: false } }),
      prisma.result.aggregate({ _count: { _all: true }, _avg: { percentage: true } }),
    ]);
    return { scope: "single-school; authorized administrator", students, teachers, classes, lessonCount, timetableForConflictReview: lessons, upcomingExams: exams, upcomingAssignments: assignments, attendanceLast30Days: { total: attendanceTotal, present: presentTotal, absent: recentAttendance }, storedResults: { count: resultStats._count._all, averagePercentage: resultStats._avg.percentage, note: "Results store score, totalMarks, percentage, letter grade and GPA; draft rows are hidden from students and parents." } };
  }

  if (role === "teacher") {
    const classIds = [...await teacherClassIds(userId)];
    if (!classIds.length) return { scope: "teacher's assigned classes", assignedClasses: [], note: "No class assignments are currently linked to this account." };
    const [classes, lessons] = await Promise.all([
      prisma.class.findMany({ where: { id: { in: classIds } }, select: { id: true, name: true, grade: true } }),
      prisma.lesson.findMany({ where: { classId: { in: classIds } }, select: { id: true, name: true, day: true, startTime: true, endTime: true, classId: true, teacherId: true, room: { select: { name: true } }, subject: { select: { name: true } } }, take: 100 }),
    ]);
    const lessonIds = lessons.map((lesson) => lesson.id);
    const [exams, assignments, attendance, resultStats] = lessonIds.length ? await Promise.all([
      prisma.exam.findMany({ where: { lessonId: { in: lessonIds }, startTime: { gte: new Date() } }, select: { name: true, startTime: true, lesson: { select: { name: true, class: { select: { name: true } }, subject: { select: { name: true } } } } }, take: 20 }),
      prisma.assignment.findMany({ where: { lessonId: { in: lessonIds }, dueDate: { gte: new Date() } }, select: { name: true, dueDate: true, lesson: { select: { name: true, class: { select: { name: true } }, subject: { select: { name: true } } } } }, take: 20 }),
      prisma.attendance.findMany({ where: { ...assignedClassWhere(classIds), date: { gte: sinceDays(30) } }, select: { present: true, late: true }, take: 500 }),
      prisma.result.aggregate({ where: assignedClassWhere(classIds), _count: { _all: true }, _avg: { percentage: true } }),
    ]) : [[], [], [], { _count: { _all: 0 }, _avg: { percentage: null } }];
    const present = attendance.filter((row) => row.present).length;
    const late = attendance.filter((row) => row.late).length;
    return { scope: "teacher's authorized classes only", classes, lessons, upcomingExams: exams, upcomingAssignments: assignments, attendanceLast30Days: { total: attendance.length, present, absent: attendance.length - present, late }, storedResults: { count: resultStats._count._all, averagePercentage: resultStats._avg.percentage, note: "Results store score, totalMarks, percentage, letter grade and GPA; draft rows are hidden from students and parents." } };
  }

  if (role === "student") {
    const student = await prisma.student.findUnique({ where: { id: userId }, select: { id: true, fullName: true, classId: true, class: { select: { name: true, grade: true } } } });
    if (!student) return { scope: "authenticated student", records: [] };
    const lessons = student.classId ? await prisma.lesson.findMany({ where: { classId: student.classId }, select: { id: true, name: true, day: true, startTime: true, endTime: true, room: { select: { name: true } }, subject: { select: { name: true } }, teacher: { select: { fullName: true } } }, take: 100 }) : [];
    const lessonIds = lessons.map((lesson) => lesson.id);
    const [exams, assignments, attendance, results, announcements, events] = await Promise.all([
      lessonIds.length ? prisma.exam.findMany({ where: { lessonId: { in: lessonIds }, startTime: { gte: new Date() } }, select: { name: true, startTime: true, endTime: true, lesson: { select: { name: true, subject: { select: { name: true } } } } }, orderBy: { startTime: "asc" }, take: 10 }) : [],
      lessonIds.length ? prisma.assignment.findMany({ where: { lessonId: { in: lessonIds }, dueDate: { gte: new Date() } }, select: { name: true, startDate: true, dueDate: true, lesson: { select: { name: true, subject: { select: { name: true } } } } }, orderBy: { dueDate: "asc" }, take: 10 }) : [],
      prisma.attendance.findMany({ where: { ...ownStudentWhere(userId), date: { gte: sinceDays(90) } }, select: { date: true, present: true, late: true }, orderBy: { date: "desc" }, take: 90 }),
      prisma.result.findMany({ where: { ...ownStudentWhere(userId), status: "published" }, select: { score: true, totalMarks: true, percentage: true, grade: true, remarks: true, exam: { select: { name: true } }, assignment: { select: { name: true } }, subject: { select: { name: true } }, class: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.announcement.findMany({ where: { status: published, OR: [{ classId: null }, ...(student.classId ? [{ classId: student.classId }] : [])] }, select: { name: true, description: true, date: true }, orderBy: { date: "desc" }, take: 5 }),
      prisma.event.findMany({ where: { status: published, OR: [{ classId: null }, ...(student.classId ? [{ classId: student.classId }] : [])], startDate: { gte: new Date() } }, select: { name: true, description: true, startDate: true }, orderBy: { startDate: "asc" }, take: 5 }),
    ]);
    const present = attendance.filter((item) => item.present).length;
    return { scope: "authenticated student's own records and class-visible information", student: { fullName: student.fullName, class: student.class }, timetable: lessons, upcomingExams: exams, upcomingAssignments: assignments, attendanceLast90Days: { total: attendance.length, present, absent: attendance.length - present, late: attendance.filter((item) => item.late).length }, availableResults: results, publishedAnnouncements: announcements, upcomingPublishedEvents: events };
  }

  if (role === "parent") {
    const children = await prisma.student.findMany({ where: linkedChildrenWhere(userId), select: { id: true, fullName: true, classId: true, class: { select: { name: true, grade: true } } }, take: 20 });
    const childContexts = await Promise.all(children.map(async (child) => {
      const lessons = child.classId ? await prisma.lesson.findMany({ where: { classId: child.classId }, select: { id: true, name: true, subject: { select: { name: true } } }, take: 100 }) : [];
      const lessonIds = lessons.map((lesson) => lesson.id);
      const [attendance, results, exams, assignments] = await Promise.all([
        prisma.attendance.findMany({ where: { ...ownStudentWhere(child.id), date: { gte: sinceDays(30) } }, select: { present: true, late: true, date: true }, take: 100 }),
        prisma.result.findMany({ where: { ...ownStudentWhere(child.id), status: "published" }, select: { score: true, totalMarks: true, percentage: true, grade: true, remarks: true, exam: { select: { name: true } }, assignment: { select: { name: true } }, subject: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
        lessonIds.length ? prisma.exam.findMany({ where: { lessonId: { in: lessonIds }, startTime: { gte: new Date() } }, select: { name: true, startTime: true, lesson: { select: { subject: { select: { name: true } } } } }, orderBy: { startTime: "asc" }, take: 8 }) : [],
        lessonIds.length ? prisma.assignment.findMany({ where: { lessonId: { in: lessonIds }, dueDate: { gte: new Date() } }, select: { name: true, dueDate: true, lesson: { select: { subject: { select: { name: true } } } } }, orderBy: { dueDate: "asc" }, take: 8 }) : [],
      ]);
      return { child: child.fullName, class: child.class, attendanceLast30Days: { total: attendance.length, present: attendance.filter((row) => row.present).length, absent: attendance.filter((row) => !row.present).length, late: attendance.filter((row) => row.late).length }, availableResults: results, upcomingExams: exams, upcomingAssignments: assignments };
    }));
    const childIds = children.map((child) => child.classId).filter((id): id is string => Boolean(id));
    const classIds = [...new Set(childIds)];
    const [announcements, events] = await Promise.all([
      prisma.announcement.findMany({ where: { status: published, OR: [{ classId: null }, { classId: { in: classIds } }] }, select: { name: true, description: true, date: true }, orderBy: { date: "desc" }, take: 8 }),
      prisma.event.findMany({ where: { status: published, OR: [{ classId: null }, { classId: { in: classIds } }], startDate: { gte: new Date() } }, select: { name: true, description: true, startDate: true }, orderBy: { startDate: "asc" }, take: 8 }),
    ]);
    return { scope: "only students explicitly linked to this authenticated parent", linkedChildren: childContexts, publishedAnnouncements: announcements, upcomingPublishedEvents: events };
  }

  // Driver: never expose a full rider roster to the model; include only the
  // driver's assigned bus, route and trip status, plus aggregate rider count.
  const busId = await resolveDriverBusId(userId);
  if (!busId) return { scope: "driver's own assignment", assignment: null, note: "No bus is assigned to this driver account." };
  const bus = await prisma.bus.findUnique({ where: { id: busId }, select: {
    busNumber: true, registrationNumber: true, status: true, lastLocationAt: true,
    route: { select: { name: true, startLocation: true, endLocation: true, stops: { where: { isActive: true }, orderBy: { sequence: "asc" }, select: { name: true, sequence: true, estimatedArrival: true } } } },
    studentAssignments: { where: { isActive: true }, select: { id: true } },
    trips: { where: { status: { in: ["SCHEDULED", "READY", "BOARDING", "IN_PROGRESS", "DELAYED"] } }, orderBy: { scheduledStartAt: "asc" }, take: 5, select: { tripType: true, status: true, scheduledStartAt: true, scheduledEndAt: true, delayMinutes: true, route: { select: { name: true } } } },
  } });
  return { scope: "driver's assigned bus only", assignment: bus ? { busNumber: bus.busNumber, registrationNumber: bus.registrationNumber, status: bus.status, lastLocationAt: bus.lastLocationAt, route: bus.route, activeRiderCount: bus.studentAssignments.length, trips: bus.trips } : null };
};
