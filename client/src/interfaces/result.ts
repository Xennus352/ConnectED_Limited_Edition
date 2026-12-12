import { IExam } from "./exam";
import { IStudent } from "./user";
import { IAssignment } from "./assignment";
import { IClass } from "./class";
import { ISubject } from "./subject";

export type TResultStatus = "draft" | "published";

/** The person (admin or teacher) who recorded and released the result. */
export interface IResultRecorder {
  _id: string;
  fullName: string;
  profilePhoto: string;
  role: string;
}

export interface IResult {
  _id: string;
  score: number;
  /** Maximum mark the result was graded against. */
  totalMarks: number;
  /** Contribution to the subject/term aggregate, as a percentage. */
  weight: number;
  /** Server-computed: score / totalMarks * 100. */
  percentage: number;
  /** Server-computed letter grade (A*, A, B … F). */
  grade: string;
  /** Server-computed GPA point (4.0 scale). */
  gradePoint: number;
  status: TResultStatus;
  remarks: string;
  publishedAt: string | null;
  description: string;
  student: IStudent;
  exam: IExam;
  assignment: IAssignment;
  class: IClass;
  subject: ISubject | null;
  recordedBy: IResultRecorder | null;
  createdAt: string;
  updatedAt: string;
}

export interface IReportSheetSubject {
  subject: Pick<ISubject, "_id" | "name"> | { _id: null; name: string };
  average: number | null;
  grade: string | null;
}

export interface IReportSheetStudent {
  student: Pick<IStudent, "_id" | "fullName" | "profilePhoto" | "username">;
  results: IResult[];
  bySubject: IReportSheetSubject[];
  average: number | null;
  grade: string | null;
  gradePoint: number | null;
  passed: boolean | null;
  count: number;
  position: number | null;
}

export interface IReportSheet {
  class: Pick<IClass, "_id" | "name" | "grade">;
  assessment: { type: "exam" | "assignment"; id: string } | null;
  students: IReportSheetStudent[];
  summary: {
    totalStudents: number;
    assessed: number;
    classAverage: number | null;
    highest: number | null;
    lowest: number | null;
    passRate: number | null;
    results: number;
    published: number;
    draft: number;
  };
}
