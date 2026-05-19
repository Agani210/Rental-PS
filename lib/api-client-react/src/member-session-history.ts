import { useQuery } from "@tanstack/react-query";
import type { UseQueryOptions } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export interface MemberSessionHistoryItem {
  id: number;
  psUnitName: string;
  psType: string;
  startTime: string;
  endTime: string | null;
  durationMinutes: number | null;
  amount: number | null;
  paymentMethod: string | null;
  status: string;
  employeeName: string;
}

export interface MemberSessionHistoryResponse {
  data: MemberSessionHistoryItem[];
  total: number;
}

function getMemberTokenHeader(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("member_token") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const getMemberSessionHistory = async (id: number): Promise<MemberSessionHistoryResponse> => {
  return customFetch<MemberSessionHistoryResponse>(`/api/members/${id}/session-history`);
};

export const getMemberSessionHistoryQueryKey = (id: number) =>
  [`/api/members/${id}/session-history`] as const;

export function useGetMemberSessionHistory(
  id: number,
  options?: { query?: UseQueryOptions<MemberSessionHistoryResponse, Error> }
) {
  const { query: queryOptions } = options ?? {};
  return useQuery<MemberSessionHistoryResponse, Error>({
    queryKey: getMemberSessionHistoryQueryKey(id),
    queryFn: () => getMemberSessionHistory(id),
    enabled: !!(id),
    ...queryOptions,
  });
}

export const getMemberOwnSessionHistory = async (memberId: number): Promise<MemberSessionHistoryResponse> => {
  return customFetch<MemberSessionHistoryResponse>(`/api/members/${memberId}/session-history`, {
    headers: getMemberTokenHeader(),
  });
};

export const getGetMemberOwnSessionHistoryQueryKey = (memberId: number) =>
  ["member-session-history", memberId] as const;

export function useGetMemberOwnSessionHistory(
  memberId: number,
  options?: { query?: UseQueryOptions<MemberSessionHistoryResponse, Error> }
) {
  const { query: queryOptions } = options ?? {};
  return useQuery<MemberSessionHistoryResponse, Error>({
    queryKey: getGetMemberOwnSessionHistoryQueryKey(memberId),
    queryFn: () => getMemberOwnSessionHistory(memberId),
    enabled: !!(memberId),
    ...queryOptions,
  });
}
