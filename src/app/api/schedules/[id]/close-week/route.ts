import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { toISODate } from "@/lib/schedule-utils";
import type { Schedule, DayOverride } from "@/types/database";

// Sluit de hele week: wis alle shifts en zet alle 7 dagen op is_closed=true.
// Bestaande dag-overrides voor andere velden (custom_open_time, title, ...)
// worden overschreven met alleen is_closed=true.
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (e) {
    return e instanceof Response
      ? e
      : NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const db = supabaseAdmin();

  const schedRes = await db
    .from("rooster_schedules")
    .select("*")
    .eq("id", id)
    .maybeSingle<Schedule>();
  if (!schedRes.data) {
    return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  }

  const weekStart = new Date(`${schedRes.data.week_start}T00:00:00`);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    dates.push(toISODate(d));
  }

  const del = await db.from("rooster_shifts").delete().eq("schedule_id", id);
  if (del.error) {
    return NextResponse.json({ error: del.error.message }, { status: 500 });
  }

  // Verwijder oude overrides en schrijf 7 nieuwe met is_closed=true.
  await db.from("rooster_day_overrides").delete().eq("schedule_id", id);

  const rows = dates.map((date) => ({
    schedule_id: id,
    date,
    is_closed: true,
    custom_open_time: null,
    custom_close_time: null,
    title: null,
    color: null,
    note: null,
  }));

  const ins = await db
    .from("rooster_day_overrides")
    .insert(rows)
    .select("*")
    .returns<DayOverride[]>();

  if (ins.error) {
    return NextResponse.json({ error: ins.error.message }, { status: 500 });
  }

  return NextResponse.json({ overrides: ins.data ?? [] });
}
