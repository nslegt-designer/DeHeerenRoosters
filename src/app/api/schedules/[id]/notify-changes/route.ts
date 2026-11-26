import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendPushTo } from "@/lib/push";
import {
  describeChange,
  diffSnapshot,
  snapshotFromShifts,
  type ShiftChange,
} from "@/lib/schedule-changes";
import type { Schedule, Shift } from "@/types/database";

const MAX_LINES = 4;

// Suzan heeft een gepubliceerd rooster aangepast en klikt op "Medewerkers
// informeren": elke betrokken medewerker krijgt een push met alleen zijn eigen
// wijzigingen. Daarna wordt de huidige stand de nieuwe gemelde stand.
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (e) {
    return e instanceof Response
      ? e
      : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const db = supabaseAdmin();

  const [schedRes, shiftsRes] = await Promise.all([
    db.from("rooster_schedules").select("*").eq("id", id).maybeSingle<Schedule>(),
    db.from("rooster_shifts").select("*").eq("schedule_id", id).returns<Shift[]>(),
  ]);
  if (!schedRes.data) {
    return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  }
  if (schedRes.data.status !== "published") {
    return NextResponse.json(
      { error: "Rooster is nog niet gepubliceerd" },
      { status: 400 },
    );
  }
  if (shiftsRes.error) {
    return NextResponse.json({ error: shiftsRes.error.message }, { status: 500 });
  }

  const shifts = shiftsRes.data ?? [];
  const snapshot = schedRes.data.notified_snapshot;
  const newSnapshot = snapshotFromShifts(shifts);
  // Zonder eerdere stand valt er niets te vergelijken: alleen vastleggen.
  const changes = snapshot ? diffSnapshot(snapshot, shifts) : [];

  if (changes.length > 0) {
    const ins = await db.from("rooster_shift_changes").insert(
      changes.map((c) => ({
        schedule_id: id,
        employee_id: c.employee_id,
        date: c.date,
        was_working: c.before !== null,
        old_start: c.before?.start ?? null,
        old_end: c.before?.end ?? null,
        is_working: c.after !== null,
        new_start: c.after?.start ?? null,
        new_end: c.after?.end ?? null,
      })),
    );
    if (ins.error) {
      return NextResponse.json({ error: ins.error.message }, { status: 500 });
    }
  }

  const upd = await db
    .from("rooster_schedules")
    .update({ notified_snapshot: newSnapshot })
    .eq("id", id);
  if (upd.error) {
    return NextResponse.json({ error: upd.error.message }, { status: 500 });
  }

  const byEmployee = new Map<string, ShiftChange[]>();
  for (const c of changes) {
    if (!byEmployee.has(c.employee_id)) byEmployee.set(c.employee_id, []);
    byEmployee.get(c.employee_id)!.push(c);
  }

  await Promise.all(
    [...byEmployee].map(([employeeId, list]) => {
      const lines = list.slice(0, MAX_LINES).map(describeChange);
      if (list.length > MAX_LINES) {
        lines.push(`+ ${list.length - MAX_LINES} meer`);
      }
      return sendPushTo([employeeId], {
        title: "Je rooster is gewijzigd",
        body: lines.join("\n"),
        url: "/rooster",
      }).catch((err) => console.warn("[notify-changes] push failed:", err));
    }),
  );

  return NextResponse.json({
    snapshot: newSnapshot,
    notifiedEmployees: byEmployee.size,
    changes: changes.length,
  });
}
