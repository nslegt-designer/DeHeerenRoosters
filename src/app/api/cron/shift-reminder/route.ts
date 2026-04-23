import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendPushTo } from "@/lib/push";
import { formatEndTime, formatTime } from "@/lib/schedule-utils";
import type { Schedule, Shift } from "@/types/database";

export const dynamic = "force-dynamic";

// Vercel Cron stuurt een Authorization: Bearer $CRON_SECRET header.
// Buiten Vercel (bv. handmatig aanroepen) mag 'm open blijven als er
// geen CRON_SECRET is ingesteld.
function authorize(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

function todayIsoAmsterdam(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function GET(req: Request) {
  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const today = todayIsoAmsterdam();

  const schedRes = await db
    .from("rooster_schedules")
    .select("id")
    .eq("status", "published")
    .lte("week_start", today)
    .gte("week_start", offsetIso(today, -6))
    .returns<Pick<Schedule, "id">[]>();

  const scheduleIds = (schedRes.data ?? []).map((s) => s.id);
  if (scheduleIds.length === 0) {
    return NextResponse.json({ sent: 0, reason: "no-published-schedule" });
  }

  const shiftsRes = await db
    .from("rooster_shifts")
    .select("*")
    .in("schedule_id", scheduleIds)
    .eq("date", today)
    .eq("is_day_off", false)
    .returns<Shift[]>();

  const shifts = (shiftsRes.data ?? []).filter((s) => s.start_time);

  await Promise.all(
    shifts.map((s) =>
      sendPushTo([s.employee_id], {
        title: "Vandaag werk je",
        body: `${formatTime(s.start_time)} – ${formatEndTime(s.end_time)}`,
        url: "/rooster",
      }).catch(() => {}),
    ),
  );

  return NextResponse.json({ sent: shifts.length, date: today });
}

function offsetIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
