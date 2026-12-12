import React from "react";
import { ChevronRight, GraduationCap, Layers, School, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";

import { IAcademicClassCard, IAcademicModule, IAcademicSubjectCard } from "@/interfaces/academic";
import { cn } from "@/lib/utils";

const Stat: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div className='rounded-lg bg-muted/60 px-2.5 py-2 text-center'>
    <p className='text-base font-semibold leading-none'>{value}</p>
    <p className='mt-1 truncate text-[13px] text-muted-foreground'>{label}</p>
  </div>
);

const cardShell =
  "group relative flex h-full flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md";

interface ClassCardProps {
  klass: IAcademicClassCard;
  module: IAcademicModule;
  onSelect: (id: string) => void;
}

/** A grade/class the user may open. */
export const ClassCard: React.FC<ClassCardProps> = ({ klass, module, onSelect }) => {
  const { t } = useTranslation();
  const recordLabel =
    module === "subjects" ? t("academic_browse.subjects_count") : t("academic_browse.records");

  return (
    <div className={cardShell}>
      <button
        type='button'
        onClick={() => onSelect(klass._id)}
        className='flex h-full flex-col gap-4 p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        <div className='flex items-start gap-3'>
          <span className='rounded-xl bg-primary/10 p-3 text-primary'>
            <School size={20} />
          </span>
          <div className='min-w-0 flex-1'>
            <h3 className='truncate font-semibold'>{klass.name}</h3>
            <p className='mt-0.5 text-sm text-muted-foreground'>
              {klass.grade || t("academic_browse.no_grade")}
            </p>
          </div>
          <ChevronRight className='mt-1 h-5 w-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary' />
        </div>

        <div className='grid grid-cols-3 gap-2'>
          <Stat value={klass.recordCount} label={recordLabel} />
          <Stat value={klass.subjectCount} label={t("academic_browse.subjects_count")} />
          <Stat value={klass.studentCount} label={t("academic_browse.students_count")} />
        </div>

        <div className='mt-auto flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground'>
          <UserRound size={14} />
          <span className='truncate'>
            {klass.teacher?.fullName ?? t("academic_browse.no_teacher")}
          </span>
        </div>
      </button>
    </div>
  );
};

interface SubjectCardProps {
  subject: IAcademicSubjectCard;
  module: IAcademicModule;
  onSelect: (id: string) => void;
  /** Optional per-card management menu (subjects module only). */
  actions?: React.ReactNode;
}

/** A subject the user may open, across every class that teaches it. */
export const SubjectCard: React.FC<SubjectCardProps> = ({
  subject,
  module,
  onSelect,
  actions,
}) => {
  const { t } = useTranslation();

  return (
    <div className={cn(cardShell, "p-5")}>
      {actions ? <div className='absolute right-3 top-3 z-10'>{actions}</div> : null}

      <button
        type='button'
        onClick={() => onSelect(subject._id)}
        className='flex h-full flex-col gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        <div className='flex items-start gap-3 pr-8'>
          {subject.imgUrl ? (
            <img
              src={subject.imgUrl}
              alt={subject.name}
              className='h-11 w-11 shrink-0 rounded-xl border object-cover'
            />
          ) : (
            <span className='rounded-xl bg-violet-500/10 p-3 text-violet-600'>
              <GraduationCap size={20} />
            </span>
          )}
          <div className='min-w-0 flex-1'>
            <h3 className='truncate font-semibold'>{subject.name}</h3>
            <p className='mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground'>
              <UserRound size={12} />
              <span className='truncate'>
                {subject.teachers.length
                  ? subject.teachers.map((teacher) => teacher.fullName).join(", ")
                  : t("academic_browse.no_teacher")}
              </span>
            </p>
          </div>
        </div>

        {subject.description ? (
          <p className='line-clamp-2 text-sm text-muted-foreground'>{subject.description}</p>
        ) : null}

        {subject.classes.length ? (
          <div className='flex flex-wrap gap-1.5'>
            {subject.classes.slice(0, 4).map((klass) => (
              <span
                key={klass._id}
                className='rounded-full bg-muted px-2.5 py-0.5 text-[13px] font-medium text-muted-foreground'
              >
                {klass.name}
              </span>
            ))}
            {subject.classes.length > 4 ? (
              <span className='rounded-full bg-muted px-2.5 py-0.5 text-[13px] font-medium text-muted-foreground'>
                +{subject.classes.length - 4}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className='mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground'>
          <span className='flex items-center gap-1.5'>
            <Layers size={13} />
            {subject.classes.length} {t("academic_browse.classes_count")}
          </span>
          <span className='flex items-center gap-1.5 font-medium text-primary'>
            {module === "subjects"
              ? t("academic_browse.view_subject")
              : `${subject.recordCount} ${t("academic_browse.records")}`}
            <ChevronRight className='h-3.5 w-3.5 transition group-hover:translate-x-0.5' />
          </span>
        </div>
      </button>
    </div>
  );
};
