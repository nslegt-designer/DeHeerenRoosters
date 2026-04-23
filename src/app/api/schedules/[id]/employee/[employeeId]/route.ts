import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Verwijder alle shifts van een medewerker in dit rooster.
// Handig om een ad-hoc toegevoegde oproepkracht weer weg te halen.
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; employeeId: string }> },
) {
  try {
    await requireAdmin();
  } catch (e) {
    return e instanceof Response
      ? e
      : NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, employeeId } = await params;
  const db = supabaseAdmin();

  const res = await db
    .from("rooster_shifts")
    .delete()
    .eq("schedule_id", id)
    .eq("employee_id", employeeId)
    .select("id");

  if (res.error) {
    return NextResponse.json({ error: res.error.message }, { status: 500 });
  }

  return NextResponse.json({ removed: res.data?.length ?? 0 });
}
