import React from "react";
import { Navigate, Outlet, useOutlet } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { Suspense } from "react";

import { GlassDashboardLayout } from "@/components/views/dashboard/glass";
import ModalVisibility from "@/components/modals";
import { DriverGpsBroadcast } from "@/components/views/driver/gps-broadcast";
import { TUser } from "@/interfaces/user";

const DashboardContent = React.lazy(() => import("@/pages/dashboard"));

const GlassDashboardLayoutWrapper: React.FC = () => {
  const hasOutlet = useOutlet();
  const user = useAuthUser<TUser>() as TUser | null;
  const isDriver = user?.role?.toLowerCase?.() === "driver";

  return (
    <GlassDashboardLayout>
      <ModalVisibility />
      {isDriver ? <DriverGpsBroadcast key={user?._id} /> : null}
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center">
            <div className="size-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        }
      >
        {hasOutlet ? (
          <Outlet />
        ) : isDriver ? (
          <Navigate to="/driver/dashboard" replace />
        ) : (
          <DashboardContent />
        )}
      </Suspense>
    </GlassDashboardLayout>
  );
};

export default GlassDashboardLayoutWrapper;

