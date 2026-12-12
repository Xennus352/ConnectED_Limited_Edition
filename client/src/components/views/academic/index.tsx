import React from "react";
import { AlertCircle, LayoutGrid, RefreshCw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";

import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  IAcademicClassCard,
  IAcademicModule,
  IAcademicSubjectCard,
} from "@/interfaces/academic";
import { useAcademicOverview } from "@/services/academic";
import { ClassCard, SubjectCard } from "./cards";
import { ACADEMIC_MODULE_META, useAcademicBrowsing, useAcademicSearch } from "./config";
import AcademicContextBar from "./context-bar";

const CardSkeleton = () => (
  <div className='flex flex-col gap-4 rounded-xl border bg-card p-5'>
    <div className='flex items-center gap-3'>
      <Skeleton className='h-11 w-11 rounded-xl' />
      <div className='flex-1 space-y-2'>
        <Skeleton className='h-4 w-1/2' />
        <Skeleton className='h-3 w-1/3' />
      </div>
    </div>
    <div className='grid grid-cols-3 gap-2'>
      <Skeleton className='h-12 rounded-lg' />
      <Skeleton className='h-12 rounded-lg' />
      <Skeleton className='h-12 rounded-lg' />
    </div>
    <Skeleton className='h-4 w-2/3' />
  </div>
);

interface AcademicOverviewProps {
  module: IAcademicModule;
  /** Show the "browse by class" section (default: true). */
  showClasses?: boolean;
  /** Show the "browse by subject" section (default: true). */
  showSubjects?: boolean;
  /** Extra controls rendered next to the search box (e.g. an add button). */
  headerActions?: React.ReactNode;
  /** Optional per-card management menu for subject cards. */
  renderSubjectActions?: (subject: IAcademicSubjectCard) => React.ReactNode;
}

/**
 * The class-first landing view shared by all six academic modules: the user
 * first chooses a class or a subject and only then sees its records. Cards are
 * built from `GET /academic/overview`, which is scoped server-side, so nothing
 * here can show a class or subject the signed-in user may not browse.
 */
export const AcademicOverview: React.FC<AcademicOverviewProps> = ({
  module,
  showClasses = true,
  showSubjects = true,
  headerActions,
  renderSubjectActions,
}) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { term, setTerm } = useAcademicSearch();
  const meta = ACADEMIC_MODULE_META[module];

  const { data, isLoading, isError, refetch } = useAcademicOverview(module);

  const classes: IAcademicClassCard[] = data?.classes ?? [];
  const subjects: IAcademicSubjectCard[] = data?.subjects ?? [];
  const hasAny = classes.length > 0 || subjects.length > 0;
  const searching = Boolean(searchParams.get("search"));

  const open = (key: "class" | "subject", id: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete("search");
    next.delete("page");
    next.delete("view");
    next.delete("class");
    next.delete("subject");
    next.set(key, id);
    setSearchParams(next);
  };

  return (
    <Section id={`academic-overview-${module}`} title={t(meta.titleKey)}>
      <div className='flex flex-col gap-6'>
        <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
          <p className='max-w-2xl text-sm text-muted-foreground'>
            {t(meta.descriptionKey)}
          </p>
          <div className='flex items-center gap-2'>
            <div className='relative'>
              <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder={t("academic_browse.search_placeholder")}
                className='h-9 w-full pl-9 sm:w-64'
                aria-label={t("academic_browse.search_placeholder")}
              />
            </div>
            {headerActions}
          </div>
        </div>

        {isLoading ? (
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {Array.from({ length: 6 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : isError ? (
          <div className='flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card py-14 text-center'>
            <AlertCircle className='h-8 w-8 text-destructive' />
            <div>
              <p className='font-medium'>{t("academic_browse.error_title")}</p>
              <p className='text-sm text-muted-foreground'>
                {t("academic_browse.error_body")}
              </p>
            </div>
            <Button variant='outline' size='sm' onClick={() => refetch()}>
              <RefreshCw className='mr-1.5 h-4 w-4' />
              {t("academic_browse.retry")}
            </Button>
          </div>
        ) : !hasAny ? (
          <div className='flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card py-16 text-center'>
            <LayoutGrid className='h-8 w-8 text-muted-foreground' />
            <p className='font-medium'>
              {searching
                ? t("academic_browse.no_results")
                : t("academic_browse.empty_title")}
            </p>
            <p className='max-w-md text-sm text-muted-foreground'>
              {searching
                ? t("academic_browse.no_results_body")
                : t("academic_browse.empty_body")}
            </p>
          </div>
        ) : (
          <>
            {showClasses && classes.length > 0 ? (
              <section className='flex flex-col gap-3'>
                <h3 className='text-sm font-semibold uppercase tracking-wide text-muted-foreground'>
                  {t("academic_browse.browse_classes")}
                </h3>
                <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
                  {classes.map((klass) => (
                    <ClassCard
                      key={klass._id}
                      klass={klass}
                      module={module}
                      onSelect={(id) => open("class", id)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {showSubjects && subjects.length > 0 ? (
              <section className='flex flex-col gap-3'>
                <h3 className='text-sm font-semibold uppercase tracking-wide text-muted-foreground'>
                  {t("academic_browse.browse_subjects")}
                </h3>
                <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
                  {subjects.map((subject) => (
                    <SubjectCard
                      key={subject._id}
                      subject={subject}
                      module={module}
                      onSelect={(id) => open("subject", id)}
                      actions={renderSubjectActions?.(subject)}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </Section>
  );
};

interface AcademicModuleFrameProps {
  module: IAcademicModule;
  children: React.ReactNode;
}

/**
 * Wraps a module's record view. While no class/subject is selected it renders
 * the browse overview; once a context exists it renders the breadcrumb bar and
 * the module's existing table/card list, which the module's own service already
 * filters server-side from the same URL params.
 */
export const AcademicModuleFrame: React.FC<AcademicModuleFrameProps> = ({
  module,
  children,
}) => {
  const { isBrowsing } = useAcademicBrowsing(module);

  if (isBrowsing) {
    return <AcademicOverview module={module} />;
  }

  return (
    <div className='flex flex-col gap-3'>
      <AcademicContextBar module={module} />
      {children}
    </div>
  );
};
