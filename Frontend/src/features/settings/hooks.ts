import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearSessionData } from '../auth/api.ts';
import { fetchSessions, logoutEverywhere, revokeSession, settingsKeys } from './api.ts';

export function useSessions() {
  return useQuery({
    queryKey: settingsKeys.sessions(),
    queryFn: ({ signal }) => fetchSessions(signal),
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeSession,
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsKeys.sessions() }),
  });
}

/** Ends every session; this browser is then signed out and sent to the login page. */
export function useLogoutEverywhere() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutEverywhere,
    onSuccess: () => clearSessionData(queryClient),
  });
}
