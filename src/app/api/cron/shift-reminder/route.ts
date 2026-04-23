import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendPushTo } from "@/lib/push";
import { formatEndTime, formatTime } from "@/lib/schedule-utils";
import type { Schedule, Shift } from "@/types/database";

export const dynamic = "force-dynamic";

function authorize(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

// Huidig uur + datum in Amsterdam. Vercel-servers draaien op UTC.
function nowInAmsterdam(): { date: string; hour: number } {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = parseInt(get("hour"), 10);
  return { date, hour };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

// Stuurt reminders voor shifts die 3 uur van nu beginnen. Door uurlijks
// te draaien en te matchen op het uur-bucket [target:00, target+1:00)
// krijgt elke shift precies één reminder 3-4u voor aanvang.
export async function GET(req: Request) {
  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { date: today, hour } = nowInAmsterdam();
  const targetHour = hour + 3;
  if (targetHour >= 24) {
    return NextResponse.json({ sent: 0, reason: "past-midnight", today, hour });
  }

  const db = supabaseAdmin();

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

  const lo = `${pad(targetHour)}:00:00`;
  const hi = `${pad(targetHour + 1)}:00:00`;

  const shiftsRes = await db
    .from("rooster_shifts")
    .select("*")
    .in("schedule_id", scheduleIds)
    .eq("date", today)
    .eq("is_day_off", false)
    .gte("start_time", lo)
    .lt("start_time", hi)
    .returns<Shift[]>();

  const shifts = shiftsRes.data ?? [];

  await Promise.all(
    shifts.map((s) =>
      sendPushTo([s.employee_id], {
        title: "Vandaag werk je",
        body: `Je shift start om ${formatTime(s.start_time)} — tot ${formatEndTime(s.end_time)}`,
        url: "/rooster",
      }).catch(() => {}),
    ),
  );

  return NextResponse.json({
    sent: shifts.length,
    today,
    window: `${lo}-${hi}`,
  });
}

function offsetIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
