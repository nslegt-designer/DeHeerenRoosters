"use client";

import { useEffect } from "react";

type Props = {
  title: string;
  message: string;
  cancelLabel?: string;
  onCancel: () => void;
  children: React.ReactNode; // confirm action (bv. <button> of <form>)
};

export function ConfirmDialog({
  title,
  message,
  cancelLabel = "Annuleren",
  onCancel,
  children,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm p-4"
      style={{
        backgroundColor:
          "color-mix(in srgb, var(--clr-bg) 70%, transparent)",
      }}
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card w-full max-w-sm rounded-3xl p-6"
      >
        <h2 className="text-lg font-medium">{title}</h2>
        <p className="mt-2 text-sm text-[color:var(--clr-text-muted)]">
          {message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost">
            {cancelLabel}
          </button>
          {children}
        </div>
      </div>
    </div>
  );
}
