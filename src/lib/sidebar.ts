import { useSyncExternalStore } from "react";

const STORAGE_KEY = "felkings.menu";
const listeners = new Set<() => void>();

function stored() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "small";
  } catch {
    return false;
  }
}
let collapsed = stored();

export function setMenuCollapsed(next: boolean) {
  collapsed = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "small" : "wide");
  } catch {
    // Storage can be blocked. The choice still lasts until the page reloads.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the desktop menu shows only its icons. Remembered on this computer. */
export const useMenuCollapsed = () => useSyncExternalStore(subscribe, () => collapsed);
