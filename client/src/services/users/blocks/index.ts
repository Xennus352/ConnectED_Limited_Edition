import { useMutation, useQueryClient } from "@tanstack/react-query";
import useAxiosInstance from "@/api";
import useQueryHandler from "@/hooks/useQueryHandler";
import { useToast } from "@/hooks/use-toast";
import { conversationsKey } from "@/services/messages";
import { TRole } from "@/interfaces/user";

export interface IBlockedUserEntry {
  _id: string;
  blockedId: string;
  reason: string;
  createdAt: string;
  user: {
    _id: string;
    fullName: string;
    username: string;
    profilePhoto?: string;
    role: TRole;
    model: string;
  };
}

export const userBlocksKey = ["users", "blocks"] as const;

export const useUserBlocksService = () => {
  const $axios = useAxiosInstance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [...userBlocksKey] });
    queryClient.invalidateQueries({ queryKey: conversationsKey, exact: true });
    queryClient.invalidateQueries({ queryKey: ["directory"] });
  };

  const getBlockedUsers = useQueryHandler({
    queryKey: [...userBlocksKey],
    queryFn: async (): Promise<IBlockedUserEntry[]> => {
      const response = await $axios.get("/users/blocks");
      return response?.data?.data || [];
    },
  });

  const blockUser = useMutation({
    mutationFn: async (body: { targetUserId: string; reason?: string }) => {
      const response = await $axios.post("/users/blocks", body);
      return response?.data?.data as IBlockedUserEntry;
    },
    onSuccess: (entry) => {
      invalidate();
      toast({
        title: "User blocked",
        description: entry?.user?.fullName
          ? `${entry.user.fullName} can no longer send you messages.`
          : "This user has been added to your blocked list.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not block user",
      });
    },
  });

  const unblockUser = useMutation({
    mutationFn: async (targetId: string) => {
      const response = await $axios.delete(`/users/blocks/${targetId}`);
      return response?.data?.data;
    },
    onSuccess: () => {
      invalidate();
      toast({
        title: "User unblocked",
        description: "Messaging with this user is now restored.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not unblock user",
      });
    },
  });

  return { getBlockedUsers, blockUser, unblockUser };
};

export const useAdminChatBlockService = () => {
  const $axios = useAxiosInstance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: conversationsKey, exact: true });
    queryClient.invalidateQueries({ queryKey: ["directory"] });
  };

  const chatBlockUser = useMutation({
    mutationFn: async ({ userId, reason }: { userId: string; reason?: string }) => {
      const response = await $axios.put(`/users/${userId}/chat-block`, { reason });
      return response?.data?.data;
    },
    onSuccess: () => {
      invalidate();
      toast({
        title: "Chat access restricted",
        description: "This user can no longer send messages.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not restrict chat access",
      });
    },
  });

  const chatUnblockUser = useMutation({
    mutationFn: async (userId: string) => {
      const response = await $axios.put(`/users/${userId}/chat-unblock`);
      return response?.data?.data;
    },
    onSuccess: () => {
      invalidate();
      toast({
        title: "Chat access restored",
        description: "This user can send messages again.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: error?.response?.data?.message || "Could not restore chat access",
      });
    },
  });

  return { chatBlockUser, chatUnblockUser };
};
