"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EntriesProvider, useEntries } from "@/components/diary";
import { TASK_BY_KEY, screenDisplay, screenList } from "@/lib/tasks";
import {
  clock, dayKey, durationSeconds, fmtDuration,
  type ActiveSession, type Labels, type LocalEntry,
} from "@/lib/diary";

const SessionInfoContext = createContext<{ userId: string; email: string }>({
  userId: "",
  email: "",
});

export const useSessionInfo = () => useContext(SessionInfoContext);

function Diary({ children }: { children: React.ReactNode }) {
  const { ready, lastError } = useEntries();
  return (
    <main className="flex-1 px-4 pb-44 pt-5">
      {lastError && <p role="alert" className="mb-3 text-sm text-danger">{lastError}</p>}
      {ready ? children : !lastError && <p role="status">Loading diary…</p>}
    </main>
  );
}

export default function AppShell({
  userId,
  email,
  children,
}: {
  userId: string;
  email: string;
  children: React.ReactNode;
}) {
  return (
    <SessionInfoContext.Provider value={{ userId, email }}>
      <ToastProvider>
        <EntriesProvider key={userId} userId={userId}>
          <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
            <Diary>{children}</Diary>
          </div>
          <ActiveTimerBar />
          <BottomNav />
        </EntriesProvider>
      </ToastProvider>
    </SessionInfoContext.Provider>
  );
}

export function SwRegister() {
  useEffect(() => {
    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

const ToastContext = createContext<{ show: (msg: string) => void }>({
  show: () => {},
});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2400);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {msg && (
        <div
          role="status"
          className="animate-rise fixed bottom-28 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 font-mono text-sm text-paper shadow-xl"
        >
          {msg}
        </div>
      )}
    </ToastContext.Provider>
  );
}

type IconProps = { className?: string };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function IconTasks({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <path d="M4 6.2l1.4 1.4L8 5M4 12.2l1.4 1.4L8 11M4 18.2l1.4 1.4L8 17" />
      <path d="M11.5 6.7H20M11.5 12.7H20M11.5 18.7H20" />
    </svg>
  );
}

export function IconLog({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export function IconEntries({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

export function IconExport({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <path d="M12 3v12M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </svg>
  );
}

export function IconSettings({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" />
    </svg>
  );
}

export function IconCheck({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <path d="M5 13l5 5L20 7" />
    </svg>
  );
}

export function IconSync({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
      <path d="M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3" />
      <path d="M4 4v4h4M20 20v-4h-4" />
    </svg>
  );
}

const TABS = [
  { href: "/tasks", label: "Tasks", Icon: IconTasks },
  { href: "/log", label: "Log", Icon: IconLog },
  { href: "/entries", label: "Entries", Icon: IconEntries },
  { href: "/export", label: "Export", Icon: IconExport },
] as const;

function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-paper/95 backdrop-blur">
      <div className="pb-safe mx-auto max-w-md">
        <div className="grid grid-cols-4">
          {TABS.map(({ href, label, Icon }) => {
            const active =
              pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-accent" />
                )}
                <Icon className="size-6" />
                <span className="font-mono text-[10px] uppercase tracking-widest">
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

// Persistent "now running" bar above the bottom nav. One timer at a time,
// whether it's a free log or a prescribed task. Free sessions count up; task
// sessions count down the REMAINING time (target minus what's already been
// logged for that slot today minus the live elapsed), then count overtime.

function freeFormTitle(labels: Labels = {}): string {
  const screens = screenList(labels.screen).filter((s) => s !== "None");
  const parts = [
    labels.environment_detail || labels.environment,
    screens.length ? screens.join(" + ") : null,
    labels.activity,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Logging";
}

function priorLoggedSec(
  entries: LocalEntry[],
  taskKey: string,
  window: string | null,
  today: string
): number {
  let s = 0;
  for (const e of entries) {
    if (
      e.labels.task === taskKey &&
      (e.labels.task_window ?? null) === window &&
      e.ended_at &&
      dayKey(e.occurred_at) === today
    ) {
      s += durationSeconds(e.occurred_at, e.ended_at);
    }
  }
  return s;
}

function ActiveTimerBar() {
  const { activeSession } = useEntries();
  if (!activeSession) return null;
  return <RunningTimer key={activeSession.startedAt} activeSession={activeSession} />;
}

function RunningTimer({ activeSession }: { activeSession: ActiveSession }) {
  const { entries, stopSession, cancelSession } = useEntries();
  const { show } = useToast();
  const [armCancel, setArmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const task = activeSession.taskKey
    ? TASK_BY_KEY[activeSession.taskKey]
    : null;
  const elapsed = Math.floor(
    (now - new Date(activeSession.startedAt).getTime()) / 1000
  );

  let title: string;
  let bigText: string;
  let sub: string;
  let over = false;

  if (task) {
    const today = dayKey(activeSession.startedAt);
    const prior = priorLoggedSec(
      entries,
      task.key,
      activeSession.window,
      today
    );
    const target = task.minutes * 60;
    const remaining = target - prior - elapsed;
    over = remaining <= 0;
    title =
      task.shortTitle +
      (screenList(activeSession.screen).length
        ? ` · ${screenDisplay(activeSession.screen)}`
        : "");
    bigText = over ? `+${clock(-remaining)}` : clock(remaining);
    sub = over ? "target met — finish anytime" : `left of ${task.minutes} min`;
  } else {
    title = freeFormTitle(activeSession.labels);
    bigText = clock(elapsed);
    sub = "elapsed";
  }

  useEffect(() => {
    if (over) navigator.vibrate?.([180, 90, 180]);
  }, [over]);

  async function handleStop() {
    setBusy(true);
    try {
      const start = activeSession.startedAt;
      const entry = await stopSession();
      if (entry) {
        const dur = entry.ended_at
          ? fmtDuration(start, entry.ended_at)
          : "";
        show(`Logged · ${dur}`);
      }
      setArmCancel(false);
    } finally {
      setBusy(false);
    }
  }

  function handleCancel() {
    if (!armCancel) {
      setArmCancel(true);
      setTimeout(() => setArmCancel(false), 3000);
      return;
    }
    void cancelSession();
    setArmCancel(false);
    show("Timer discarded");
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40">
      <div className="mx-auto max-w-md px-3 pb-2">
        <div className="animate-fade-up pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-accent bg-card px-3.5 py-2.5 shadow-xl shadow-accent/15">
          <span
            className={`size-2.5 shrink-0 rounded-full ${
              over ? "bg-good" : "animate-rec bg-danger"
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold leading-tight">
              {title}
            </p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
              {sub}
            </p>
          </div>
          <span
            className={`font-mono text-[22px] font-semibold tabular-nums ${
              over ? "text-good" : "text-ink"
            }`}
          >
            {bigText}
          </span>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Discard timer"
            className={`flex size-9 shrink-0 items-center justify-center rounded-lg border-2 text-[15px] font-bold ${
              armCancel
                ? "border-danger bg-danger text-white"
                : "border-line bg-paper text-muted"
            }`}
          >
            {armCancel ? "?" : "✕"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleStop}
            className="h-9 shrink-0 rounded-lg bg-accent px-3.5 text-[14px] font-bold text-white active:scale-[0.97] disabled:opacity-60"
          >
            Stop
          </button>
        </div>
      </div>
    </div>
  );
}
