import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../config/prisma";

const startOfDay = (input?: string) => {
  const base = input ? new Date(`${input}T00:00:00`) : new Date();
  const date = Number.isNaN(base.getTime()) ? new Date() : base;
  return {
    gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    lte: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999),
  };
};
const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * GET /api/analytics?date=YYYY-MM-DD
 * Powers the admin dashboard cards and charts.
 */
export const analytics = asyncHandler(async (req, res) => {
  const date = typeof req.query.date === "string" ? req.query.date : undefined;
  const range = startOfDay(date);
  const selected = date ? new Date(`${date}T12:00:00`) : new Date();
  const monday = new Date(selected);
  monday.setDate(selected.getDate() - ((selected.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  friday.setHours(23, 59, 59, 999);
  const yearStart = new Date(selected.getFullYear(), 0, 1);
  const yearEnd = new Date(selected.getFullYear(), 11, 31, 23, 59, 59, 999);

  const [
    adminsCount,
    teachersCount,
    studentsCount,
    parentsCount,
    maleStudents,
    femaleStudents,
    classesCount,
    subjectsCount,
    roomsCount,
    lessonsCount,
    examsCount,
    assignmentsCount,
    resultsCount,
    announcementsCount,
    eventsCount,
    attendanceOnDate,
    attendanceThisWeek,
    maintenanceThisYear,
    fuelThisYear,
  ] = await Promise.all([
    prisma.admin.count(),
    prisma.teacher.count(),
    prisma.student.count(),
    prisma.parent.count(),
    prisma.student.count({ where: { gender: { in: ["male", "MALE", "Male"] } } }),
    prisma.student.count({ where: { gender: { in: ["female", "FEMALE", "Female"] } } }),
    prisma.class.count(),
    prisma.subject.count(),
    prisma.room.count(),
    prisma.lesson.count(),
    prisma.exam.count(),
    prisma.assignment.count(),
    prisma.result.count(),
    prisma.announcement.count(),
    prisma.event.count(),
    prisma.attendance.findMany({ where: { date: range }, select: { present: true } }),
    prisma.attendance.findMany({ where: { date: { gte: monday, lte: friday } }, select: { date: true, present: true } }),
    prisma.maintenanceRecord.findMany({ where: { date: { gte: yearStart, lte: yearEnd } }, select: { date: true, totalCost: true, cost: true, partsCost: true, laborCost: true, otherCost: true } }),
    prisma.fuelRecord.findMany({ where: { date: { gte: yearStart, lte: yearEnd } }, select: { date: true, liters: true, pricePerLiter: true, totalCost: true } }),
  ]);

  const present = attendanceOnDate.filter((item) => item.present).length;
  const week = Array.from({ length: 5 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return {
      date: localDateKey(day),
      name: new Intl.DateTimeFormat("en", { weekday: "short" }).format(day),
      present: 0,
      absent: 0,
    };
  });
  const weekByDate = new Map(week.map((day) => [day.date, day]));
  for (const item of attendanceThisWeek) {
    const day = weekByDate.get(localDateKey(item.date));
    if (!day) continue;
    if (item.present) day.present += 1;
    else day.absent += 1;
  }

  const monthlyCosts = Array.from({ length: 12 }, (_, month) => ({
    name: new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(selected.getFullYear(), month, 1)),
    fuel: 0,
    maintenance: 0,
  }));
  for (const record of fuelThisYear) {
    monthlyCosts[record.date.getMonth()].fuel += record.totalCost ?? record.liters * (record.pricePerLiter ?? 0);
  }
  for (const record of maintenanceThisYear) {
    monthlyCosts[record.date.getMonth()].maintenance += record.totalCost ?? record.cost ?? ((record.partsCost ?? 0) + (record.laborCost ?? 0) + (record.otherCost ?? 0));
  }

  res.json({
    success: true,
    data: {
      date: date ?? new Date().toISOString().split("T")[0],
      adminsCount,
      teachersCount,
      studentsCount,
      parentsCount,
      maleStudents,
      femaleStudents,
      classesCount,
      subjectsCount,
      roomsCount,
      lessonsCount,
      examsCount,
      assignmentsCount,
      resultsCount,
      announcementsCount,
      eventsCount,
      attendance: {
        present,
        absent: attendanceOnDate.length - present,
        total: attendanceOnDate.length,
      },
      attendanceByDay: week,
      transportCostsByMonth: monthlyCosts,
    },
  });
});

export default analytics;
