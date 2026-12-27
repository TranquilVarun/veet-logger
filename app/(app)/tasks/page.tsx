"use client";

// Today's prescribed tasks. Each task accumulates time toward its target across
// however many sessions it takes (live timer OR a retro "log past session"):
// log 4 of 10 minutes and it shows "6:00 left", not "done". A live Start runs
// the shared timer (see ActiveTimerBar); a retro entry saves a past time block.
// Both carry task/task_window labels, so both count toward the slot.

import Link from "next/link";
import { useMemo, useState } from "react";
import { useEntries } from "@/components/diary";
import { useToast, IconCheck } from "@/components/app-shell";
import { MultiChipGroup, DateTimeField } from "@/components/fields";
import {
  PROTOCOL_TASKS,
  TOTAL_DAILY_SLOTS,
  WINDOWS,
  currentWindowKey,
  type ProtocolTask,
  type WindowKey,
} from "@/lib/tasks";
import {
  clock,
  dayKey,
  durationSeconds,
  fmtDayHeading,
  fmtDuration,
  fromLocalInput,
  toLocalInput,
} from "@/lib/diary";

const SUN_DEVICES = ["Phone", "Tablet", "Laptop", "Other"] as const;
const FUTURE_SLACK_MS = 10 * 60 * 1000;

type RowProps = {
  task: ProtocolTask;
  acc: number; // seconds logged for this slot today
  sessionActive: boolean;
  running: boolean;
  onStart: (screens?: string[]) => void;
  onLogPast: (startIso: string, endIso: string, screens?: string[]) => void;
};

function TaskRow({
  task,
  acc,
  sessionActive,
  running,
  onStart,
  onLogPast,
}: RowProps) {
  const [panel, setPanel] = useState<"none" | "start" | "retro">("none");
  const [devices, setDevices] = useState<string[]>(["Phone"]);
  const [retroStart, setRetroStart] = useState("");
  const [retroEnd, setRetroEnd] = useState("");
  const [retroErr, setRetroErr] = useState<string | null>(null);

  const target = task.minutes * 60;
  const remaining = Math.max(0, target - acc);
  const done = acc >= target;
  const partial = acc > 0 && !done;

  function pressMain() {
    if (sessionActive) return;
    if (task.pickScreen) {
      setDevices(["Phone"]);
      setPanel(panel === "start" ? "none" : "start");
    } else {
      onStart();
    }
  }

  function openRetro() {
    setRetroErr(null);
    setDevices(["Phone"]);
    setRetroStart(toLocalInput(new Date(Date.now() - target * 1000).toISOString()));
    setRetroEnd(toLocalInput(new Date().toISOString()));
    setPanel(panel === "retro" ? "none" : "retro");
  }

  function saveRetro() {
    setRetroErr(null);
    const startIso = fromLocalInput(retroStart);
    const endIso = fromLocalInput(retroEnd);
    const limit = Date.now() + FUTURE_SLACK_MS;
    if (new Date(startIso).getTime() > limit || new Date(endIso).getTime() > limit) {
      setRetroErr("That time is in the future — check AM/PM.");
      return;
    }
    if (endIso <= startIso) {
      setRetroErr("End must be after the start.");
      return;
    }
    onLogPast(startIso, endIso, task.pickScreen ? devices : undefined);
    setPanel("none");
  }

  const retroValid =
    retroStart && retroEnd && fromLocalInput(retroEnd) > fromLocalInput(retroStart);

  return (
    <div
      className={`mb-2 rounded-xl border-2 bg-card px-3.5 py-3 ${
        running ? "border-accent" : "border-line"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug">{task.title}</p>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            {task.minutes} min
            {done && (
              <span className="text-good"> · done · {Math.round(acc / 60)} min</span>
            )}
            {partial && <span className="text-warn"> · {clock(remaining)} left</span>}
          </p>
          {partial && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper">
              <div
                className="h-full rounded-full bg-warn"
                style={{ width: `${(acc / target) * 100}%` }}
              />
            </div>
          )}
        </div>

        {running ? (
          <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
            Running
          </span>
        ) : done ? (
          <span className="flex shrink-0 items-center gap-2">
            <IconCheck className="size-5 text-good" />
            <button
              type="button"
              disabled={sessionActive}
              onClick={pressMain}
              className="rounded-lg border-2 border-line bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted disabled:opacity-40"
            >
              + more
            </button>
          </span>
        ) : (
          <button
            type="button"
            disabled={sessionActive}
            onClick={pressMain}
            className="min-h-11 shrink-0 rounded-xl bg-ink px-5 font-bold text-paper active:scale-[0.97] disabled:opacity-40"
          >
            {partial ? "Resume" : "Start"}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={openRetro}
        className="mt-2 font-mono text-[11px] uppercase tracking-widest text-accent"
      >
        {panel === "retro" ? "Cancel" : "＋ Log a past session"}
      </button>

      {panel === "start" && !sessionActive && (
        <div className="animate-fade-up mt-2.5 border-t-2 border-line pt-3">
          <MultiChipGroup
            label="Which device(s)?"
            hint="select any"
            options={SUN_DEVICES}
            values={devices}
            onChange={setDevices}
          />
          <button
            type="button"
            disabled={!devices.length}
            onClick={() => {
              onStart(devices);
              setPanel("none");
            }}
            className="mt-3 min-h-11 w-full rounded-xl bg-accent font-bold text-white active:scale-[0.98] disabled:opacity-50"
          >
            Start timer
          </button>
        </div>
      )}

      {panel === "retro" && (
        <div className="animate-fade-up mt-2.5 flex flex-col gap-3 border-t-2 border-line pt-3">
          <p className="text-[13px] text-muted">
            Already did this earlier and forgot to log it? Enter when it happened
            — it counts toward this task.
          </p>
          <DateTimeField label="Start" value={retroStart} onChange={setRetroStart} />
          <DateTimeField label="End" value={retroEnd} onChange={setRetroEnd} />
          {task.pickScreen && (
            <MultiChipGroup
              label="Which device(s)?"
              hint="select any"
              options={SUN_DEVICES}
              values={devices}
              onChange={setDevices}
            />
          )}
          <div
            className={`font-mono text-[11px] uppercase tracking-widest ${
              retroValid ? "text-muted" : "text-danger"
            }`}
          >
            {retroValid
              ? `Duration · ${fmtDuration(fromLocalInput(retroStart), fromLocalInput(retroEnd))}`
              : "End must be after start"}
          </div>
          {retroErr && (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {retroErr}
            </p>
          )}
          <button
            type="button"
            disabled={!retroValid || (task.pickScreen && !devices.length)}
            onClick={saveRetro}
            className="min-h-11 w-full rounded-xl bg-accent font-bold text-white active:scale-[0.98] disabled:opacity-50"
          >
            Log this session
          </button>
        </div>
      )}
    </div>
  );
}

export default function TasksPage() {
  const { entries, ready, activeSession, startSession, saveEntry } = useEntries();
  const { show } = useToast();

  const today = dayKey(new Date().toISOString());
  const nowWindow = currentWindowKey();
  const sessionActive = !!activeSession;

  const accBySlot = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) {
      if (!e.labels.task || !e.ended_at || dayKey(e.occurred_at) !== today)
        continue;
      const k = `${e.labels.task}:${e.labels.task_window ?? "any"}`;
      m.set(k, (m.get(k) ?? 0) + durationSeconds(e.occurred_at, e.ended_at));
    }
    return m;
  }, [entries, today]);

  const accSec = (task: ProtocolTask, w?: WindowKey) =>
    accBySlot.get(`${task.key}:${w ?? "any"}`) ?? 0;

  const doneCount = useMemo(() => {
    let n = 0;
    for (const t of PROTOCOL_TASKS) {
      const target = t.minutes * 60;
      if (t.windows === "anytime") n += accSec(t) >= target ? 1 : 0;
      else for (const w of t.windows) n += accSec(t, w) >= target ? 1 : 0;
    }
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accBySlot]);

  function begin(task: ProtocolTask, w?: WindowKey, screens?: string[]) {
    if (sessionActive) {
      show("Finish the running timer first");
      return;
    }
    void startSession({ taskKey: task.key, window: w ?? null, screen: screens });
  }

  async function logPast(
    task: ProtocolTask,
    w: WindowKey | undefined,
    startIso: string,
    endIso: string,
    screens?: string[]
  ) {
    await saveEntry({
      occurred_at: startIso,
      ended_at: endIso,
      labels: {
        ...task.labels,
        ...(screens && screens.length ? { screen: screens } : {}),
        task: task.key,
        ...(w ? { task_window: w } : {}),
      },
      note: null,
    });
    show(`Logged · ${task.shortTitle} · ${fmtDuration(startIso, endIso)}`);
  }

  function rowFor(task: ProtocolTask, w?: WindowKey) {
    const running =
      activeSession?.taskKey === task.key &&
      (activeSession?.window ?? null) === (w ?? null);
    return (
      <TaskRow
        key={`${task.key}:${w ?? "any"}`}
        task={task}
        acc={accSec(task, w)}
        sessionActive={sessionActive}
        running={running}
        onStart={(screens) => begin(task, w, screens)}
        onLogPast={(s, e, screens) => logPast(task, w, s, e, screens)}
      />
    );
  }

  const windowTasks = (w: WindowKey) =>
    PROTOCOL_TASKS.filter((t) => t.windows !== "anytime" && t.windows.includes(w));
  const anytimeTasks = PROTOCOL_TASKS.filter((t) => t.windows === "anytime");

  return (
    <div>
      <header className="mb-4">
        <p className="eyebrow">Prescribed · {fmtDayHeading(today)}</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">
          Today&rsquo;s tasks
        </h1>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full border border-line bg-card">
            <div
              className="h-full rounded-full bg-good transition-[width]"
              style={{ width: `${(doneCount / TOTAL_DAILY_SLOTS) * 100}%` }}
            />
          </div>
          <span className="font-mono text-[12px] font-semibold">
            {doneCount}/{TOTAL_DAILY_SLOTS}
          </span>
        </div>
      </header>

      <Link
        href="/log"
        className="mb-5 flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-line bg-card px-4 py-3 active:scale-[0.99]"
      >
        <span className="text-[14px] leading-snug">
          <span className="font-semibold">Doing something not listed here?</span>{" "}
          Log your task.
        </span>
        <span className="text-[18px] font-bold text-accent">→</span>
      </Link>

      {!ready ? (
        <p className="font-mono text-sm text-muted">LOADING…</p>
      ) : (
        <>
          {WINDOWS.map((w) => (
            <section key={w.key}>
              <h2 className="eyebrow sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-4 py-2.5 backdrop-blur">
                {w.label} · {w.range}
                {nowWindow === w.key && (
                  <span className="rounded bg-accent px-1.5 py-px font-mono text-[9px] font-semibold tracking-widest text-white">
                    NOW
                  </span>
                )}
              </h2>
              {windowTasks(w.key).map((t) => rowFor(t, w.key))}
            </section>
          ))}
          <section>
            <h2 className="eyebrow sticky top-0 z-10 -mx-4 bg-paper/95 px-4 py-2.5 backdrop-blur">
              Anytime today · indoor 10-min tasks
            </h2>
            {anytimeTasks.map((t) => rowFor(t))}
          </section>
        </>
      )}
    </div>
  );
}
