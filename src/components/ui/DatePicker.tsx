"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

const DAYS_NL = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
const MONTHS_NL = [
  "Januari",
  "Februari",
  "Maart",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Augustus",
  "September",
  "Oktober",
  "November",
  "December",
];

type Props = {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
  isDateEnabled?: (iso: string) => boolean;
  initialMonth?: { year: number; month: number };
  triggerClassName?: string;
  renderTrigger?: (props: {
    onClick: () => void;
    ref: React.RefObject<HTMLButtonElement | null>;
    display: string;
  }) => React.ReactNode;
};

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function parseYMD(s: string): Date | null {
  if (!s) return null;
  const d = new Date(`${s}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = "Kies een datum",
  className = "",
  isDateEnabled,
  initialMonth,
  renderTrigger,
}: Props) {
  const selected = parseYMD(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [viewYear, setViewYear] = useState(
    selected?.getFullYear() ?? initialMonth?.year ?? today.getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    selected?.getMonth() ?? initialMonth?.month ?? today.getMonth(),
  );
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Sync view naar selectie wanneer die extern wijzigt (bv. auto-bump).
  useEffect(() => {
    if (!selected) return;
    setViewYear(selected.getFullYear());
    setViewMonth(selected.getMonth());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const popup = document.getElementById("rooster-datepicker-popup");
      if (popup?.contains(e.target as Node)) return;
      if (triggerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (triggerRef.current) {
      setRect(triggerRef.current.getBoundingClientRect());
    }
    setOpen((o) => !o);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }
  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function buildCells() {
    const first = new Date(viewYear, viewMonth, 1);
    const startDow = (first.getDay() + 6) % 7; // Ma=0
    const inMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const inPrev = new Date(viewYear, viewMonth, 0).getDate();
    const cells: { date: Date; cur: boolean }[] = [];
    for (let i = startDow - 1; i >= 0; i--) {
      cells.push({
        date: new Date(viewYear, viewMonth - 1, inPrev - i),
        cur: false,
      });
    }
    for (let d = 1; d <= inMonth; d++) {
      cells.push({ date: new Date(viewYear, viewMonth, d), cur: true });
    }
    while (cells.length % 7 !== 0) {
      cells.push({
        date: new Date(
          viewYear,
          viewMonth + 1,
          cells.length - inMonth - startDow + 1,
        ),
        cur: false,
      });
    }
    return cells;
  }

  const display = selected
    ? selected.toLocaleDateString("nl-NL", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const popupStyle: React.CSSProperties = rect
    ? (() => {
        const height = 340;
        const width = Math.max(rect.width, 280);
        const left = Math.min(rect.left, window.innerWidth - width - 8);
        const below = window.innerHeight - rect.bottom;
        return below >= height
          ? { top: rect.bottom + 6, left }
          : { bottom: window.innerHeight - rect.top + 6, left };
      })()
    : {};

  const minDate = parseYMD(min ?? "");
  const maxDate = parseYMD(max ?? "");

  function isDisabled(d: Date): boolean {
    if (minDate && d < minDate) return true;
    if (maxDate && d > maxDate) return true;
    if (isDateEnabled && !isDateEnabled(toYMD(d))) return true;
    return false;
  }

  return (
    <>
      {renderTrigger ? (
        renderTrigger({ onClick: toggle, ref: triggerRef, display })
      ) : (
        <button
          type="button"
          ref={triggerRef}
          onClick={toggle}
          className={`input-dark tabular-nums flex items-center justify-between text-left cursor-pointer ${className}`}
        >
          <span
            className={
              display ? "" : "text-[color:var(--clr-text-muted)] font-normal"
            }
          >
            {display || placeholder}
          </span>
          <CalendarDays className="h-4 w-4 shrink-0 text-[color:var(--clr-text-muted)]" />
        </button>
      )}

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              id="rooster-datepicker-popup"
              className="rounded-2xl p-4"
              style={{
                position: "fixed",
                zIndex: 9999,
                width: Math.max(rect?.width ?? 280, 280),
                background: "var(--clr-surface)",
                border: "1px solid var(--clr-border)",
                boxShadow: "0 10px 32px rgba(0,0,0,0.18)",
                ...popupStyle,
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Vorige maand"
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-[color:var(--clr-text-muted)] hover:bg-[color:var(--clr-surface-2)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm font-medium">
                  {MONTHS_NL[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Volgende maand"
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-[color:var(--clr-text-muted)] hover:bg-[color:var(--clr-surface-2)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 mb-1">
                {DAYS_NL.map((d) => (
                  <div
                    key={d}
                    className="text-center py-1 text-[10px] font-medium uppercase tracking-wider text-[color:var(--clr-text-muted)]"
                  >
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {buildCells().map(({ date, cur }, i) => {
                  const ymd = toYMD(date);
                  const isSelected = value === ymd;
                  const isToday = toYMD(today) === ymd;
                  const disabled = isDisabled(date);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        onChange(ymd);
                        setOpen(false);
                      }}
                      className="relative flex items-center justify-center text-xs tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-30"
                      style={{
                        height: 34,
                        borderRadius: 9999,
                        fontWeight: isSelected ? 600 : undefined,
                        background: isSelected
                          ? "var(--clr-accent)"
                          : "transparent",
                        color: isSelected
                          ? "var(--clr-accent-fg)"
                          : !cur
                            ? "var(--clr-text-muted)"
                            : "var(--clr-text)",
                        border:
                          isToday && !isSelected
                            ? "1.5px solid var(--clr-accent)"
                            : "1.5px solid transparent",
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected && !disabled)
                          e.currentTarget.style.background =
                            "var(--clr-surface-2)";
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected)
                          e.currentTarget.style.background = "transparent";
                      }}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
