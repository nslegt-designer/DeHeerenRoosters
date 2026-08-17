import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Shift, SwapRequest } from "@/types/database";

function todayIsoAmsterdam(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export type PendingCounts = {
  leave: number;
  swap: number;
  total: number;
};

// Telling die de sidebar-badge en dashboard-kaart gebruiken.
// Ruilverzoeken waarvan de shift al voorbij is, tellen NIET mee — die
// zijn ook uit de lijst gefilterd in AanvragenClient.
export async function getPendingCounts(): Promise<PendingCounts> {
  const db = supabaseAdmin();
  const today = todayIsoAmsterdam();

  const [leaveRes, swapRes] = await Promise.all([
    db
      .from("rooster_leave_requests")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    db
      .from("rooster_swap_requests")
      .select("requester_shift_id")
      .eq("status", "pending_admin")
      .returns<Pick<SwapRequest, "requester_shift_id">[]>(),
  ]);

  const leave = leaveRes.count ?? 0;

  const shiftIds = (swapRes.data ?? []).map((r) => r.requester_shift_id);
  let swap = 0;
  if (shiftIds.length > 0) {
    const shiftsRes = await db
      .from("rooster_shifts")
      .select("date")
      .in("id", shiftIds)
      .gte("date", today)
      .returns<Pick<Shift, "date">[]>();
    swap = shiftsRes.data?.length ?? 0;
  }

  return { leave, swap, total: leave + swap };
}
