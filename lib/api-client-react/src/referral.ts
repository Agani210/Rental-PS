import { useQuery } from "@tanstack/react-query";
import type { UseQueryOptions } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export interface ReferredMember {
  id: number;
  name: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
}

export interface ReferralBonusHistory {
  id: number;
  bonusAmount: number;
  note: string | null;
  createdAt: string;
}

export interface MemberReferralInfo {
  referralCode: string | null;
  referralCount: number;
  totalBonusEarned: number;
  countToNextBonus: number;
  nextMilestone: number;
  referredMembers: ReferredMember[];
  bonusHistory: ReferralBonusHistory[];
}

function getMemberTokenHeader(): Record<string, string> {
  const token = typeof window !== "undefined"
    ? (localStorage.getItem("member_token") || localStorage.getItem("auth_token"))
    : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const getMemberReferralInfo = async (memberId: number): Promise<MemberReferralInfo> => {
  return customFetch<MemberReferralInfo>(`/api/members/${memberId}/referral-info`, {
    headers: getMemberTokenHeader(),
  });
};

export const getMemberReferralInfoQueryKey = (memberId: number) =>
  ["member-referral-info", memberId] as const;

export function useGetMemberReferralInfo(
  memberId: number,
  options?: { query?: UseQueryOptions<MemberReferralInfo, Error> }
) {
  const { query: queryOptions } = options ?? {};
  return useQuery<MemberReferralInfo, Error>({
    queryKey: getMemberReferralInfoQueryKey(memberId),
    queryFn: () => getMemberReferralInfo(memberId),
    enabled: !!(memberId),
    ...queryOptions,
  });
}
