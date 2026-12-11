import { useCallback, useState } from 'react';

const STORAGE_KEY = 'crm.sidebar.collapsed';

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false; // storage blocked (private mode, disabled cookies): start expanded
  }
}

/** Whether the desktop sidebar is collapsed to icons. Remembered per browser. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readPreference);

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Not remembered, but the toggle still works for this visit.
      }
      return next;
    });
  }, []);

  return [collapsed, toggle] as const;
}
