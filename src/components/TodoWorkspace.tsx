"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  ArrowLeft,
  CheckSquare,
  FolderPlus,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { useToday } from "@/lib/use-today";
import {
  type FilterMode,
  type TodoItem,
  type TodoList,
  countOpenItems,
  filterAndSortItems,
  reorderPositions,
} from "@/lib/todo-helpers";
import SortableItemRow from "./SortableItemRow";
import ShareListModal from "./ShareListModal";
import ThemeToggle from "./ThemeToggle";
import Modal from "./Modal";

interface Props {
  user: { id: string; email: string };
  initialLists: TodoList[];
  initialItems: TodoItem[];
}

const FILTERS: FilterMode[] = ["all", "open", "done"];

// 40px tap area on phones, compact on desktop
const iconBtn =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg md:h-8 md:w-8";

export default function TodoWorkspace({ user, initialLists, initialItems }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const today = useToday();

  const [lists, setLists] = useState<TodoList[]>(initialLists);
  const [items, setItems] = useState<TodoItem[]>(initialItems);
  const [selectedListId, setSelectedListId] = useState<string | null>(initialLists[0]?.id ?? null);

  // On phones only one pane shows at a time
  const [mobileView, setMobileView] = useState<"lists" | "tasks">("lists");
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const [newListName, setNewListName] = useState("");
  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteList, setConfirmDeleteList] = useState<TodoList | null>(null);
  const [shareTargetList, setShareTargetList] = useState<TodoList | null>(null);

  const [newItemTitle, setNewItemTitle] = useState("");
  const [newItemDue, setNewItemDue] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // In-flight flags (prevent double submits and show spinners)
  const [creatingList, setCreatingList] = useState(false);
  const [renamingBusy, setRenamingBusy] = useState(false);
  const [deletingList, setDeletingList] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeList = lists.find((l) => l.id === selectedListId) ?? null;
  const activeListItems = items.filter((i) => i.list_id === selectedListId);
  const visibleItems = filterAndSortItems(activeListItems, filter);
  const doneCount = activeListItems.filter((i) => i.is_done).length;

  // When switching panes on a phone, jump to the top and move focus to the tasks
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    if (mobileView === "tasks" && window.matchMedia("(max-width: 767px)").matches) {
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [mobileView]);

  function markPending(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function selectList(id: string) {
    setSelectedListId(id);
    setMobileView("tasks");
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // ------------------------------------------------------------- lists
  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (creatingList) return;
    setErrorMsg(null);
    const clean = newListName.trim();
    if (!clean) {
      setErrorMsg("Give your list a name first.");
      return;
    }

    setCreatingList(true);
    const { data, error } = await supabase
      .from("lists")
      .insert({ name: clean, owner_id: user.id })
      .select()
      .single();
    setCreatingList(false);

    if (error || !data) {
      setErrorMsg(friendlyError(error?.message, "Could not create the list. Try again."));
      return;
    }
    setLists((prev) => [...prev, data]);
    selectList(data.id);
    setNewListName("");
  }

  async function handleRenameList(listId: string) {
    if (renamingBusy) return;
    setErrorMsg(null);
    const clean = renameDraft.trim();
    if (!clean) {
      setErrorMsg("A list needs a name.");
      return;
    }
    setRenamingBusy(true);
    const { error } = await supabase.from("lists").update({ name: clean }).eq("id", listId);
    setRenamingBusy(false);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not rename the list. Try again."));
      return;
    }
    setLists((prev) => prev.map((l) => (l.id === listId ? { ...l, name: clean } : l)));
    setRenamingListId(null);
  }

  async function handleDeleteList(list: TodoList) {
    if (deletingList) return;
    setErrorMsg(null);
    setDeletingList(true);
    const { error } = await supabase.from("lists").delete().eq("id", list.id);
    setDeletingList(false);
    setConfirmDeleteList(null);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not delete the list. Try again."));
      return;
    }
    const remaining = lists.filter((l) => l.id !== list.id);
    setLists(remaining);
    setItems((prev) => prev.filter((i) => i.list_id !== list.id));
    if (selectedListId === list.id) {
      setSelectedListId(remaining[0]?.id ?? null);
      setMobileView("lists");
    }
  }

  // ------------------------------------------------------------- items
  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (addingItem) return;
    setErrorMsg(null);
    if (!selectedListId) return;
    const clean = newItemTitle.trim();
    if (!clean) {
      setErrorMsg("Write what needs doing before adding a task.");
      return;
    }

    const nextPos =
      activeListItems.length > 0 ? Math.max(...activeListItems.map((i) => i.position)) + 1 : 0;

    setAddingItem(true);
    const { data, error } = await supabase
      .from("items")
      .insert({
        list_id: selectedListId,
        title: clean,
        due_date: newItemDue || null,
        position: nextPos,
      })
      .select()
      .single();
    setAddingItem(false);

    if (error || !data) {
      setErrorMsg(friendlyError(error?.message, "Could not add the task. Try again."));
      return;
    }
    setItems((prev) => [...prev, data]);
    setNewItemTitle("");
    setNewItemDue("");
  }

  async function handleToggleItem(item: TodoItem) {
    if (pendingIds.has(item.id)) return;
    setErrorMsg(null);
    markPending(item.id, true);
    const nextDone = !item.is_done;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_done: nextDone } : i)));
    const { error } = await supabase.from("items").update({ is_done: nextDone }).eq("id", item.id);
    markPending(item.id, false);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not update the task. Try again."));
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    }
  }

  async function handleEditItem(id: string, title: string, dueDate: string | null) {
    setErrorMsg(null);
    markPending(id, true);
    const { error } = await supabase.from("items").update({ title, due_date: dueDate }).eq("id", id);
    markPending(id, false);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not save your changes. Try again."));
      return false;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, title, due_date: dueDate } : i)));
    return true;
  }

  async function handleDeleteItem(id: string) {
    if (pendingIds.has(id)) return;
    setErrorMsg(null);
    markPending(id, true);
    const snapshot = items;
    setItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase.from("items").delete().eq("id", id);
    markPending(id, false);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not delete the task. Try again."));
      setItems(snapshot);
    }
  }

  async function handleClearCompleted() {
    if (clearing) return;
    const completedIds = activeListItems.filter((i) => i.is_done).map((i) => i.id);
    if (completedIds.length === 0) return;
    setErrorMsg(null);
    setClearing(true);
    const snapshot = items;
    setItems((prev) => prev.filter((i) => !completedIds.includes(i.id)));
    const { error } = await supabase.from("items").delete().in("id", completedIds);
    setClearing(false);
    if (error) {
      setErrorMsg(friendlyError(error.message, "Could not clear completed tasks. Try again."));
      setItems(snapshot);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const updates = reorderPositions(visibleItems, String(active.id), String(over.id));
    if (updates.length === 0) return;

    setErrorMsg(null);
    const snapshot = items;
    const newPos = new Map(updates.map((u) => [u.id, u.position]));
    setItems((prev) =>
      prev.map((i) => (newPos.has(i.id) ? { ...i, position: newPos.get(i.id)! } : i))
    );

    const results = await Promise.all(
      updates.map((u) => supabase.from("items").update({ position: u.position }).eq("id", u.id))
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setErrorMsg(friendlyError(failed.error.message, "Could not save the new order. Try again."));
      setItems(snapshot);
    }
  }

  // ------------------------------------------------------------ render
  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
              <CheckSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-base font-bold">Vertex Tasks</span>
              <span className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                Signed in as {user.email}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div role="alert" className="mx-auto mt-4 max-w-6xl px-3 sm:px-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            <span className="min-w-0">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="min-h-10 shrink-0 whitespace-nowrap px-2 text-xs underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-3 py-6 sm:px-4 md:grid-cols-12">
        {/* Lists (hidden on phones while viewing tasks) */}
        <aside
          aria-label="Your lists"
          className={`min-w-0 space-y-4 md:col-span-4 ${mobileView === "tasks" ? "hidden md:block" : ""}`}
        >
          <form onSubmit={handleCreateList} className="flex min-w-0 items-stretch gap-2">
            <label htmlFor="new-list-input" className="sr-only">
              New list name
            </label>
            <input
              id="new-list-input"
              type="text"
              value={newListName}
              maxLength={100}
              disabled={creatingList}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New list name"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base placeholder:text-slate-500 focus:border-teal-600 focus:outline-none md:py-2 md:text-sm dark:border-slate-700 dark:bg-slate-900 dark:placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={creatingList}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 sm:px-3.5 md:py-2"
            >
              {creatingList ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{creatingList ? "Adding..." : "Add list"}</span>
            </button>
          </form>

          <nav aria-label="List navigation" className="space-y-2">
            {lists.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No lists yet. Name your first list above to get started.
              </p>
            ) : (
              lists.map((list) => {
                const openCount = countOpenItems(items.filter((i) => i.list_id === list.id));
                const isSelected = list.id === selectedListId;
                const isOwner = list.owner_id === user.id;

                return (
                  <div
                    key={list.id}
                    className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-2 pl-3 ${
                      isSelected
                        ? "border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    {renamingListId === list.id ? (
                      <form
                        className="flex min-w-0 flex-1 items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRenameList(list.id);
                        }}
                      >
                        <input
                          type="text"
                          aria-label="List name"
                          value={renameDraft}
                          maxLength={100}
                          disabled={renamingBusy}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setRenamingListId(null);
                          }}
                          className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-base md:py-1 md:text-sm dark:border-slate-700 dark:bg-slate-800"
                          autoFocus
                        />
                        <button
                          type="submit"
                          disabled={renamingBusy}
                          className="inline-flex h-10 shrink-0 items-center rounded-lg bg-teal-700 px-3 text-xs font-medium text-white disabled:opacity-60 md:h-8"
                        >
                          {renamingBusy ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingListId(null)}
                          disabled={renamingBusy}
                          className="inline-flex h-10 shrink-0 items-center rounded-lg border border-slate-300 px-3 text-xs md:h-8 dark:border-slate-700"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => selectList(list.id)}
                          aria-current={isSelected ? "true" : undefined}
                          className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 text-left"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{list.name}</span>
                            {!isOwner && (
                              <span className="block text-xs text-slate-500 dark:text-slate-400">
                                Shared with you
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {openCount} open
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center">
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => setShareTargetList(list)}
                              aria-label={`Share "${list.name}"`}
                              className={`${iconBtn} text-slate-500 hover:bg-slate-200/70 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800`}
                            >
                              <Share2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingListId(list.id);
                              setRenameDraft(list.name);
                            }}
                            aria-label={`Rename "${list.name}"`}
                            className={`${iconBtn} text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteList(list)}
                              aria-label={`Delete "${list.name}"`}
                              className={`${iconBtn} text-slate-500 hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </nav>
        </aside>

        {/* Items (hidden on phones while viewing the list of lists) */}
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className={`min-w-0 outline-none md:col-span-8 ${mobileView === "lists" ? "hidden md:block" : ""}`}
        >
          {!activeList ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pick a list, or create one, to start adding tasks.
              </p>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:p-5 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setMobileView("lists")}
                className="-mb-1 inline-flex h-10 items-center gap-1.5 rounded-lg text-sm font-medium text-teal-700 hover:underline md:hidden dark:text-teal-400"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                All lists
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-bold">{activeList.name}</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                    {countOpenItems(activeListItems)} open, {doneCount} done
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Filter tasks"
                    className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
                  >
                    {FILTERS.map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFilter(mode)}
                        aria-pressed={filter === mode}
                        className={`min-h-9 rounded-md px-3 py-1 text-xs font-medium capitalize md:min-h-0 md:px-2.5 ${
                          filter === mode
                            ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  {doneCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearCompleted}
                      disabled={clearing}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 md:min-h-0 md:py-1.5 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {clearing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                      Clear completed
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleAddItem} className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="new-item-input" className="sr-only">
                  New task
                </label>
                <input
                  id="new-item-input"
                  type="text"
                  value={newItemTitle}
                  maxLength={300}
                  disabled={addingItem}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Add a task"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base placeholder:text-slate-500 focus:border-teal-600 focus:outline-none md:py-2 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:placeholder:text-slate-400"
                />
                <label htmlFor="new-item-due" className="sr-only">
                  Due date (optional)
                </label>
                <input
                  id="new-item-due"
                  type="date"
                  value={newItemDue}
                  disabled={addingItem}
                  onChange={(e) => setNewItemDue(e.target.value)}
                  className="min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700 md:py-2 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="submit"
                  disabled={addingItem}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 md:py-2"
                >
                  {addingItem ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{addingItem ? "Adding..." : "Add task"}</span>
                </button>
              </form>

              {visibleItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  {activeListItems.length === 0
                    ? "This list is empty. Add your first task above."
                    : "No tasks match this filter."}
                </p>
              ) : (
                <DndContext
                  id="task-dnd"
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={visibleItems.map((i) => i.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ul aria-label={`Tasks in ${activeList.name}`} className="space-y-2">
                      {visibleItems.map((item) => (
                        <SortableItemRow
                          key={item.id}
                          item={item}
                          today={today}
                          pending={pendingIds.has(item.id)}
                          onToggle={handleToggleItem}
                          onEdit={handleEditItem}
                          onDelete={handleDeleteItem}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          )}
        </main>
      </div>

      {confirmDeleteList && (
        <Modal
          titleId="delete-dialog-title"
          onClose={() => (deletingList ? undefined : setConfirmDeleteList(null))}
          maxWidth="max-w-sm"
        >
          <h2 id="delete-dialog-title" className="text-base font-bold">
            Delete &ldquo;{confirmDeleteList.name}&rdquo;?
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            This permanently deletes the list and every task in it. You can&apos;t undo this.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteList(null)}
              disabled={deletingList}
              autoFocus
              className="min-h-10 rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleDeleteList(confirmDeleteList)}
              disabled={deletingList}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deletingList && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {deletingList ? "Deleting..." : "Delete list"}
            </button>
          </div>
        </Modal>
      )}

      {shareTargetList && (
        <ShareListModal
          listId={shareTargetList.id}
          listName={shareTargetList.name}
          onClose={() => setShareTargetList(null)}
        />
      )}
    </div>
  );
}
