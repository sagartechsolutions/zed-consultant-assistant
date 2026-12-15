"use client";
import { flush, useSyncState } from "@/lib/offline";
import { Icon } from "./Icon";

/** Shows whether everything is saved, waiting for the network, or syncing. */
export function SyncStatus({ compact }: { compact?: boolean }) {
  const s = useSyncState();
  const state = !s.online ? "offline" : s.syncing ? "syncing" : s.pending ? "waiting" : "ok";
  const text = {
    offline: s.pending ? `Offline · ${s.pending} change${s.pending === 1 ? "" : "s"} saved on this device` : "Offline · changes are kept on this device",
    syncing: "Syncing your changes…",
    waiting: `${s.pending} change${s.pending === 1 ? "" : "s"} waiting to sync`,
    ok: "All changes saved",
  }[state];
  const tone = state === "ok" ? "text-emerald-700 bg-emerald-50" : state === "offline" ? "text-amber-800 bg-amber-50" : "text-brand-700 bg-brand-50";
  if (compact && state === "ok") return null;
  return (
    <button type="button" onClick={() => void flush()} title={s.lastError ?? text}
      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold ${tone} ${compact ? "w-auto" : ""}`}>
      <Icon name={state === "offline" ? "cloudOff" : state === "syncing" ? "refresh" : "cloud"} className={`h-4 w-4 ${state === "syncing" ? "animate-spin" : ""}`} />
      <span className={compact ? "hidden sm:inline" : ""}>{text}</span>
    </button>
  );
}
