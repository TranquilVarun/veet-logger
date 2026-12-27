"use client";

import { useState } from "react";
import { useToast } from "@/components/app-shell";
import { useEntries } from "@/components/diary";
import {
  ChipGroup, DateTimeField, EnvDrilldown, ModeToggle, MultiChipGroup, type EntryMode,
} from "@/components/fields";
import { CHIP_DIMENSIONS, screenList } from "@/lib/tasks";
import {
  fmtDuration, fmtTime, fromLocalInput, toLocalInput, type Labels, type LocalEntry,
} from "@/lib/diary";

const FUTURE_SLACK_MS = 10 * 60 * 1000;
const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();

export default function EntryForm({
  initial,
  allowTimer = false,
  onDone,
}: {
  initial?: LocalEntry;
  /** Log tab: offer the live Timer mode (default) alongside Time block. */
  allowTimer?: boolean;
  onDone?: () => void;
}) {
  const { saveEntry, deleteEntry, startSession } = useEntries();
  const { show } = useToast();

  const showToggle = allowTimer && !initial;
  const [mode, setMode] = useState<EntryMode>(
    showToggle ? "timer" : "block"
  );

  const [startVal, setStartVal] = useState(() =>
    toLocalInput(initial?.occurred_at ?? hourAgo())
  );
  const [endVal, setEndVal] = useState(() =>
    toLocalInput(initial?.ended_at ?? new Date().toISOString())
  );
  const [labels, setLabels] = useState<Labels>(() => {
    const init = initial?.labels ?? {};
    return { ...init, screen: screenList(init.screen) };
  });
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [armedDelete, setArmedDelete] = useState(false);

  const setLabel = (key: "wear" | "activity", v: string | undefined) =>
    setLabels((prev) => ({ ...prev, [key]: v }));

  // Drop an empty screens array so labels stay tidy in storage/CSV.
  const outLabels = (): Labels => ({
    ...labels,
    screen: labels.screen && labels.screen.length ? labels.screen : undefined,
  });

  // Keep sub-minute precision on label-only edits, including short timed entries.
  const blockStartIso = initial?.occurred_at && startVal === toLocalInput(initial.occurred_at)
    ? initial.occurred_at : fromLocalInput(startVal);
  const blockEndIso = initial?.ended_at && endVal === toLocalInput(initial.ended_at)
    ? initial.ended_at : fromLocalInput(endVal);
  const blockValid = Date.parse(blockEndIso) > Date.parse(blockStartIso);

  async function handleStartTimer() {
    setBusy(true);
    try {
      const ok = await startSession({
        taskKey: null,
        window: null,
        labels: outLabels(),
        note: note.trim() || null,
      });
      if (!ok) show("A timer is already running");
      else show("Timer started");
      onDone?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBlock() {
    setError(null);
    const occurred = blockStartIso;
    const ended = blockEndIso;
    const limit = Date.now() + FUTURE_SLACK_MS;
    if (new Date(occurred).getTime() > limit) {
      setError("Start time is in the future — check AM/PM.");
      return;
    }
    if (new Date(ended).getTime() > limit) {
      setError("End time is in the future — check AM/PM.");
      return;
    }
    if (!blockValid) {
      setError("End must be after the start.");
      return;
    }
    setBusy(true);
    try {
      await saveEntry({
        id: initial?.id,
        occurred_at: occurred,
        ended_at: ended,
        labels: outLabels(),
        note: note.trim() || null,
      });
      show(
        `Logged ${fmtTime(occurred)}–${fmtTime(ended)} · ${fmtDuration(occurred, ended)}`
      );
      onDone?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!initial) return;
    if (!armedDelete) {
      setArmedDelete(true);
      setTimeout(() => setArmedDelete(false), 3000);
      return;
    }
    await deleteEntry(initial.id);
    show("Entry deleted");
    onDone?.();
  }

  const primaryDisabled = busy || (mode === "block" && !blockValid);

  return (
    <div className="flex flex-col gap-5">
      {showToggle && <ModeToggle mode={mode} onChange={setMode} />}

      {mode === "timer" ? (
        <section className="rounded-xl border-2 border-line bg-card px-4 py-3.5">
          <p className="text-[14px] leading-relaxed text-muted">
            Set what you&rsquo;re about to do, then start the timer. Stop it from
            the bar at the bottom when you&rsquo;re done, and it logs the whole
            stretch.
          </p>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border-2 border-line bg-card px-4 py-4">
          <DateTimeField label="Start" value={startVal} onChange={setStartVal} />
          <DateTimeField label="End" value={endVal} onChange={setEndVal} />
          <div
            className={`font-mono text-[11px] uppercase tracking-widest ${
              blockValid ? "text-muted" : "text-danger"
            }`}
          >
            {blockValid
              ? `Duration · ${fmtDuration(blockStartIso, blockEndIso)}`
              : "End must be after start"}
          </div>
        </section>
      )}

      <EnvDrilldown
        env={labels.environment}
        detail={labels.environment_detail}
        onChange={(env, detail) =>
          setLabels((prev) => ({
            ...prev,
            environment: env,
            environment_detail: detail,
          }))
        }
      />

      {CHIP_DIMENSIONS.map((dim) =>
        dim.multi ? (
          <MultiChipGroup
            key={dim.key}
            label={dim.label}
            hint="select any"
            options={dim.options}
            values={labels.screen ?? []}
            onChange={(vals) =>
              setLabels((prev) => ({ ...prev, screen: vals }))
            }
          />
        ) : (
          <ChipGroup
            key={dim.key}
            label={dim.label}
            options={dim.options}
            value={labels[dim.key as "wear" | "activity"]}
            onChange={(v) => setLabel(dim.key as "wear" | "activity", v)}
          />
        )
      )}

      <section>
        <h2 className="eyebrow mb-2">Note (optional)</h2>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="Anything unusual…"
          className="w-full rounded-xl border-2 border-line bg-card px-3 py-2.5 text-[16px] text-ink placeholder:text-muted/60"
        />
      </section>

      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}

      {initial && (
        <button
          type="button"
          onClick={handleDelete}
          className={`min-h-12 rounded-xl border-2 font-semibold transition-colors ${
            armedDelete
              ? "border-danger bg-danger text-white"
              : "border-danger/40 bg-card text-danger"
          }`}
        >
          {armedDelete ? "Tap again to confirm delete" : "Delete entry"}
        </button>
      )}

      {/* Sticky action bar above the bottom nav */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30">
        <div className="mx-auto max-w-md bg-gradient-to-t from-paper via-paper/95 to-transparent px-4 pb-3 pt-8">
          <button
            type="button"
            disabled={primaryDisabled}
            onClick={mode === "timer" ? handleStartTimer : handleSaveBlock}
            className="min-h-13 w-full rounded-xl bg-accent text-base font-bold text-white shadow-lg shadow-accent/25 transition-transform active:scale-[0.98] active:bg-accent-deep disabled:opacity-50"
          >
            {busy
              ? "Working…"
              : mode === "timer"
                ? "Start timer"
                : initial
                  ? "Save changes"
                  : "Log time block"}
          </button>
        </div>
      </div>
    </div>
  );
}
