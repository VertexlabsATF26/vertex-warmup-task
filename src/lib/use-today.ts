"use client";

import { useSyncExternalStore } from "react";
import { todayLocalIso } from "./todo-helpers";

function subscribe(onChange: () => void) {
  // React only re-renders if the returned date string actually changed.
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
}

/** Today's date (YYYY-MM-DD) in the user's time zone. `null` until the browser has mounted. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, () => todayLocalIso(), () => null);
}