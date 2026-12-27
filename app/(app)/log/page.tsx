"use client";

import Link from "next/link";
import { useEntries } from "@/components/diary";
import EntryForm from "@/components/entry-form";
import { dayKey, fmtDayHeading } from "@/lib/diary";

export default function LogPage() {
  const { activeSession, ready } = useEntries();
  const loading = !ready || activeSession === undefined;

  return (
    <div>
      <header className="mb-5">
        <p className="eyebrow">
          Field log · {fmtDayHeading(dayKey(new Date().toISOString()))}
        </p>
        <h1 className="text-[28px] font-extrabold tracking-tight">
          What&rsquo;s happening?
        </h1>
      </header>

      {loading ? (
        <p className="font-mono text-sm text-muted">LOADING…</p>
      ) : activeSession ? (
        <section className="rounded-2xl border-2 border-accent bg-card p-5">
          <p className="eyebrow !text-accent">Timer running</p>
          <p className="mt-1.5 text-[16px] font-semibold">
            {activeSession.taskKey
              ? "A prescribed task is timing."
              : "You have a log timer running."}
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">
            It&rsquo;s tracking in the bar at the bottom of the screen. Tap{" "}
            <span className="font-semibold text-ink">Stop</span> there to save
            this entry, then you can start the next one.
          </p>
          {activeSession.taskKey && (
            <Link
              href="/tasks"
              className="mt-3 inline-block font-semibold text-accent"
            >
              Go to Tasks →
            </Link>
          )}
        </section>
      ) : (
        <EntryForm allowTimer />
      )}
    </div>
  );
}
