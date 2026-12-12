import React from "react";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";

import { Calendar } from "./customs";
import AdminDashboard from "./admin";
import ParentDashboard from "./parent";
import TeacherDashboard from "./teacher";
import StudentDashboard from "./student";
import { TUser } from "@/interfaces/user";
import { useEventsService } from "@/services/events";
import EventCards from "@/components/generic/event-cards";
import { useDashboardPreferences } from "@/hooks/useDashboardPreferences";

const HomePageComponent: React.FC = () => {
  const user = useAuthUser<TUser>();
  const { getAllEvents } = useEventsService();
  const { preferences } = useDashboardPreferences();

  const { data: eventsData, isLoading: isEventsDataLoading } = getAllEvents;

  // Admin, parent, and student dashboards manage their own full-width layout
  // so bottom modules (like School Operations) can span 100% width cleanly.
  const selfContainedDashboard =
    user?.role === "admin" ||
    user?.role === "super-admin" ||
    user?.role === "parent" ||
    user?.role === "student";

  const showTeacherRail = user?.role === "teacher";

  return (
    <div
      className={`grid gap-6 w-full min-w-0 ${
        selfContainedDashboard ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"
      }`}
    >
      <div className={selfContainedDashboard ? "min-w-0" : "min-w-0 lg:col-span-8"}>
        {(user?.role === "admin" || user?.role === "super-admin") && <AdminDashboard />}
        {user?.role === "teacher" && <TeacherDashboard />}
        {user?.role === "student" && <StudentDashboard />}
        {user?.role === "parent" && <ParentDashboard />}
      </div>

      {/* RIGHT RAIL (4 cols on desktop) */}
      {!selfContainedDashboard && (
        <aside className="flex flex-col gap-5 min-w-0 lg:col-span-4">
          {preferences.showCalendar && <Calendar />}

          {!showTeacherRail && preferences.showEvents && (
            <EventCards data={eventsData?.data} loading={isEventsDataLoading} />
          )}
        </aside>
      )}
    </div>
  );
};

export default HomePageComponent;
