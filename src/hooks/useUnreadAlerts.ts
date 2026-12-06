import { useEffect, useSyncExternalStore } from "react";
import { backend } from "../services";

let count = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

export async function refreshUnreadAlerts() {
  try {
    const list = await backend.alerts.list();
    count = list.filter((a) => !a.read_at).length;
    emit();
  } catch {
    /* badge is best-effort */
  }
}

/** Unread alert count shared by the nav badge and the dashboard; kept fresh by realtime. */
export function useUnreadAlerts(active: boolean): number {
  useEffect(() => {
    if (!active) return;
    void refreshUnreadAlerts();
    const off = backend.alerts.subscribe(() => void refreshUnreadAlerts());
    return off;
  }, [active]);
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => count);
}
