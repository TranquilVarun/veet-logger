"use client";

import { useEntries } from "@/components/diary";
import { useSessionInfo, useToast, IconExport, IconSync } from "@/components/app-shell";
import { dayKey, fmtDayHeading, downloadCsv, entriesToCsv } from "@/lib/diary";

export default function ExportPage() {
  const { entries, pendingCount, profile, syncNow, syncing, online, lastError, activeSession, signOut } =
    useEntries();
  const { email } = useSessionInfo();
  const { show } = useToast();

  const today = dayKey(new Date().toISOString());
  const filename = `veet-log_${profile.participant_code || "participant"}_${today}.csv`;

  const days = new Set(entries.map((e) => dayKey(e.occurred_at)));
  const first = entries.length
    ? dayKey(entries[entries.length - 1].occurred_at)
    : null;
  const last = entries.length ? dayKey(entries[0].occurred_at) : null;

  function handleExport() {
    downloadCsv(filename, entriesToCsv(entries, profile));
    show("CSV saved to this device");
  }

  return (
    <div>
      <header className="mb-5">
        <p className="eyebrow">Your data, on your device</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">Export</h1>
      </header>

      <section className="rounded-xl border-2 border-line bg-card px-4 py-4">
        <div className="flex items-baseline gap-2 font-mono">
          <span className="text-[34px] font-semibold leading-none">
            {entries.length}
          </span>
          <span className="text-[12px] uppercase tracking-widest text-muted">
            entries · {days.size} day{days.size === 1 ? "" : "s"}
          </span>
        </div>
        {first && last && (
          <p className="mt-1.5 font-mono text-[11px] uppercase tracking-widest text-muted">
            {fmtDayHeading(first)}
            {first !== last && ` — ${fmtDayHeading(last)}`}
          </p>
        )}
        <p className="mt-3 break-all font-mono text-[12px] text-muted">
          {filename}
        </p>
      </section>

      {!profile.participant_code && (
        <p className="mt-3 text-sm text-warn">The participant code is missing. Connect and sync before sharing a CSV.</p>
      )}

      {(pendingCount > 0 || lastError) && (
        <section className="mt-3 rounded-xl border-2 border-warn/40 bg-card px-4 py-3.5">
          <p className="text-[14px] font-semibold text-warn">
            {pendingCount > 0 ? `${pendingCount} pending change${pendingCount === 1 ? "" : "s"}` : "Check for updates"}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Export includes saved entries. Sync before clearing local data.
          </p>
          <button
            type="button"
            disabled={!online || syncing}
            onClick={() => void syncNow()}
            className="mt-2.5 flex min-h-11 items-center gap-2 rounded-xl border-2 border-line bg-paper px-4 font-semibold disabled:opacity-50"
          >
            <IconSync className={`size-4.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing…" : online ? "Sync now" : "Offline"}
          </button>
        </section>
      )}

      <button
        type="button"
        disabled={entries.length === 0}
        onClick={handleExport}
        className="mt-4 flex min-h-13 w-full items-center justify-center gap-2.5 rounded-xl bg-accent text-base font-bold text-white shadow-lg shadow-accent/25 active:scale-[0.98] disabled:opacity-50"
      >
        <IconExport className="size-5" />
        Export CSV
      </button>

      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        The file is generated on this device from your local copy, so export
        works offline. Each row includes the start and end times in UTC for
        matching with sensor data, plus readable local times.
      </p>

      <section className="mt-8 border-t-2 border-line pt-5">
        <p className="eyebrow mb-1.5">Signed in as</p>
        <p className="break-all font-mono text-[13px]">{email.split("@")[0]}</p>
        {(!!pendingCount || !!activeSession) && (
          <p className="mt-2 text-sm text-warn">Your timer and unsynced changes will remain in this browser after sign out.</p>
        )}
        <button
          type="button"
          disabled={syncing}
          onClick={signOut}
          className="mt-3 min-h-12 w-full rounded-xl border-2 border-line bg-card font-semibold disabled:opacity-50"
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
