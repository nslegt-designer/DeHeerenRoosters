// Wijzigingen in een gepubliceerd rooster bepalen t.o.v. de laatst gemelde
// stand (`rooster_schedules.notified_snapshot`). Gedeeld door server en client.

import type { Shift } from "@/types/database";

export type SnapshotEntry = {
  employee_id: string;
  date: string;
  start_time: string | null; // "HH:MM"
  end_time: string | null; // "HH:MM" | null = tot sluit
};

export type ShiftSlot = { start: string | null; end: string | null };

export type ShiftChange = {
  employee_id: string;
  date: string;
  before: ShiftSlot | null; // null = werkte niet
  after: ShiftSlot | null; // null = werkt niet
};

const DAYS_SHORT = ["zo", "ma", "di", "wo", "do", "vr", "za"];

function hhmm(t: string | null): string | null {
  return t ? t.slice(0, 5) : null;
}

export function snapshotFromShifts(shifts: Shift[]): SnapshotEntry[] {
  return shifts
    .filter((s) => !s.is_day_off)
    .map((s) => ({
      employee_id: s.employee_id,
      date: s.date,
      start_time: hhmm(s.start_time),
      end_time: hhmm(s.end_time),
    }));
}

function key(employeeId: string, date: string) {
  return `${employeeId}|${date}`;
}

function toSlotMap(entries: SnapshotEntry[]): Map<string, SnapshotEntry> {
  const m = new Map<string, SnapshotEntry>();
  for (const e of entries) m.set(key(e.employee_id, e.date), e);
  return m;
}

/** Verschil tussen de gemelde stand en de huidige shifts, gesorteerd op datum. */
export function diffSnapshot(
  snapshot: SnapshotEntry[],
  shifts: Shift[],
): ShiftChange[] {
  const before = toSlotMap(snapshot);
  const after = toSlotMap(snapshotFromShifts(shifts));
  const keys = new Set([...before.keys(), ...after.keys()]);
  const changes: ShiftChange[] = [];
  for (const k of keys) {
    const b = before.get(k);
    const a = after.get(k);
    if (b && a && b.start_time === a.start_time && b.end_time === a.end_time) {
      continue;
    }
    const ref = (a ?? b)!;
    changes.push({
      employee_id: ref.employee_id,
      date: ref.date,
      before: b ? { start: b.start_time, end: b.end_time } : null,
      after: a ? { start: a.start_time, end: a.end_time } : null,
    });
  }
  return changes.sort(
    (x, y) =>
      x.date.localeCompare(y.date) || x.employee_id.localeCompare(y.employee_id),
  );
}

/** Neem voor de opgegeven medewerker+datum-paren de huidige stand over in de snapshot. */
export function acceptIntoSnapshot(
  snapshot: SnapshotEntry[],
  shifts: Shift[],
  pairs: { employee_id: string; date: string }[],
): SnapshotEntry[] {
  const touched = new Set(pairs.map((p) => key(p.employee_id, p.date)));
  const kept = snapshot.filter((e) => !touched.has(key(e.employee_id, e.date)));
  const fresh = snapshotFromShifts(shifts).filter((e) =>
    touched.has(key(e.employee_id, e.date)),
  );
  return [...kept, ...fresh];
}

export function formatSlot(slot: ShiftSlot | null): string {
  if (!slot) return "vrij";
  return `${slot.start ?? "?"}–${slot.end ?? "sluit"}`;
}

export function formatChangeDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const month = d
    .toLocaleDateString("nl-NL", { month: "short" })
    .replace(".", "");
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${month}`;
}

/** Bijv. "za 5 dec: 18:00–sluit → 20:00–sluit" of "zo 6 dec: nieuwe dienst 16:00–23:00". */
export function describeChange(c: ShiftChange): string {
  const day = formatChangeDate(c.date);
  if (!c.before && c.after) return `${day}: nieuwe dienst ${formatSlot(c.after)}`;
  if (c.before && !c.after) return `${day}: dienst ${formatSlot(c.before)} vervalt`;
  return `${day}: ${formatSlot(c.before)} → ${formatSlot(c.after)}`;
}
