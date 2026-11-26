"use client";

import { useMemo, useState } from "react";
import { BellRing, Check, ChevronDown } from "lucide-react";
import type { Employee } from "@/types/database";
import {
  describeChange,
  type ShiftChange,
  type SnapshotEntry,
} from "@/lib/schedule-changes";
import { compareEmployees } from "@/lib/employee-order";

type Props = {
  scheduleId: string;
  changes: ShiftChange[];
  employeesById: Map<string, Employee>;
  onNotified: (snapshot: SnapshotEntry[]) => void;
};

// Verschijnt in de editor zodra een gepubliceerd rooster afwijkt van wat
// medewerkers voor het laatst gemeld kregen.
export function PendingChangesBanner({
  scheduleId,
  changes,
  employeesById,
  onNotified,
}: Props) {
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);
  const [sentTo, setSentTo] = useState<number | null>(null);

  const groups = useMemo(() => {
    const m = new Map<string, ShiftChange[]>();
    for (const c of changes) {
      if (!m.has(c.employee_id)) m.set(c.employee_id, []);
      m.get(c.employee_id)!.push(c);
    }
    return [...m]
      .map(([id, list]) => ({ employee: employeesById.get(id), id, list }))
      .sort((a, b) =>
        a.employee && b.employee ? compareEmployees(a.employee, b.employee) : 0,
      );
  }, [changes, employeesById]);

  async function notify() {
    setSending(true);
    const res = await fetch(`/api/schedules/${scheduleId}/notify-changes`, {
      method: "POST",
    });
    setSending(false);
    if (!res.ok) {
      alert("Versturen mislukt");
      return;
    }
    const j = await res.json();
    setOpen(false);
    setSentTo(j.notifiedEmployees ?? 0);
    onNotified(j.snapshot ?? []);
    setTimeout(() => setSentTo(null), 4000);
  }

  if (changes.length === 0) {
    if (sentTo === null) return null;
    return (
      <div
        role="status"
        className="card flex items-center gap-3 px-5 py-3 text-sm text-[color:var(--clr-success)]"
      >
        <Check className="h-4 w-4 flex-none" />
        Melding verstuurd naar {sentTo}{" "}
        {sentTo === 1 ? "medewerker" : "medewerkers"}
      </div>
    );
  }

  const people = groups.length;

  return (
    <div className="card px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 items-center gap-3 text-left"
        >
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[color:var(--clr-warning)]/15 text-[color:var(--clr-warning)]">
            <BellRing className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">
              {changes.length === 1
                ? "1 wijziging nog niet gemeld"
                : `${changes.length} wijzigingen nog niet gemeld`}
            </span>
            <span className="flex items-center gap-1 text-xs text-[color:var(--clr-text-muted)]">
              {people === 1 ? "1 medewerker" : `${people} medewerkers`} · bekijk
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={notify}
          disabled={sending}
          className="btn-primary inline-flex items-center gap-2 disabled:opacity-60"
        >
          <BellRing className="h-4 w-4" />
          {sending ? "Versturen…" : "Medewerkers informeren"}
        </button>
      </div>

      {open ? (
        <ul className="mt-4 space-y-3 border-t border-[color:var(--clr-border)] pt-4">
          {groups.map((g) => (
            <li key={g.id}>
              <p className="text-sm font-medium">
                {g.employee?.name ?? "Onbekend"}
              </p>
              <ul className="mt-1 space-y-0.5">
                {g.list.map((c) => (
                  <li
                    key={c.date}
                    className="text-sm text-[color:var(--clr-text-muted)] tabular-nums"
                  >
                    {describeChange(c)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
