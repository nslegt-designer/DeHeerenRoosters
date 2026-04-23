import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmployeeNav } from "@/components/layout/EmployeeNav";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { PushPermission } from "@/components/pwa/PushPermission";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="min-h-dvh pb-24">
      <header className="mx-auto flex max-w-xl items-center justify-between gap-3 px-5 pt-8">
        <Image
          src="/logo.svg"
          alt="Café De Heeren"
          width={160}
          height={64}
          priority
        />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <PushPermission />
        </div>
      </header>
      {children}
      <InstallPrompt />
      <EmployeeNav userName={session.user.name} />
    </div>
  );
}
