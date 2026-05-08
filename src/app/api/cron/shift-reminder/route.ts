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

function todayIsoAmsterdam(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Dagelijkse reminder: stuurt een push naar elke medewerker met een
// dienst vandaag (gepubliceerd rooster). Cron draait via vercel.json.
export async function GET(req: Request) {
  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = todayIsoAmsterdam();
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
        body: `Je shift start om ${formatTime(s.start_time)} — ${
          s.end_time ? `tot ${formatEndTime(s.end_time)}` : "tot sluit"
        }`,
        url: "/rooster",
      }).catch(() => {}),
    ),
  );

  return NextResponse.json({ sent: shifts.length, today });
}

function offsetIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
