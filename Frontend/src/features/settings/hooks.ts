import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authKeys, clearSessionData } from '../auth/api.ts';
import { dashboardKeys } from '../dashboard/api.ts';
import { reminderKeys } from '../reminders/api.ts';
import {
  changePassword,
  fetchSessions,
  logoutEverywhere,
  revokeSession,
  settingsKeys,
  updateProfile,
} from './api.ts';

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

/**
 * Saves profile changes. The signed-in user is updated in place, so the new name, business
 * and time zone show everywhere at once. A new time zone moves day boundaries, so the
 * dashboard and reminder views are refetched.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: async (user, changes) => {
      queryClient.setQueryData(authKeys.session(), user);
      if (changes.timezone) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
          queryClient.invalidateQueries({ queryKey: reminderKeys.all }),
        ]);
      }
    },
  });
}

/** Changes the password; the sessions list then refreshes (other devices were signed out). */
export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.sessions() }),
  });
}
