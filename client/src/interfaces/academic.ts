/**
 * Shapes returned by `GET /academic/overview` — the class-first academic
 * workspace shared by subjects, lessons, exams, assignments, results and
 * attendance. Counts are computed server-side and are already scoped to the
 * signed-in user, so a card can never reveal a class or subject the user may
 * not browse.
 */

export type IAcademicModule =
  | "subjects"
  | "lessons"
  | "exams"
  | "assignments"
  | "attendance";

export interface IAcademicPerson {
  _id: string;
  fullName: string;
  profilePhoto?: string;
}

export interface IAcademicClassCard {
  _id: string;
  name: string;
  grade: string;
  capacity: number;
  teacher: IAcademicPerson | null;
  /** Distinct subjects taught in this class. */
  subjectCount: number;
  studentCount: number;
  /** Records of the current module that belong to this class. */
  recordCount: number;
}

export interface IAcademicSubjectCard {
  _id: string;
  name: string;
  imgUrl: string;
  description: string;
  teachers: IAcademicPerson[];
  classes: Array<{ _id: string; name: string }>;
  /** Records of the current module that belong to this subject. */
  recordCount: number;
}

export interface IAcademicOverview {
  module: IAcademicModule;
  role: string;
  /** Whether the current role may create/edit records in this workspace. */
  canManage: boolean;
  classes: IAcademicClassCard[];
  subjects: IAcademicSubjectCard[];
}
