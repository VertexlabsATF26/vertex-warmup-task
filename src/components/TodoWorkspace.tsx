"use client";

import { useState } from "react";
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
import { CheckSquare, FolderPlus, LogOut, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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

export default function TodoWorkspace({ user, initialLists, initialItems }: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [lists, setLists] = useState<TodoList[]>(initialLists);
  const [items, setItems] = useState<TodoItem[]>(initialItems);
  const [selectedListId, setSelectedListId] = useState<string | null>(initialLists[0]?.id ?? null);

  const [newListName, setNewListName] = useState("");
  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteList, setConfirmDeleteList] = useState<TodoList | null>(null);
  const [shareTargetList, setShareTargetList] = useState<TodoList | null>(null);

  const [newItemTitle, setNewItemTitle] = useState("");
  const [newItemDue, setNewItemDue] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeList = lists.find((l) => l.id === selectedListId) ?? null;
  const activeListItems = items.filter((i) => i.list_id === selectedListId);
  const visibleItems = filterAndSortItems(activeListItems, filter);
  const doneCount = activeListItems.filter((i) => i.is_done).length;

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // ------------------------------------------------------------- lists
  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const clean = newListName.trim();
    if (!clean) {
      setErrorMsg("Give your list a name first.");
      return;
    }

    const { data, error } = await supabase
      .from("lists")
      .insert({ name: clean, owner_id: user.id })
      .select()
      .single();

    if (error || !data) {
      setErrorMsg(error?.message ?? "Could not create the list. Try again.");
      return;
    }
    setLists((prev) => [...prev, data]);
    setSelectedListId(data.id);
    setNewListName("");
  }

  async function handleRenameList(listId: string) {
    const clean = renameDraft.trim();
    if (!clean) {
      setErrorMsg("A list needs a name.");
      return;
    }
    const { error } = await supabase.from("lists").update({ name: clean }).eq("id", listId);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setLists((prev) => prev.map((l) => (l.id === listId ? { ...l, name: clean } : l)));
    setRenamingListId(null);
  }

  async function handleDeleteList(list: TodoList) {
    const { error } = await supabase.from("lists").delete().eq("id", list.id);
    setConfirmDeleteList(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    const remaining = lists.filter((l) => l.id !== list.id);
    setLists(remaining);
    setItems((prev) => prev.filter((i) => i.list_id !== list.id));
    if (selectedListId === list.id) setSelectedListId(remaining[0]?.id ?? null);
  }

  // ------------------------------------------------------------- items
  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedListId) return;
    const clean = newItemTitle.trim();
    if (!clean) {
      setErrorMsg("Write what needs doing before adding a task.");
      return;
    }

    const nextPos =
      activeListItems.length > 0 ? Math.max(...activeListItems.map((i) => i.position)) + 1 : 0;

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

    if (error || !data) {
      setErrorMsg(error?.message ?? "Could not add the task. Try again.");
      return;
    }
    setItems((prev) => [...prev, data]);
    setNewItemTitle("");
    setNewItemDue("");
  }

  async function handleToggleItem(item: TodoItem) {
    const nextDone = !item.is_done;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_done: nextDone } : i)));
    const { error } = await supabase.from("items").update({ is_done: nextDone }).eq("id", item.id);
    if (error) {
      setErrorMsg(error.message);
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    }
  }

  async function handleEditItem(id: string, title: string, dueDate: string | null) {
    const { error } = await supabase.from("items").update({ title, due_date: dueDate }).eq("id", id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, title, due_date: dueDate } : i)));
  }

  async function handleDeleteItem(id: string) {
    const snapshot = items;
    setItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (error) {
      setErrorMsg(error.message);
      setItems(snapshot);
    }
  }

  async function handleClearCompleted() {
    const completedIds = activeListItems.filter((i) => i.is_done).map((i) => i.id);
    if (completedIds.length === 0) return;
    const snapshot = items;
    setItems((prev) => prev.filter((i) => !completedIds.includes(i.id)));
    const { error } = await supabase.from("items").delete().in("id", completedIds);
    if (error) {
      setErrorMsg(error.message);
      setItems(snapshot);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const updates = reorderPositions(visibleItems, String(active.id), String(over.id));
    if (updates.length === 0) return;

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
      setErrorMsg(`Could not save the new order: ${failed.error.message}`);
      setItems(snapshot);
    }
  }

  // ------------------------------------------------------------ render
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <CheckSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold">Vertex Tasks</span>
              <span className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
                Signed in as {user.email}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div role="alert" className="mx-auto mt-4 max-w-6xl px-4">
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="ml-3 text-xs underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 md:grid-cols-12">
        {/* Lists */}
        <aside aria-label="Your lists" className="space-y-4 md:col-span-4">
          <form onSubmit={handleCreateList} className="flex gap-2">
            <label htmlFor="new-list-input" className="sr-only">
              New list name
            </label>
            <input
              id="new-list-input"
              type="text"
              value={newListName}
              maxLength={100}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New list name"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add list</span>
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
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      isSelected
                        ? "border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    {renamingListId === list.id ? (
                      <form
                        className="flex flex-1 items-center gap-1.5"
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
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setRenamingListId(null);
                          }}
                          className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-teal-700 px-2 py-1 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingListId(null)}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedListId(list.id)}
                          aria-current={isSelected ? "true" : undefined}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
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

                        <div className="flex shrink-0 items-center gap-0.5">
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => setShareTargetList(list)}
                              aria-label={`Share "${list.name}"`}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-teal-700 dark:hover:bg-slate-800"
                            >
                              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingListId(list.id);
                              setRenameDraft(list.name);
                            }}
                            aria-label={`Rename "${list.name}"`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteList(list)}
                              aria-label={`Delete "${list.name}"`}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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

        {/* Items */}
        <main id="main" tabIndex={-1} className="md:col-span-8">
          {!activeList ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pick a list on the left, or create one, to start adding tasks.
              </p>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
                        className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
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
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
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
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Add a task"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                />
                <label htmlFor="new-item-due" className="sr-only">
                  Due date (optional)
                </label>
                <input
                  id="new-item-due"
                  type="date"
                  value={newItemDue}
                  onChange={(e) => setNewItemDue(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add task</span>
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
          onClose={() => setConfirmDeleteList(null)}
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
              autoFocus
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleDeleteList(confirmDeleteList)}
              className="rounded-lg bg-red-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Delete list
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
