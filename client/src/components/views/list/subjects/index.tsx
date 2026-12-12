import React from "react";

import { AcademicOverview } from "@/components/views/academic";
import { RowSubjectActions } from "@/components/ui/data-table";
import { IAcademicSubjectCard } from "@/interfaces/academic";
import AddBtn from "./customs/add-btn";

/**
 * Subjects are the one academic module with no class/subject context of their
 * own, so the page is always the subject-card catalogue. Cards keep the same
 * add/edit/delete affordances the table used to expose.
 */
const SubjectsPageView: React.FC = () => (
  <AcademicOverview
    module='subjects'
    showClasses={false}
    headerActions={<AddBtn />}
    renderSubjectActions={(subject: IAcademicSubjectCard) => (
      <RowSubjectActions row={{ original: subject }} />
    )}
  />
);

export default SubjectsPageView;
