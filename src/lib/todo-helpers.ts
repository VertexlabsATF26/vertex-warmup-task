export interface TodoItem {
  id: string;
  list_id: string;
  title: string;
  is_done: boolean;
  due_date: string | null;
  position: number;
  created_at: string;
}

export interface TodoList {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
}

export type FilterMode = "all" | "open" | "done";

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export function todayLocalIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function countOpenItems(items: Pick<TodoItem, "is_done">[]): number {
  return items.filter((item) => !item.is_done).length;
}

export function isItemOverdue(
  item: Pick<TodoItem, "is_done" | "due_date">,
  todayIso: string = todayLocalIso()
): boolean {
  if (item.is_done || !item.due_date) return false;
  return item.due_date < todayIso;
}

/** True for open items that are due today (not yet overdue). */
export function isDueToday(
  item: Pick<TodoItem, "is_done" | "due_date">,
  todayIso: string = todayLocalIso()
): boolean {
  if (item.is_done || !item.due_date) return false;
  return item.due_date === todayIso;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-09" -> "Dec 9" (adds the year when it isn't the current year). */
export function formatDueDate(iso: string, todayIso: string = todayLocalIso()): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  const label = `${MONTHS[m - 1]} ${d}`;
  return String(y) === todayIso.slice(0, 4) ? label : `${label}, ${y}`;
}

/** Filters by All / Open / Done, with open items first, then by position. */
export function filterAndSortItems(items: TodoItem[], filter: FilterMode): TodoItem[] {
  const filtered = items.filter((item) => {
    if (filter === "open") return !item.is_done;
    if (filter === "done") return item.is_done;
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (a.is_done !== b.is_done) return a.is_done ? 1 : -1;
    if (a.position !== b.position) return a.position - b.position;
    return a.created_at.localeCompare(b.created_at);
  });
}

/**
 * Works out new positions after dragging `activeId` onto `overId`.
 * Reuses the same set of position slots so hidden (filtered-out) items keep their order.
 * Returns only the items whose position changed.
 */
export function reorderPositions(
  visible: TodoItem[],
  activeId: string,
  overId: string
): { id: string; position: number }[] {
  const from = visible.findIndex((i) => i.id === activeId);
  const to = visible.findIndex((i) => i.id === overId);
  if (from === -1 || to === -1 || from === to) return [];

  const order = [...visible];
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);

  let slots = visible.map((i) => i.position).sort((a, b) => a - b);
  if (new Set(slots).size !== slots.length) slots = visible.map((_, idx) => idx);

  const before = new Map(visible.map((i) => [i.id, i.position]));
  return order
    .map((item, idx) => ({ id: item.id, position: slots[idx] }))
    .filter((u) => before.get(u.id) !== u.position);
}