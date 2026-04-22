"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { LeaveRequest } from "@/types/database";

export function LeaveRequestsClient({ initial }: { initial: LeaveRequest[] }) {
  const [requests, setRequests] = useState(initial);
  const [adding, setAdding] = useState(false);

  async function handleCancel(id: string) {
    if (!confirm("Deze aanvraag intrekken?")) return;
    const res = await fetch(`/api/leave-requests/${id}`, { method: "DELETE" });
    if (res.ok) setRequests((list) => list.filter((r) => r.id !== id));
    else alert("Intrekken mislukt");
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Verlof</p>
          <h1 className="mt-2 text-2xl font-medium">Vrije dagen aanvragen</h1>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="btn-primary inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          Nieuw
        </button>
      </div>

      {requests.length === 0 ? (
        <p className="mt-8 text-sm text-[color:var(--clr-text-muted)]">
          Je hebt nog geen aanvragen gedaan.
        </p>
      ) : (
        <ul className="mt-6 space-y-2">
          {requests.map((r) => (
            <li
              key={r.id}
              className="card flex items-center justify-between gap-3 p-4"
            >
              <div>
                <p className="text-sm font-medium tabular-nums">
                  {formatRange(r.start_date, r.end_date)}
                </p>
                {r.notes ? (
                  <p className="text-xs text-[color:var(--clr-text-muted)]">
                    {r.notes}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={r.status} />
                {r.status === "pending" ? (
                  <button
                    onClick={() => handleCancel(r.id)}
                    className="rounded-full p-1.5 text-[color:var(--clr-text-muted)] hover:bg-[color:var(--clr-surface-2)]"
                    aria-label="Intrekken"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <AddLeaveModal
          onClose={() => setAdding(false)}
          onAdded={(r) => {
            setRequests((list) => [r, ...list]);
            setAdding(false);
          }}
        />
      ) : null}
    </main>
  );
}

function formatRange(start: string, end: string): string {
  const s = new Date(`${start}T00:00:00`);
  const e = new Date(`${end}T00:00:00`);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "long",
  };
  if (start === end) return s.toLocaleDateString("nl-NL", opts);
  return `${s.toLocaleDateString("nl-NL", opts)} – ${e.toLocaleDateString(
    "nl-NL",
    opts,
  )}`;
}

function StatusBadge({ status }: { status: LeaveRequest["status"] }) {
  const label = { pending: "Wacht", approved: "Goedgekeurd", rejected: "Afgewezen" }[status];
  const cls = {
    pending:
      "bg-[color:var(--clr-warning)]/20 text-[color:var(--clr-warning)]",
    approved:
      "bg-[color:var(--clr-success)]/20 text-[color:var(--clr-success)]",
    rejected:
      "bg-[color:var(--clr-danger)]/20 text-[color:var(--clr-danger)]",
  }[status];
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs ${cls}`}>{label}</span>
  );
}

function AddLeaveModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (r: LeaveRequest) => void;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rangeInvalid = Boolean(startDate && endDate && endDate < startDate);
  const disabled = submitting || !startDate || !endDate || rangeInvalid;

  async function submit() {
    setSubmitting(true);
    setError(null);
    const res = await fetch("/api/leave-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        start_date: startDate,
        end_date: endDate,
        notes,
      }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error ?? "Er ging iets mis");
      return;
    }
    const { request } = await res.json();
    onAdded(request);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card w-full max-w-md rounded-t-3xl p-6"
      >
        <h2 className="text-lg font-medium">Nieuwe aanvraag</h2>
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[color:var(--clr-text-muted)]">
                Van
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setStartDate(v);
                  if (!endDate || endDate < v) setEndDate(v);
                }}
                className="input-dark tabular-nums w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5 text-[color:var(--clr-text-muted)]">
                Tot en met
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-dark tabular-nums w-full"
                required
              />
            </div>
          </div>
          {rangeInvalid ? (
            <p className="text-xs text-[color:var(--clr-danger)]">
              Einddatum ligt vóór begindatum.
            </p>
          ) : null}
          <div>
            <label className="block text-xs font-medium mb-1.5 text-[color:var(--clr-text-muted)]">
              Notities (optioneel)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-dark min-h-[72px] resize-y"
              placeholder="bijv. bruiloft, doktersafspraak"
              rows={3}
            />
          </div>
          {error ? (
            <p className="text-sm text-[color:var(--clr-danger)]">{error}</p>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">
              Annuleren
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={disabled}
              className="btn-primary disabled:opacity-60"
            >
              {submitting ? "Versturen…" : "Aanvraag versturen"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
