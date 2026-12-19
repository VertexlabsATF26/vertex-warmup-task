"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Modal from "./Modal";

interface Props {
  listId: string;
  listName: string;
  onClose: () => void;
}

interface Collaborator {
  share_id: string;
  email: string;
}

export default function ShareListModal({ listId, listName, onClose }: Props) {
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState("");
  const [people, setPeople] = useState<Collaborator[]>([]);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Used to refresh the list after sharing
  const loadPeople = useCallback(async () => {
    const { data } = await supabase.rpc("list_collaborators", { p_list_id: listId });
    setPeople((data as Collaborator[] | null) ?? []);
  }, [supabase, listId]);

  // Initial load when the dialog opens
  useEffect(() => {
    let cancelled = false;
    supabase.rpc("list_collaborators", { p_list_id: listId }).then(({ data }) => {
      if (!cancelled) setPeople((data as Collaborator[] | null) ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, listId]);

  async function handleShare(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setStatus(null);
    const target = email.trim().toLowerCase();
    if (!target) {
      setStatus({ type: "err", msg: "Enter the email of the person you want to share with." });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.rpc("share_list_with_email", {
      p_list_id: listId,
      p_email: target,
    });
    setSubmitting(false);
    if (error) {
      setStatus({ type: "err", msg: error.message });
      return;
    }
    setStatus({ type: "ok", msg: `Shared with ${target}.` });
    setEmail("");
    void loadPeople();
  }

  async function handleRemove(shareId: string) {
    const { error } = await supabase.from("list_shares").delete().eq("id", shareId);
    if (error) {
      setStatus({ type: "err", msg: error.message });
      return;
    }
    setPeople((prev) => prev.filter((p) => p.share_id !== shareId));
  }

  return (
    <Modal titleId="share-modal-title" onClose={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <h2 id="share-modal-title" className="flex items-center gap-2 text-base font-bold">
          <Users className="h-4 w-4 text-teal-700" aria-hidden="true" />
          Share &ldquo;{listName}&rdquo;
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleShare} noValidate className="space-y-3">
        <label htmlFor="share-email" className="block text-sm text-slate-600 dark:text-slate-300">
          Email of their Vertex Tasks account
        </label>
        <input
          id="share-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@example.com"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base placeholder:text-slate-500 md:py-2 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
        />
        {status && (
          <p
            role="status"
            className={`text-xs ${
              status.type === "ok"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {status.msg}
          </p>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-10 rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {submitting ? "Sharing..." : "Share list"}
          </button>
        </div>
      </form>

      {people.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h3 className="mb-2 text-sm font-semibold">People with access</h3>
          <ul className="space-y-1">
            {people.map((p) => (
              <li
                key={p.share_id}
                className="flex items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <span className="truncate">{p.email}</span>
                <button
                  type="button"
                  onClick={() => handleRemove(p.share_id)}
                  aria-label={`Remove access for ${p.email}`}
                  className="ml-2 min-h-10 shrink-0 px-2 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}