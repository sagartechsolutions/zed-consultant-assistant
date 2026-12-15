"use client";
import { useSyncExternalStore } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Offline saving. Small edits (observations, questionnaire answers, employees, KPI numbers, profile notes)
 * are written straight to the database when online. When the network is down they wait in this
 * device's outbox and are sent, in order, as soon as the connection returns.
 */
export interface OutboxOp {
  id: string;
  /** Same key = same record; a newer edit replaces the waiting one. */
  key: string;
  table: string;
  kind: "upsert" | "insert" | "update" | "delete";
  values?: Record<string, unknown> | Record<string, unknown>[];
  match?: Record<string, string | number>;
  onConflict?: string;
  at: number;
}

const STORE = "sts-outbox-v1";
type Snapshot = { pending: number; syncing: boolean; online: boolean; lastError: string | null };
let snapshot: Snapshot = { pending: 0, syncing: false, online: true, lastError: null };
const listeners = new Set<() => void>();
let started = false;

function read(): OutboxOp[] {
  try { return JSON.parse(localStorage.getItem(STORE) ?? "[]"); } catch { return []; }
}
function write(ops: OutboxOp[]) {
  localStorage.setItem(STORE, JSON.stringify(ops));
  emit({ pending: ops.length });
}
function emit(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}
const isNetworkError = (msg: string) => /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout/i.test(msg);

async function run(op: OutboxOp): Promise<{ error?: string }> {
  const t = supabaseBrowser().from(op.table);
  let res: { error: { message: string } | null };
  if (op.kind === "upsert") res = await t.upsert(op.values as never, op.onConflict ? { onConflict: op.onConflict } : undefined);
  else if (op.kind === "insert") res = await t.insert(op.values as never);
  else if (op.kind === "update") res = await t.update(op.values as never).match(op.match ?? {});
  else res = await t.delete().match(op.match ?? {});
  return res.error ? { error: res.error.message } : {};
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  snapshot = { ...snapshot, online: navigator.onLine, pending: read().length };
  window.addEventListener("online", () => { emit({ online: true }); void flush(); });
  window.addEventListener("offline", () => emit({ online: false }));
  setInterval(() => { if (read().length) void flush(); }, 30_000);
  void flush();
}

/** Sends everything waiting in the outbox. Stops at the first network failure and tries later. */
export async function flush() {
  if (snapshot.syncing || !navigator.onLine) return;
  let ops = read();
  if (!ops.length) return;
  emit({ syncing: true, lastError: null });
  while (ops.length) {
    const op = ops[0];
    const r = await run(op).catch((e: Error) => ({ error: e.message }));
    if (r.error && isNetworkError(r.error)) break;
    if (r.error) emit({ lastError: r.error });
    ops = read().filter((x) => x.id !== op.id);
    write(ops);
  }
  emit({ syncing: false });
}

/**
 * Save now if possible, otherwise keep it in the outbox.
 * Returns "saved", "queued" (will sync later) or an error message from the database.
 */
export async function saveOrQueue(op: Omit<OutboxOp, "id" | "at">): Promise<"saved" | "queued" | { error: string }> {
  start();
  const full: OutboxOp = { ...op, id: crypto.randomUUID(), at: Date.now() };
  const queue = () => {
    const rest = read().filter((x) => !(x.key === op.key && x.kind === op.kind));
    write([...rest, full]);
    return "queued" as const;
  };
  if (!navigator.onLine || read().some((x) => x.key === op.key)) return queue();
  const r = await run(full).catch((e: Error) => ({ error: e.message }));
  if (r.error) return isNetworkError(r.error) ? queue() : { error: r.error };
  return "saved";
}

/** The newest unsent values for a record, so a page shows what was typed offline. */
export function pendingValues<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  const hit = read().filter((x) => x.key === key && x.kind !== "delete").at(-1);
  return hit?.values as T | undefined;
}

export function useSyncState(): Snapshot {
  return useSyncExternalStore(
    (l) => { start(); listeners.add(l); return () => listeners.delete(l); },
    () => snapshot,
    () => snapshot,
  );
}
