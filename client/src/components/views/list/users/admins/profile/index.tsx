import React from "react";
import { Link } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { ArrowLeft, Ban, CalendarDays, Mail, MessageSquare, ShieldCheck } from "lucide-react";

import Loading from "./loading";
import { Section } from "@/components/layout";
import { Details } from "./customs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TUser } from "@/interfaces/user";
import { useAdminService } from "@/services/users/admins";
import { IBlockedUserEntry, useUserBlocksService } from "@/services/users/blocks";

const formatDate = (value?: string | Date) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(d);
};

const AdminProfileView: React.FC = () => {
  const authUser = useAuthUser<TUser>();
  const { getAdminById } = useAdminService();
  const { getBlockedUsers, blockUser, unblockUser } = useUserBlocksService();
  const { data: adminData, isLoading } = getAdminById;

  const targetId = adminData?._id;
  const isSelf = Boolean(targetId && authUser?._id === targetId);
  const blockedList = (getBlockedUsers.data || []) as IBlockedUserEntry[];
  const isBlocked = Boolean(
    targetId && blockedList.some((b: IBlockedUserEntry) => b.blockedId === targetId)
  );

  return (
    <Section id="admin-profile-page">
      {isLoading ? (
        <Loading />
      ) : (
        <div className="grid grid-cols-1 gap-6 w-full">
          {/* Profile Card */}
          <Details adminData={adminData} />

          {/* Realistic Account & Access Overview */}
          <Card className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold tracking-tight text-foreground">
                  Account & Access Overview
                </h2>
                <p className="text-xs text-muted-foreground">
                  Verified ConnectED administrator account metadata
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {targetId && !isSelf && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={blockUser.isPending || unblockUser.isPending}
                    onClick={() =>
                      isBlocked
                        ? unblockUser.mutate(targetId)
                        : blockUser.mutate({ targetUserId: targetId })
                    }
                  >
                    {isBlocked ? (
                      <>
                        <ShieldCheck className="size-3.5 text-[#0F5C4C]" />
                        Unblock
                      </>
                    ) : (
                      <>
                        <Ban className="size-3.5 text-destructive" />
                        Block User
                      </>
                    )}
                  </Button>
                )}
                <Button variant="outline" size="sm" asChild>
                  <Link to="/list/messages">
                    <MessageSquare className="size-3.5" />
                    Message
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/list/admins">
                    <ArrowLeft className="size-3.5" />
                    All Admins
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="glass-subtle rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Mail className="size-3.5 text-primary" />
                  <span>Email Address</span>
                </div>
                <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                  {adminData?.email || "—"}
                </p>
              </div>

              <div className="glass-subtle rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-primary" />
                  <span>Account Status</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold capitalize text-primary">
                  {adminData?.status || (adminData?.isActive === false ? "Inactive" : "Active")}
                </p>
              </div>

              <div className="glass-subtle rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <CalendarDays className="size-3.5 text-primary" />
                  <span>Joined ConnectED</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold tabular-nums text-foreground">
                  {formatDate(adminData?.createdAt)}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}
    </Section>
  );
};

export default AdminProfileView;
