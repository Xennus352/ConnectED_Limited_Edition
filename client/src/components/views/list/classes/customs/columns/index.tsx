import React, { useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { CalendarDays, Clock3, MapPin, UserRound } from "lucide-react";
import { TUser } from "@/interfaces/user";
import useAxiosInstance from "@/api";

import {
  RowClassActions,
  ColumnHeader,
  RowSelection,
  RowSelectionHeader,
} from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IClass } from "@/interfaces/class";

const DAYS_ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

const formatSchoolTime = (raw: string) => {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "Asia/Yangon",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
};

const ClassTimetableButton: React.FC<{ classItem: IClass }> = ({ classItem }) => {
  const [open, setOpen] = useState(false);
  const axios = useAxiosInstance();

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ["lessons", "class", classItem._id, "timetable-modal"],
    queryFn: async () => {
      const res = await axios.get(`/lessons/class/${classItem._id}`, {
        params: { limit: 200, publishedOnly: "true" },
      });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      return list;
    },
    enabled: open && Boolean(classItem._id),
    staleTime: 15_000,
  });

  const daysWithLessons = DAYS_ORDER.filter((day) =>
    lessons.some((l: any) => String(l.day).toUpperCase() === day)
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 rounded-lg text-xs"
        onClick={() => setOpen(true)}
      >
        <CalendarDays className="size-3.5 text-primary" />
        Timetable
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarDays className="size-5 text-primary" />
              {classItem.name} — Published Timetable
            </DialogTitle>
            <DialogDescription>
              Weekly class schedule in school time (Asia/Yangon). Updates automatically when a timetable is published.
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="space-y-3 py-4">
              <div className="h-14 animate-pulse rounded-xl bg-muted" />
              <div className="h-14 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : !lessons.length ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No published timetable lessons for {classItem.name} yet.
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {daysWithLessons.map((day) => {
                const dayLessons = lessons
                  .filter((l: any) => String(l.day).toUpperCase() === day)
                  .sort(
                    (a: any, b: any) =>
                      new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
                  );
                return (
                  <div key={day} className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {day.slice(0, 1) + day.slice(1).toLowerCase()}
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {dayLessons.map((lesson: any) => (
                        <div
                          key={lesson._id ?? lesson.id}
                          className="rounded-xl border border-border bg-card/80 p-3 text-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-foreground">
                              {lesson.subject?.name ?? lesson.name}
                            </p>
                            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                              <Clock3 className="mr-1 inline size-3" />
                              {formatSchoolTime(lesson.startTime)} – {formatSchoolTime(lesson.endTime)}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            {(lesson.teacher?.fullName || lesson.teacherLabel) && (
                              <span className="inline-flex items-center gap-1">
                                <UserRound className="size-3.5" />
                                {lesson.teacher?.fullName ?? lesson.teacherLabel}
                              </span>
                            )}
                            {(lesson.room?.name || lesson.roomLabel) && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3.5" />
                                {lesson.room?.name ?? lesson.roomLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export const useColumns = () => {
  const { t } = useTranslation();
  const user = useAuthUser() as TUser | null;
  const isAdmin = user?.role === "admin" || user?.role === "super-admin";

  const columns: ColumnDef<IClass>[] = [
    {
      id: "select",
      header: ({ table }) => <RowSelectionHeader table={table} />,
      cell: ({ row }) => <RowSelection row={row} />,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => <ColumnHeader column={column} title='name' />,
      cell: ({ row }) => (
        <span>{row.original.name} {t('user_form.class')}</span>
      ),
    },
    {
      accessorKey: "capacity",
      header: ({ column }) => <ColumnHeader column={column} title='capacity' />,
      cell: ({ row }) => (
        <span>
          {row.original?.capacity}{" "}
          {row.original?.capacity > 1
            ? t("app_sidebar.students")
            : t("students_list_profile.student")}
        </span>
      ),
    },
    {
      accessorKey: "room",
      header: ({ column }) => <ColumnHeader column={column} title='room' />,
      cell: ({ row }) =>
        row.original?.room ? (
          <span>
            {row.original?.room?.name} {t("class_form.room")}
          </span>
        ) : (
          "-"
        ),
    },
    {
      accessorKey: "teacher",
      header: ({ column }) => <ColumnHeader column={column} title='teacher' />,
      cell: ({ row }) => (
        <Link
          to={`/list/teachers/${row.original?.teacher?._id}`}
          className='hover:underline hover:text-primary'
        >
          {row.original?.teacher?.fullName}
        </Link>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <ColumnHeader column={column} title='createdAt' />
      ),
      cell: ({ row }) => {
        const createdAt = new Date(row.original?.createdAt);
        return format(new Date(createdAt), "MMMM dd, yyyy");
      },
    },
    {
      id: "timetable",
      header: () => <span>Timetable</span>,
      cell: ({ row }) => <ClassTimetableButton classItem={row.original} />,
      enableSorting: false,
    },
    ...(isAdmin ? [{
      accessorKey: "actions",
      header: () => (
        <div className='text-right'>{t("data-table.columns.actions")}</div>
      ),
      cell: ({ row }: { row: any }) => <RowClassActions row={row} />,
    }] : []),
  ];

  return {
    columns,
  };
};

export default useColumns;
