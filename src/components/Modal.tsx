"use client";

import { useEffect, useRef } from "react";

interface Props {
  titleId: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

/** Accessible modal built on the native <dialog>: focus trap, Esc to close, inert background. */
export default function Modal({ titleId, onClose, children, maxWidth = "max-w-md" }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidth} rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100`}
    >
      <div className="p-6">{children}</div>
    </dialog>
  );
}
