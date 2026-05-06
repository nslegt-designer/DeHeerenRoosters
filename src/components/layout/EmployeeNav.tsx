"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { CalendarDays, Plane, Repeat2, LogOut } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const items = [
  { href: "/rooster", label: "Rooster", icon: CalendarDays },
  { href: "/verlof", label: "Verlof", icon: Plane },
  { href: "/ruilen", label: "Ruilen", icon: Repeat2 },
];

export function EmployeeNav({ userName }: { userName?: string | null }) {
  const pathname = usePathname();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--clr-border)] bg-[color:var(--clr-bg)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              className={`flex flex-col items-center gap-1 px-2 py-2.5 text-[11px] ${
                active
                  ? "text-[color:var(--clr-accent)]"
                  : "text-[color:var(--clr-text-muted)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          aria-label={`Uitloggen${userName ? ` (${userName})` : ""}`}
          className="flex flex-col items-center gap-1 px-2 py-2.5 text-[11px] text-[color:var(--clr-text-muted)]"
        >
          <LogOut className="h-5 w-5" />
          <span>Uitloggen</span>
        </button>
      </div>

      {confirmOpen ? (
        <ConfirmDialog
          title="Uitloggen"
          message="Weet je zeker dat je wil uitloggen?"
          cancelLabel="Negeren"
          onCancel={() => setConfirmOpen(false)}
        >
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="btn-primary"
          >
            Uitloggen
          </button>
        </ConfirmDialog>
      ) : null}
    </nav>
  );
}
