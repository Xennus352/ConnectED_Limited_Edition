import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, Plus, Search, ShieldCheck, ShieldOff } from "lucide-react";

import { Section } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUserBlocksService, IBlockedUserEntry } from "@/services/users/blocks";
import { useDirectorySearch } from "@/services/messages";
import { IDirectoryUser } from "@/interfaces/conversation";
import noUser from "@/assets/icons/no-user.svg";

const formatDate = (value?: string) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(d);
};

const BlockedUsersPage: React.FC = () => {
  const { getBlockedUsers, blockUser, unblockUser } = useUserBlocksService();
  const { data: blockedList = [], isLoading } = getBlockedUsers;

  const [filterQuery, setFilterQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState<IDirectoryUser | null>(null);
  const [reason, setReason] = useState("");

  const directoryQueryResult = useDirectorySearch(directoryQuery, addOpen);

  const blockedIdSet = useMemo(
    () => new Set(blockedList.map((entry: IBlockedUserEntry) => entry.blockedId)),
    [blockedList]
  );

  const filteredBlocked = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return blockedList;
    return blockedList.filter(
      (entry: IBlockedUserEntry) =>
        entry.user.fullName.toLowerCase().includes(q) ||
        entry.user.username.toLowerCase().includes(q) ||
        entry.user.role.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q)
    );
  }, [blockedList, filterQuery]);

  const candidates = useMemo(() => {
    const list = directoryQueryResult.data || [];
    return list.filter((u: IDirectoryUser) => !blockedIdSet.has(u._id));
  }, [directoryQueryResult.data, blockedIdSet]);

  const handleConfirmBlock = async () => {
    if (!selectedCandidate) return;
    await blockUser.mutateAsync({
      targetUserId: selectedCandidate._id,
      reason: reason.trim() || undefined,
    });
    setSelectedCandidate(null);
    setReason("");
    setDirectoryQuery("");
    setAddOpen(false);
  };

  return (
    <Section id="blocked-users-page">
      <div className="space-y-6">
        {/* Clean Architectural Header */}
        <header className="flex flex-col gap-3 border-b border-black/[0.06] pb-4 dark:border-white/[0.08] sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Blocked Users
              </h1>
              <span className="rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground dark:border-white/[0.1] dark:bg-[#11131A]">
                {blockedList.length}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Users you block cannot send you direct messages. You can unblock anyone at any time.
            </p>
          </div>

          <Button
            onClick={() => {
              setSelectedCandidate(null);
              setReason("");
              setDirectoryQuery("");
              setAddOpen(true);
            }}
            className="w-fit shrink-0"
          >
            <Plus className="size-4" />
            Block User
          </Button>
        </header>

        {/* Search & List Surface */}
        <Card className="overflow-hidden p-0">
          <div className="flex flex-col gap-3 border-b border-black/[0.06] px-5 py-3.5 dark:border-white/[0.08] sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter blocked users…"
                className="h-9 pl-9"
              />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              Showing {filteredBlocked.length} of {blockedList.length}
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredBlocked.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-14 text-center">
              <span className="grid size-11 place-items-center rounded-full border border-black/[0.06] bg-[#F7F7F5] text-muted-foreground dark:border-white/[0.08] dark:bg-[#0A0B0D]">
                <ShieldCheck className="size-5" />
              </span>
              <p className="text-sm font-medium text-foreground">
                {blockedList.length === 0
                  ? "No blocked users"
                  : "No blocked users match your search"}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {blockedList.length === 0
                  ? "Use the Block User button above or block someone directly from a chat conversation."
                  : "Try a different name, username, or role."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              <AnimatePresence initial={false}>
                {filteredBlocked.map((entry: IBlockedUserEntry) => (
                  <motion.li
                    key={entry._id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <Avatar className="size-10 shrink-0 border border-black/[0.06] dark:border-white/[0.08]">
                        <AvatarImage
                          src={entry.user.profilePhoto || noUser}
                          alt={entry.user.fullName}
                        />
                        <AvatarFallback>
                          {entry.user.fullName?.charAt(0) || "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {entry.user.fullName}
                          </p>
                          <Badge variant="neutral" className="capitalize">
                            {entry.user.role}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          @{entry.user.username} · Blocked {formatDate(entry.createdAt)}
                        </p>
                        {entry.reason && (
                          <p className="mt-1.5 text-xs text-foreground/80">
                            Note: {entry.reason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={unblockUser.isPending}
                        onClick={() => unblockUser.mutate(entry.blockedId)}
                      >
                        <ShieldOff className="size-3.5" />
                        Unblock
                      </Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>
      </div>

      {/* Add User to Block Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Block a user</DialogTitle>
            <DialogDescription>
              Select a user from the school directory. Once blocked, they will not be able to send you messages.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder="Search by name or username…"
                className="pl-9"
              />
            </div>

            <div className="max-h-56 overflow-y-auto rounded-[12px] border border-black/[0.06] divide-y divide-black/[0.06] dark:border-white/[0.08] dark:divide-white/[0.08]">
              {directoryQueryResult.isLoading ? (
                <div className="space-y-2 p-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No matching users available to block.
                </p>
              ) : (
                candidates.map((candidate: IDirectoryUser) => {
                  const active = selectedCandidate?._id === candidate._id;
                  return (
                    <button
                      key={candidate._id}
                      type="button"
                      onClick={() => setSelectedCandidate(candidate)}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? "bg-[#0F5C4C]/10 dark:bg-[#2F9E84]/15"
                          : "hover:bg-black/[0.025] dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <Avatar className="size-8 shrink-0">
                        <AvatarImage
                          src={candidate.profilePhoto || noUser}
                          alt={candidate.fullName}
                        />
                        <AvatarFallback>
                          {candidate.fullName?.charAt(0) || "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {candidate.fullName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{candidate.username} · <span className="capitalize">{candidate.role}</span>
                        </p>
                      </div>
                      {active && (
                        <span className="text-xs font-semibold text-primary">Selected</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground" htmlFor="block-reason">
                Reason / note (optional)
              </label>
              <Input
                id="block-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Unwanted messages"
                maxLength={240}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!selectedCandidate || blockUser.isPending}
              onClick={handleConfirmBlock}
            >
              <Ban className="size-3.5" />
              {blockUser.isPending ? "Blocking…" : "Confirm Block"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
};

export default BlockedUsersPage;
