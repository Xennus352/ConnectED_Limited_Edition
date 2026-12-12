import { useToast } from "@/hooks/use-toast";
import useQueryHandler from "@/hooks/useQueryHandler";
import useAxiosInstance from "@/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IDirectoryUser } from "@/interfaces/conversation";

/** A suspended user as returned by `GET /api/users/suspended` (or `/banned`). */
export interface IBannedUser extends IDirectoryUser {
  isBanned: boolean;
  fullName: string;
  status?: string;
  suspendedReason?: string | null;
  suspendedAt?: string | null;
  chatBlocked?: boolean;
  [key: string]: unknown;
}

export const bannedKey = ["users", "banned"] as const;

export const useBannedService = () => {
  const $axios = useAxiosInstance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: bannedKey });
    queryClient.invalidateQueries({ queryKey: ["directory"] });
  };

  const getBannedUsers = useQueryHandler({
    queryKey: [...bannedKey],
    queryFn: async (): Promise<IBannedUser[]> => {
      const response = await $axios.get("/users/suspended");
      return response?.data?.data || [];
    },
  });

  const banUser = useMutation({
    mutationFn: async (
      input: string | { userId: string; reason?: string }
    ) => {
      const userId = typeof input === "string" ? input : input.userId;
      const reason = typeof input === "string" ? undefined : input.reason;
      const response = await $axios.put(`/users/${userId}/suspend`, {
        reason: reason || undefined,
      });
      return response?.data?.data;
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "User suspended" });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not suspend the user",
      });
    },
  });

  const unbanUser = useMutation({
    mutationFn: async (userId: string) => {
      const response = await $axios.put(`/users/${userId}/unsuspend`);
      return response?.data?.data;
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "User reinstated" });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not reinstate the user",
      });
    },
  });

  return {
    getBannedUsers,
    banUser,
    unbanUser,
    suspendUser: banUser,
    unsuspendUser: unbanUser,
  };
};