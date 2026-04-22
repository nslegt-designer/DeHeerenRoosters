import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { toISODate, weekStart } from "@/lib/schedule-utils";
import type { DefaultPattern, Schedule, Shift } from "@/types/database";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (e) {
    return e instanceof Response ? e : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { data, error } = await supabaseAdmin()
    .from("rooster_default_patterns")
    .select("*")
    .eq("employee_id", id)
    .order("day_of_week", { ascending: true })
    .returns<DefaultPattern[]>();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ patterns: data });
}

// Volledige vervanging: wis bestaande patronen voor medewerker, schrijf nieuwe set.
// Body: { patterns: [{ day_of_week, start_time, end_time }, ...] }
// end_time mag null zijn = "tot sluit".
//
// Na opslaan worden deze patronen automatisch toegepast op alle
// concept-roosters vanaf de huidige week: shifts van deze medewerker
// worden daar vervangen door de nieuwe patroon-tijden. Published
// roosters blijven intact zodat al gecommuniceerde diensten niet
// verschuiven.
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (e) {
    return e instanceof Response ? e : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const patterns: Array<{
    day_of_week: number;
    start_time: string;
    end_time: string | null;
  }> = Array.isArray(body?.patterns) ? body.patterns : [];

  for (const p of patterns) {
    if (
      typeof p.day_of_week !== "number" ||
      p.day_of_week < 0 ||
      p.day_of_week > 6 ||
      typeof p.start_time !== "string"
    ) {
      return NextResponse.json({ error: "Ongeldig patroon" }, { status: 400 });
    }
  }

  const admin = supabaseAdmin();

  const del = await admin
    .from("rooster_default_patterns")
    .delete()
    .eq("employee_id", id);
  if (del.error) {
    return NextResponse.json({ error: del.error.message }, { status: 500 });
  }

  let insertedPatterns: DefaultPattern[] = [];
  if (patterns.length > 0) {
    const rows = patterns.map((p) => ({
      employee_id: id,
      day_of_week: p.day_of_week,
      start_time: p.start_time,
      end_time: p.end_time,
      is_active: true,
    }));

    const ins = await admin
      .from("rooster_default_patterns")
      .insert(rows)
      .select("*")
      .returns<DefaultPattern[]>();

    if (ins.error) {
      return NextResponse.json({ error: ins.error.message }, { status: 500 });
    }
    insertedPatterns = ins.data ?? [];
  }

  const applied = await applyToDraftSchedules(id, patterns);

  return NextResponse.json({ patterns: insertedPatterns, applied });
}

type PatternInput = {
  day_of_week: number;
  start_time: string;
  end_time: string | null;
};

async function applyToDraftSchedules(
  employeeId: string,
  patterns: PatternInput[],
): Promise<{ weeks: number; shiftsRemoved: number; shiftsAdded: number }> {
  const admin = supabaseAdmin();
  const currentMonday = toISODate(weekStart(new Date()));

  const draftRes = await admin
    .from("rooster_schedules")
    .select("id, week_start")
    .eq("status", "draft")
    .gte("week_start", currentMonday)
    .returns<Pick<Schedule, "id" | "week_start">[]>();

  const drafts = draftRes.data ?? [];
  if (drafts.length === 0) {
    return { weeks: 0, shiftsRemoved: 0, shiftsAdded: 0 };
  }

  const draftIds = drafts.map((d) => d.id);

  const del = await admin
    .from("rooster_shifts")
    .delete()
    .in("schedule_id", draftIds)
    .eq("employee_id", employeeId)
    .select("id");

  const shiftsRemoved = del.data?.length ?? 0;

  if (patterns.length === 0) {
    return { weeks: drafts.length, shiftsRemoved, shiftsAdded: 0 };
  }

  const newShifts: Partial<Shift>[] = [];
  for (const d of drafts) {
    const mon = new Date(`${d.week_start}T00:00:00`);
    for (const p of patterns) {
      const date = new Date(mon);
      date.setDate(date.getDate() + p.day_of_week);
      newShifts.push({
        schedule_id: d.id,
        employee_id: employeeId,
        date: toISODate(date),
        start_time: p.start_time,
        end_time: p.end_time,
        is_day_off: false,
      });
    }
  }

  if (newShifts.length === 0) {
    return { weeks: drafts.length, shiftsRemoved, shiftsAdded: 0 };
  }

  const ins = await admin.from("rooster_shifts").insert(newShifts).select("id");
  const shiftsAdded = ins.data?.length ?? 0;

  return { weeks: drafts.length, shiftsRemoved, shiftsAdded };
}
