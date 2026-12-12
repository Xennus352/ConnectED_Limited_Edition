import React from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Info,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import useProfilePageFeatures from "./features";

interface IProfileBlock {
  label: string;
  icon: React.ReactNode;
  value: string;
  fullWidth?: boolean;
}

/**
 * Parent profile is strictly read-only: account records are owned by the
 * school administration (the server rejects parent writes with a 403).
 * This view shows the parent their real details instead of an edit form
 * whose submit would just fail.
 */
const ParentProfile: React.FC = () => {
  const { t } = useTranslation();
  const { initialValues, error, isParentDataLoading } =
    useProfilePageFeatures();

  const extendedValues = initialValues as typeof initialValues & {
    gender?: string;
    birthday?: string | Date;
    address?: string;
    bio?: string;
  };

  const details: Array<IProfileBlock> = [
    {
      label: t("user_form.username"),
      icon: <UserRound className='h-4 w-4 text-muted-foreground' />,
      value: extendedValues.username || "—",
    },
    {
      label: t("user_form.email"),
      icon: <Mail className='h-4 w-4 text-muted-foreground' />,
      value: extendedValues.email || "—",
    },
    {
      label: t("user_form.phoneNumber"),
      icon: <Phone className='h-4 w-4 text-muted-foreground' />,
      value: extendedValues.phoneNumber || "—",
    },
    {
      label: t("user_form.gender"),
      icon: <UserRound className='h-4 w-4 text-muted-foreground' />,
      value: extendedValues.gender
        ? t(`user_form.${extendedValues.gender}`)
        : "—",
      fullWidth: true,
    },
    {
      label: t("user_form.birthday"),
      icon: <CalendarDays className='h-4 w-4 text-muted-foreground' />,
      value: extendedValues.birthday
        ? format(new Date(extendedValues.birthday), "MMMM dd, yyyy")
        : "—",
      fullWidth: true,
    },
  ];

  return (
    <div className='pt-6'>
      {isParentDataLoading ? (
        <>
          <div className='flex items-center gap-4 rounded-xl border bg-card p-5'>
            <Skeleton className='h-16 w-16 rounded-full' />
            <div className='flex-1 space-y-2'>
              <Skeleton className='h-5 w-40' />
              <Skeleton className='h-4 w-24' />
            </div>
          </div>
          <div className='mt-4 grid gap-3 sm:grid-cols-2'>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className='h-16 rounded-xl' />
            ))}
          </div>
        </>
      ) : error ? (
        <div className='rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-6 text-center text-sm text-destructive'>
          {error}
        </div>
      ) : (
        <>
          {/* Identity header */}
          <div className='flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5 shadow-sm'>
            {initialValues.profilePhoto ? (
              <img
                src={initialValues.profilePhoto}
                alt={initialValues.fullName}
                className='h-16 w-16 rounded-full border object-cover'
              />
            ) : (
              <div className='flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary'>
                {(initialValues.fullName || "P").charAt(0)}
              </div>
            )}
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <h3 className='text-lg font-bold tracking-tight'>
                  {initialValues.fullName || "—"}
                </h3>
                <Badge variant='default'>
                  <BookOpen className='mr-1 h-3 w-3' />
                  {t("parent_dashboard.role_parent")}
                </Badge>
              </div>
              <p className='mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground'>
                <BadgeCheck className='h-4 w-4 text-success' />
                {t("parent_dashboard.profile_status", {
                  status: t(`data-table.status_options.${initialValues.status || "active"}`),
                })}
              </p>
            </div>
          </div>

          {/* Details grid */}
          <div className='mt-4 grid gap-3 sm:grid-cols-2'>
            {details.map((detail) => (
              <div
                key={detail.label}
                className={`flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm${detail.fullWidth ? " sm:col-span-2" : ""}`}
              >
                <span className='flex shrink-0 items-center justify-center rounded-lg bg-muted mt-0.5'>
                  {detail.icon}
                </span>
                <div className='min-w-0'>
                  <p className='text-xs text-muted-foreground'>{detail.label}</p>
                  <p className='break-words text-sm font-medium [overflow-wrap:anywhere]'>
                    {detail.value}
                  </p>
                </div>
              </div>
            ))}
            <div className='flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm sm:col-span-2'>
              <span className='flex shrink-0 items-center justify-center rounded-lg bg-muted mt-0.5'>
                <MapPin className='h-4 w-4 text-muted-foreground' />
              </span>
              <div className='min-w-0 flex-1'>
                <p className='text-xs text-muted-foreground'>{t("user_form.address")}</p>
                <p className='break-words text-sm font-medium [overflow-wrap:anywhere]'>
                  {extendedValues.address || "—"}
                </p>
              </div>
            </div>
            <div className='flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm sm:col-span-2'>
              <span className='flex shrink-0 items-center justify-center rounded-lg bg-muted mt-0.5'>
                <BookOpen className='h-4 w-4 text-muted-foreground' />
              </span>
              <div className='min-w-0'>
                <p className='text-xs text-muted-foreground'>{t("user_form.bio")}</p>
                <p className='whitespace-pre-wrap text-sm font-medium'>
                  {extendedValues.bio || "—"}
                </p>
              </div>
            </div>
          </div>

          {/* Read-only notice */}
          <div className='mt-4 flex items-start gap-2 rounded-xl border bg-card p-4 shadow-sm text-sm text-foreground/80'>
            <Info className='mt-0.5 h-4 w-4 shrink-0 text-foreground/60' />
            <p className='text-foreground/90'>{t("parent_dashboard.profile_read_only_note")}</p>
          </div>
        </>
      )}
    </div>
  );
};

export default ParentProfile;
