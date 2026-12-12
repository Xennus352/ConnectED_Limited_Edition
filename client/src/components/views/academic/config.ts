import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { IAcademicModule } from "@/interfaces/academic";

export interface AcademicModuleMeta {
  /** `/list/<segment>` — the module's canonical route. */
  segment: string;
  /** i18n key for the sidebar/title label. */
  titleKey: string;
  /** i18n key for the one-line description shown above the cards. */
  descriptionKey: string;
}

/** Per-module presentation metadata, kept in one place so every workspace is
 * configured identically. */
export const ACADEMIC_MODULE_META: Record<IAcademicModule, AcademicModuleMeta> = {
  subjects: {
    segment: "subjects",
    titleKey: "app_sidebar.subjects",
    descriptionKey: "academic_browse.description_subjects",
  },
  lessons: {
    segment: "lessons",
    titleKey: "app_sidebar.lessons",
    descriptionKey: "academic_browse.description_lessons",
  },
  exams: {
    segment: "exams",
    titleKey: "app_sidebar.exams",
    descriptionKey: "academic_browse.description_exams",
  },
  assignments: {
    segment: "assignments",
    titleKey: "app_sidebar.assignments",
    descriptionKey: "academic_browse.description_assignments",
  },
  attendance: {
    segment: "attendances",
    titleKey: "app_sidebar.attendance",
    descriptionKey: "academic_browse.description_attendance",
  },
};

/**
 * Reads the workspace selection out of the URL. The academic workspace keeps
 * its context in `?class=` / `?subject=` search params (the same convention
 * every academic list service already uses) so a class/subject view is
 * deep-linkable and shareable.
 *
 * `?view=all` is an explicit escape hatch back to the flat, ungrouped list.
 */
export const useAcademicBrowsing = (module: IAcademicModule) => {
  const [searchParams] = useSearchParams();

  const rawClass = searchParams.get("class") ?? "";
  const rawSubject = searchParams.get("subject") ?? "";
  const viewAll = searchParams.get("view") === "all";

  const classId = rawClass && rawClass !== "all" ? rawClass : "";
  const subjectId = rawSubject && rawSubject !== "all" ? rawSubject : "";
  const hasContext = Boolean(classId || subjectId);

  // The subjects module has no class/subject context of its own: it always
  // shows the catalogue of subject cards.
  const isBrowsing = module === "subjects" || (!hasContext && !viewAll);

  return { classId, subjectId, hasContext, viewAll, isBrowsing };
};

/** Debounces the search box into `?search=` so typing does not fire a request
 * per keystroke. */
export const useAcademicSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTerm = searchParams.get("search") ?? "";
  const [term, setTerm] = useState(urlTerm);
  const latestParams = useRef(searchParams);
  latestParams.current = searchParams;

  useEffect(() => {
    if (term === (latestParams.current.get("search") ?? "")) return;
    const handle = window.setTimeout(() => {
      const next = new URLSearchParams(latestParams.current);
      next.delete("page");
      if (term.trim()) next.set("search", term.trim());
      else next.delete("search");
      setSearchParams(next, { replace: true });
    }, 350);
    return () => window.clearTimeout(handle);
  }, [term, setSearchParams]);

  // Stay in sync when the URL is changed from elsewhere (e.g. a Clear button).
  useEffect(() => {
    setTerm(urlTerm);
  }, [urlTerm]);

  return { term, setTerm };
};
