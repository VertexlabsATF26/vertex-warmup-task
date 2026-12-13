"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, Check, GripVertical, Pencil, Trash2, X } from "lucide-react";
import { type TodoItem, isItemOverdue } from "@/lib/todo-helpers";

interface Props {
  item: TodoItem;
  onToggle: (item: TodoItem) => void;
  onEdit: (id: string, title: string, dueDate: string | null) => void;
  onDelete: (id: string) => void;
}

export default function SortableItemRow({ item, onToggle, onEdit, onDelete }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [draftDue, setDraftDue] = useState(item.due_date ?? "");

  const overdue = isItemOverdue(item);

  const style = { transform: CSS.Transform.toString(transform), transition };

  function startEdit() {
    setDraftTitle(item.title);
    setDraftDue(item.due_date ?? "");
    setEditing(true);
  }

  function saveEdit() {
    const clean = draftTitle.trim();
    if (!clean) return;
    onEdit(item.id, clean, draftDue || null);
    setEditing(false);
  }

  const tone = item.is_done
    ? "border-slate-200/70 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50"
    : overdue
    ? "border-red-300 bg-red-50/50 dark:border-red-800/70 dark:bg-red-950/20"
    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${tone} ${
        isDragging ? "relative z-10 shadow-lg ring-2 ring-teal-600" : ""
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder "${item.title}". Press space, then use arrow keys.`}
          className="cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        <input
          id={`check-${item.id}`}
          type="checkbox"
          checked={item.is_done}
          onChange={() => onToggle(item)}
          aria-label={`Mark "${item.title}" as ${item.is_done ? "not done" : "done"}`}
          className="h-4 w-4 shrink-0 rounded border-slate-300 accent-teal-700"
        />

        {editing ? (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Item text"
              value={draftTitle}
              maxLength={300}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEdit();
                if (e.key === "Escape") setEditing(false);
              }}
              className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              autoFocus
            />
            <input
              type="date"
              aria-label="Due date"
              value={draftDue}
              onChange={(e) => setDraftDue(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={saveEdit}
              aria-label="Save changes"
              className="rounded-lg bg-teal-700 p-1.5 text-white hover:bg-teal-800"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Cancel editing"
              className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`check-${item.id}`}
              className={`block cursor-pointer break-words text-sm font-medium ${
                item.is_done
                  ? "text-slate-400 line-through dark:text-slate-500"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {item.title}
            </label>
            {item.due_date && (
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                  overdue
                    ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {overdue ? `Overdue: ${item.due_date}` : `Due ${item.due_date}`}
              </span>
            )}
          </div>
        )}
      </div>

      {!editing && (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={startEdit}
            aria-label={`Edit "${item.title}"`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label={`Delete "${item.title}"`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  );
}
