import { describe, expect, it } from "vitest";
import {
  countOpenItems,
  filterAndSortItems,
  isItemOverdue,
  reorderPositions,
  todayLocalIso,
  type TodoItem,
} from "@/lib/todo-helpers";

function item(partial: Partial<TodoItem> & { id: string }): TodoItem {
  return {
    list_id: "l1",
    title: `Task ${partial.id}`,
    is_done: false,
    due_date: null,
    position: 0,
    created_at: "2026-12-01T00:00:00Z",
    ...partial,
  };
}

const sample: TodoItem[] = [
  item({ id: "1", due_date: "2026-12-01", position: 1 }),
  item({ id: "2", is_done: true, due_date: "2026-12-01", position: 0 }),
  item({ id: "3", due_date: "2026-12-20", position: 0 }),
];

describe("countOpenItems", () => {
  it("counts only open items", () => {
    expect(countOpenItems(sample)).toBe(2);
  });
  it("returns 0 for an empty list", () => {
    expect(countOpenItems([])).toBe(0);
  });
});

describe("isItemOverdue", () => {
  it("flags open items past their due date", () => {
    expect(isItemOverdue(sample[0], "2026-12-10")).toBe(true);
  });
  it("never flags done items", () => {
    expect(isItemOverdue(sample[1], "2026-12-10")).toBe(false);
  });
  it("does not flag future or missing due dates", () => {
    expect(isItemOverdue(sample[2], "2026-12-10")).toBe(false);
    expect(isItemOverdue(item({ id: "x" }), "2026-12-10")).toBe(false);
  });
  it("does not flag an item due today", () => {
    expect(isItemOverdue(item({ id: "y", due_date: "2026-12-10" }), "2026-12-10")).toBe(false);
  });
});

describe("filterAndSortItems", () => {
  it("filters by open and done", () => {
    expect(filterAndSortItems(sample, "open").map((i) => i.id)).toEqual(["3", "1"]);
    expect(filterAndSortItems(sample, "done").map((i) => i.id)).toEqual(["2"]);
  });
  it("puts done items last in the All view", () => {
    expect(filterAndSortItems(sample, "all").map((i) => i.id)).toEqual(["3", "1", "2"]);
  });
});

describe("reorderPositions", () => {
  const abc = [
    item({ id: "a", position: 0 }),
    item({ id: "b", position: 1 }),
    item({ id: "c", position: 2 }),
  ];
  it("moves an item down and renumbers", () => {
    const result = reorderPositions(abc, "a", "c");
    expect(Object.fromEntries(result.map((r) => [r.id, r.position]))).toEqual({
      b: 0,
      c: 1,
      a: 2,
    });
  });
  it("returns nothing when dropped on itself or an unknown id", () => {
    expect(reorderPositions(abc, "a", "a")).toEqual([]);
    expect(reorderPositions(abc, "a", "zzz")).toEqual([]);
  });
  it("keeps hidden items' slots when a filtered view is reordered", () => {
    const view = [item({ id: "a", position: 0 }), item({ id: "c", position: 5 })];
    const result = reorderPositions(view, "a", "c");
    expect(Object.fromEntries(result.map((r) => [r.id, r.position]))).toEqual({ c: 0, a: 5 });
  });
  it("falls back to index slots when positions collide", () => {
    const tied = [item({ id: "a" }), item({ id: "b" })];
    const result = reorderPositions(tied, "a", "b");
    // b already sits at slot 0, so only a needs to move to slot 1
    expect(Object.fromEntries(result.map((r) => [r.id, r.position]))).toEqual({ a: 1 });
  });
});

describe("todayLocalIso", () => {
  it("formats as YYYY-MM-DD", () => {
    expect(todayLocalIso(new Date(2026, 11, 9))).toBe("2026-12-09");
  });
});
