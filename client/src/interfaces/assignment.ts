import { ILesson } from "./lesson";

export interface IAssignment {
  _id: string;
  name: string;
  startDate: string;
  dueDate: string;
  /** Maximum mark a student can score. */
  totalMarks: number;
  /** Contribution to the subject/term aggregate, as a percentage. */
  weight: number;
  lesson: ILesson;
  results: any[];
  createdAt: string;
  updatedAt: string;
}
