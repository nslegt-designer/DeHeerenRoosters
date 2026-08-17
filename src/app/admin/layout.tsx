import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AdminNav } from "@/components/layout/AdminNav";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { AccentPainter } from "@/components/ui/AccentPainter";
import { getPendingCounts } from "@/lib/pending-counts";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.isAdmin) redirect("/rooster");

  const db = supabaseAdmin();
  const [pending, meRes] = await Promise.all([
    getPendingCounts(),
    session.user.employeeId
      ? db
          .from("rooster_employees")
          .select("color")
          .eq("id", session.user.employeeId)
          .maybeSingle<{ color: string | null }>()
      : Promise.resolve({ data: null }),
  ]);
  const pendingCount = pending.total;

  return (
    <div className="min-h-dvh">
      <AccentPainter color={meRes.data?.color} />
      <AdminNav userName={session.user.name} pendingCount={pendingCount} />
      <div className="md:pl-60 pb-20 md:pb-0">{children}</div>
    </div>
  );
}
