"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";

type State = "idle" | "subscribing" | "subscribed" | "blocked" | "unsupported";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function PushPermission() {
  const [state, setState] = useState<State>("idle");
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("blocked");
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setState("subscribed");
      })
      .catch(() => {});
  }, []);

  async function subscribe() {
    if (!vapidKey) return;
    setState("subscribing");
    try {
      const reg = await navigator.serviceWorker.ready;
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "idle");
        return;
      }
      const key = urlBase64ToUint8Array(vapidKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key.buffer.slice(
          key.byteOffset,
          key.byteOffset + key.byteLength,
        ) as ArrayBuffer,
      });
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
      });
      setState("subscribed");
    } catch (err) {
      console.warn("[push] subscribe failed:", err);
      setState("idle");
    }
  }

  async function unsubscribe() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setState("idle");
  }

  if (state === "unsupported" || !vapidKey) return null;

  if (state === "blocked") {
    return (
      <button
        type="button"
        disabled
        aria-label="Meldingen geblokkeerd — zet aan via je browser-instellingen"
        data-tooltip="Geblokkeerd — via browser-instellingen"
        className="h-10 w-10 rounded-full inline-flex items-center justify-center text-[color:var(--clr-text-muted)] opacity-50 cursor-not-allowed"
      >
        <BellOff className="h-4 w-4" />
      </button>
    );
  }

  const isOn = state === "subscribed";
  return (
    <button
      type="button"
      onClick={isOn ? unsubscribe : subscribe}
      disabled={state === "subscribing"}
      aria-label={isOn ? "Meldingen uitzetten" : "Meldingen aanzetten"}
      aria-pressed={isOn}
      data-tooltip={isOn ? "Meldingen uitzetten" : "Meldingen aanzetten"}
      className={`h-10 w-10 rounded-full inline-flex items-center justify-center transition-colors disabled:opacity-60 ${
        isOn
          ? "bg-[color:var(--clr-accent)] text-[color:var(--clr-accent-fg)] hover:bg-[color:var(--clr-accent-hover)]"
          : "text-[color:var(--clr-text-muted)] hover:bg-[color:var(--clr-surface-2)] hover:text-[color:var(--clr-text)]"
      }`}
    >
      {isOn ? (
        <Bell className="h-4 w-4" />
      ) : (
        <BellOff className="h-4 w-4" />
      )}
    </button>
  );
}
