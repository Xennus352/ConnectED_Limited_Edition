export type AttendanceStatus = "present" | "late" | "absent";

export const attendanceStatus = (present: boolean, late: boolean): AttendanceStatus =>
  !present ? "absent" : late ? "late" : "present";

/** Stable occurrence identity: two timetable entries for one subject remain distinct. */
export const attendanceSessionKey = (
  classId: string,
  schoolDate: string,
  lessonId?: string | null
): string => `${classId}:${schoolDate}:${lessonId || "daily"}`;

/** Late students attended; punctuality is reported separately. */
export const attendanceRate = (present: number, late: number, eligible: number): number | null =>
  eligible > 0 ? ((present + late) / eligible) * 100 : null;
