"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, Check, GripVertical, Loader2, Pencil, Trash2, X } from "lucide-react";
import { type TodoItem, formatDueDate, isDueToday, isItemOverdue } from "@/lib/todo-helpers";

interface Props {
  item: TodoItem;
  /** Today's date in the user's time zone, or null before the browser has mounted. */
  today: string | null;
  pending: boolean;
  onToggle: (item: TodoItem) => void;
  onEdit: (id: string, title: string, dueDate: string | null) => Promise<boolean>;
  onDelete: (id: string) => void;
}

// 40px tap area on phones, compact on desktop
const iconBtn =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg md:h-8 md:w-8";

export default function SortableItemRow({ item, today, pending, onToggle, onEdit, onDelete }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [draftDue, setDraftDue] = useState(item.due_date ?? "");

  const overdue = today !== null && isItemOverdue(item, today);
  const dueToday = today !== null && isDueToday(item, today);

  const style = { transform: CSS.Transform.toString(transform), transition };

  function startEdit() {
    setDraftTitle(item.title);
    setDraftDue(item.due_date ?? "");
    setEditing(true);
  }

  async function saveEdit() {
    const clean = draftTitle.trim();
    if (!clean || saving) return;
    setSaving(true);
    const ok = await onEdit(item.id, clean, draftDue || null);
    setSaving(false);
    if (ok) setEditing(false); // stay open on failure so nothing typed is lost
  }

  const tone = item.is_done
    ? "border-slate-200/70 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50"
    : overdue
    ? "border-red-300 bg-red-50/50 dark:border-red-800/70 dark:bg-red-950/20"
    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";

  const badgeTone = overdue
    ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
    : dueToday
    ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";

  const dueText = item.due_date ? formatDueDate(item.due_date, today ?? undefined) : "";
  const dueLabel = overdue ? `Overdue · ${dueText}` : dueToday ? "Due today" : `Due ${dueText}`;

  return (
    <li
      ref={setNodeRef}
      style={style}
      aria-busy={pending}
      className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border p-2 md:gap-3 md:p-3 ${tone} ${
        pending ? "opacity-70" : ""
      } ${isDragging ? "relative z-10 shadow-lg ring-2 ring-teal-600" : ""}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1 md:gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder "${item.title}". Press space, then use arrow keys.`}
          className="inline-flex h-10 w-7 shrink-0 cursor-grab select-none touch-none items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing md:h-8 md:w-7 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="flex h-10 w-7 shrink-0 items-center justify-center md:w-8">
          <input
            id={`check-${item.id}`}
            type="checkbox"
            checked={item.is_done}
            disabled={pending}
            onChange={() => onToggle(item)}
            aria-label={`Mark "${item.title}" as ${item.is_done ? "not done" : "done"}`}
            className="h-5 w-5 rounded border-slate-300 accent-teal-700 disabled:cursor-wait"
          />
        </span>

        {editing ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Item text"
              value={draftTitle}
              maxLength={300}
              disabled={saving}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveEdit();
                if (e.key === "Escape") setEditing(false);
              }}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base md:py-1 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              autoFocus
            />
            <input
              type="date"
              aria-label="Due date"
              value={draftDue}
              disabled={saving}
              onChange={(e) => setDraftDue(e.target.value)}
              className="min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-base md:py-1 md:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void saveEdit()}
                disabled={saving}
                aria-label="Save changes"
                className={`${iconBtn} bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60`}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                aria-label="Cancel editing"
                className={`${iconBtn} border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`check-${item.id}`}
              className={`block cursor-pointer break-words text-sm font-medium ${
                item.is_done
                  ? "text-slate-500 line-through dark:text-slate-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {item.title}
            </label>
            {item.due_date && (
              <span
                className={`mt-1 inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${badgeTone}`}
              >
                <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                <time dateTime={item.due_date} className="truncate">
                  {dueLabel}
                </time>
              </span>
            )}
          </div>
        )}
      </div>

      {!editing && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={startEdit}
            disabled={pending}
            aria-label={`Edit "${item.title}"`}
            className={`${iconBtn} text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            disabled={pending}
            aria-label={`Delete "${item.title}"`}
            className={`${iconBtn} text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  );
}
