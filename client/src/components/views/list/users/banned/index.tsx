import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { format } from "date-fns";
import {
  CheckCircle2,
  Clock,
  Plus,
  Search,
  ShieldAlert,
  UserX,
} from "lucide-react";

import { Section } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import noUser from "@/assets/icons/no-user.svg";
import { useBannedService, IBannedUser } from "@/services/users/banned";
import { useDirectorySearch } from "@/services/messages";
import { IDirectoryUser } from "@/interfaces/conversation";

const formatSuspendedDate = (value?: string | null) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : format(d, "MMM d, yyyy · HH:mm");
};

const BannedUsersView: React.FC = () => {
  const { getBannedUsers, suspendUser, unsuspendUser } = useBannedService();
  const { data: rawData, isLoading } = getBannedUsers;
  const data = (rawData || []) as IBannedUser[];

  const [filter, setFilter] = useState("");
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<IDirectoryUser | null>(null);
  const [reason, setReason] = useState("");

  const { data: rawDirectoryUsers, isLoading: searchingDirectory } =
    useDirectorySearch(directoryQuery, suspendOpen);
  const directoryUsers = (rawDirectoryUsers || []) as IDirectoryUser[];

  const suspendedIds = useMemo(
    () => new Set(data.map((u: IBannedUser) => u._id)),
    [data]
  );

  const filteredSuspended = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return data;
    return data.filter((u: IBannedUser) => {
      return (
        u.fullName?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.role?.toLowerCase().includes(q) ||
        (u.suspendedReason || "").toLowerCase().includes(q)
      );
    });
  }, [data, filter]);

  const selectableUsers = useMemo(
    () =>
      directoryUsers.filter(
        (u: IDirectoryUser) => !suspendedIds.has(u._id) && !u.isBanned
      ),
    [directoryUsers, suspendedIds]
  );

  const handleConfirmSuspend = () => {
    if (!selectedUser) return;
    suspendUser.mutate(
      { userId: selectedUser._id, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          setSuspendOpen(false);
          setSelectedUser(null);
          setReason("");
          setDirectoryQuery("");
        },
      }
    );
  };

  return (
    <Section id="suspended-users-view" title="Suspended Users">
      <div className="space-y-4">
        {/* Top bar: summary + search + primary Suspend User action */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <p className="text-sm text-muted-foreground">
              Suspended accounts cannot sign in or access ConnectED until reinstated.
            </p>
            <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">
              {data.length}
            </span>
          </div>

          <Button
            size="sm"
            className="h-9 gap-1.5 self-start sm:self-auto"
            onClick={() => {
              setSelectedUser(null);
              setReason("");
              setDirectoryQuery("");
              setSuspendOpen(true);
            }}
          >
            <Plus className="size-4" />
            Suspend User
          </Button>
        </div>

        {/* Filter bar */}
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by name, username, role, or reason..."
            className="h-9 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
          />
        </div>

        {/* Suspended users table / list */}
        <Card className="overflow-hidden p-0">
          {isLoading ? (
            <div className="flex flex-col gap-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : !filteredSuspended.length ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
              <div className="flex size-11 items-center justify-center rounded-full border border-border bg-muted/40 text-muted-foreground">
                <UserX className="size-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {data.length
                  ? "No suspended users match your filter"
                  : "No suspended users"}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {data.length
                  ? "Try adjusting your search query."
                  : "All accounts currently have active access. Use Suspend User above if you need to revoke access."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Suspended On</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <AnimatePresence initial={false}>
                    {filteredSuspended.map((user: IBannedUser) => (
                      <motion.tr
                        key={user._id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.18 }}
                        className="transition-colors hover:bg-muted/25"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar className="size-9 border border-border">
                              <AvatarImage
                                src={user.profilePhoto || noUser}
                                alt={user.fullName}
                              />
                              <AvatarFallback>
                                {user.fullName?.slice(0, 1) || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {user.fullName}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                @{user.username}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-medium capitalize text-foreground">
                            {user.role}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant="error"
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          >
                            <ShieldAlert className="size-3" />
                            Suspended
                          </Badge>
                        </td>
                        <td className="max-w-[240px] px-4 py-3.5">
                          <p className="truncate text-xs text-muted-foreground">
                            {user.suspendedReason || "No reason provided"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                            <Clock className="size-3.5 shrink-0" />
                            {formatSuspendedDate(user.suspendedAt)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg text-xs font-medium"
                            disabled={unsuspendUser.isPending}
                            onClick={() => unsuspendUser.mutate(user._id)}
                          >
                            <CheckCircle2 className="size-3.5 text-[#0F5C4C]" />
                            Reinstate
                          </Button>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Suspend User Modal */}
      <Dialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Suspend User Account</DialogTitle>
            <DialogDescription>
              Select a user to suspend. Their active session will be terminated immediately and they will be unable to sign in until reinstated.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Search directory */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Search directory
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={directoryQuery}
                  onChange={(e) => setDirectoryQuery(e.target.value)}
                  placeholder="Type a name or @username..."
                  className="h-9 w-full rounded-xl border border-input bg-transparent pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="max-h-52 overflow-y-auto rounded-xl border border-border divide-y divide-border">
                {searchingDirectory ? (
                  <div className="space-y-2 p-3">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                ) : !selectableUsers.length ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    No active users found.
                  </p>
                ) : (
                  selectableUsers.map((u: IDirectoryUser) => {
                    const active = selectedUser?._id === u._id;
                    return (
                      <button
                        key={u._id}
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-primary/10 text-foreground"
                            : "hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="size-8 border border-border">
                            <AvatarImage
                              src={u.profilePhoto || noUser}
                              alt={u.fullName}
                            />
                            <AvatarFallback>
                              {u.fullName?.slice(0, 1) || "?"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {u.fullName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              @{u.username}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                          {u.role}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Suspension reason */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Suspension reason (optional)
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="e.g., Policy violation, temporary administrative hold..."
                className="w-full rounded-xl border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSuspendOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!selectedUser || suspendUser.isPending}
              onClick={handleConfirmSuspend}
            >
              Suspend Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
};

export default BannedUsersView;
