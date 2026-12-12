import React from "react";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAcademicBrowseOptions } from "@/services/academic";
import {
  IAcademicClassCard,
  IAcademicModule,
  IAcademicSubjectCard,
} from "@/interfaces/academic";
import { ACADEMIC_MODULE_META } from "./config";

interface AcademicContextBarProps {
  module: IAcademicModule;
  /** Class currently being viewed, resolved by the parent page. */
  currentClass?: IAcademicClassCard;
  /** Subject currently being viewed, resolved by the parent page. */
  currentSubject?: IAcademicSubjectCard;
}

/**
 * The breadcrumb + "change context" controls shown above a class/subject
 * workspace. Selecting a different class or subject rewrites the URL, which is
 * the single source of truth for what every academic list service requests.
 */
const AcademicContextBar: React.FC<AcademicContextBarProps> = ({
  module,
  currentClass,
  currentSubject,
}) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const meta = ACADEMIC_MODULE_META[module];

  const { data, isLoading } = useAcademicBrowseOptions(module);

  const classId = searchParams.get("class") ?? "";
  const subjectId = searchParams.get("subject") ?? "";

  const classes: IAcademicClassCard[] = data?.classes ?? [];
  const subjects: IAcademicSubjectCard[] = data?.subjects ?? [];

  const resolvedClass =
    currentClass ?? classes.find((klass) => klass._id === classId);
  const resolvedSubject =
    currentSubject ?? subjects.find((subject) => subject._id === subjectId);

  // When a class is selected, only offer the subjects that class teaches.
  const subjectOptions =
    classId && classId !== "all"
      ? subjects.filter((subject) =>
          subject.classes.some((klass) => klass._id === classId)
        )
      : subjects;

  const update = (key: "class" | "subject", value: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    next.delete("view");
    if (!value || value === "all") {
      next.delete(key);
      // Clearing the class makes a subject-only view ambiguous, so drop both.
      if (key === "class") next.delete("subject");
    } else {
      next.set(key, value);
      // A class switch invalidates a subject that class may not teach.
      if (key === "class") next.delete("subject");
    }
    setSearchParams(next);
  };

  const backToOverview = (event: React.MouseEvent) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    next.delete("class");
    next.delete("subject");
    next.delete("view");
    next.delete("page");
    setSearchParams(next);
  };

  return (
    <div className='flex flex-col gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm lg:flex-row lg:items-center lg:justify-between'>
      <nav
        aria-label='breadcrumb'
        className='flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground'
      >
        <Link
          to={`/list/${meta.segment}`}
          onClick={backToOverview}
          className='shrink-0 transition hover:text-foreground'
        >
          {t("academic_browse.breadcrumb_home")}
        </Link>
        <ChevronRight className='h-3.5 w-3.5 shrink-0' />
        <span className='shrink-0'>{t(meta.titleKey)}</span>
        {resolvedClass ? (
          <>
            <ChevronRight className='h-3.5 w-3.5 shrink-0' />
            <span className='truncate font-medium text-foreground'>
              {resolvedClass.name}
            </span>
          </>
        ) : null}
        {resolvedSubject ? (
          <>
            <ChevronRight className='h-3.5 w-3.5 shrink-0' />
            <span className='truncate font-medium text-foreground'>
              {resolvedSubject.name}
            </span>
          </>
        ) : null}
      </nav>

      <div className='flex flex-wrap items-center gap-2'>
        {isLoading ? (
          <>
            <Skeleton className='h-9 w-36 rounded-md' />
            <Skeleton className='h-9 w-36 rounded-md' />
          </>
        ) : (
          <>
            <Select
              value={classId || "all"}
              onValueChange={(value) => update("class", value)}
            >
              <SelectTrigger className='h-9 w-[10rem]' aria-label={t("academic_browse.class_filter")}>
                <SelectValue placeholder={t("academic_browse.all_classes")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>
                  {t("academic_browse.all_classes")}
                </SelectItem>
                {classes.map((klass) => (
                  <SelectItem key={klass._id} value={klass._id}>
                    {klass.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={subjectId || "all"}
              onValueChange={(value) => update("subject", value)}
            >
              <SelectTrigger className='h-9 w-[10rem]' aria-label={t("academic_browse.subject_filter")}>
                <SelectValue placeholder={t("academic_browse.all_subjects")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>
                  {t("academic_browse.all_subjects")}
                </SelectItem>
                {subjectOptions.map((subject) => (
                  <SelectItem key={subject._id} value={subject._id}>
                    {subject.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}

        <Button
          type='button'
          variant='outline'
          size='sm'
          className='h-9'
          onClick={backToOverview}
        >
          <LayoutGrid className='mr-1.5 h-4 w-4' />
          {t("academic_browse.browse_all")}
        </Button>
      </div>
    </div>
  );
};

export default AcademicContextBar;
