import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authKeys, clearSessionData, login, logout, restoreSession } from './api.ts';

/**
 * The signed-in user: `data` is the user, or null when signed out. Fetched once per page
 * load (by restoring the session from the refresh cookie), then kept up to date by
 * login, logout and the session-ended listener in AppProviders.
 */
export function useSession() {
  return useQuery({
    queryKey: authKeys.session(),
    queryFn: restoreSession,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.session(), user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    // Signed out locally even if the request failed.
    onSettled: () => clearSessionData(queryClient),
  });
}
