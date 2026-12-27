"use client";

import Link from "next/link";
import { notFound, useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { useEntries } from "@/components/diary";
import EntryForm from "@/components/entry-form";
import { TASK_BY_KEY, screenDisplay } from "@/lib/tasks";
import { dayKey, fmtDayHeading, fmtDuration, fmtTime, type LocalEntry } from "@/lib/diary";

// Keep the list, new entry and editor at /entries, /entries/new and /entries/:id.
export default function EntriesPage() {
  const { path } = useParams<{ path?: string[] }>();
  if (!path?.length) return <EntriesList />;
  if (path.length > 1) notFound();
  if (path[0] === "new") return <NewEntryPage />;
  return <EditEntry key={path[0]} id={path[0]} />;
}

function entryTags(e: LocalEntry): string[] {
  const t: string[] = [];
  if (e.labels.task) {
    t.push(`★ ${TASK_BY_KEY[e.labels.task]?.shortTitle ?? "Task"}`);
  }
  if (e.labels.environment) {
    t.push(
      e.labels.environment_detail
        ? `${e.labels.environment} · ${e.labels.environment_detail}`
        : e.labels.environment
    );
  }
  const sd = screenDisplay(e.labels.screen);
  if (sd) t.push(sd);
  if (e.labels.wear) t.push(e.labels.wear);
  if (e.labels.activity) t.push(e.labels.activity);
  return t;
}

function Row({ e, index }: { e: LocalEntry; index: number }) {
  const tags = entryTags(e);
  return (
    <Link
      href={`/entries/${e.id}`}
      className="animate-fade-up mb-2 flex items-start gap-3 rounded-xl border-2 border-line bg-card px-3.5 py-3 active:scale-[0.99]"
      style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
    >
      <div className="w-[76px] shrink-0 font-mono">
        <div className="text-[15px] font-semibold leading-tight">
          {fmtTime(e.occurred_at)}
        </div>
        {e.ended_at ? (
          <>
            <div className="text-[12px] leading-tight text-muted">
              –{fmtTime(e.ended_at)}
            </div>
            <div className="mt-1 inline-block rounded border border-line bg-paper px-1 py-px text-[10px] text-muted">
              {fmtDuration(e.occurred_at, e.ended_at)}
            </div>
          </>
        ) : (
          <div className="mt-0.5 text-[10px] uppercase tracking-wider text-muted">
            moment
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <span
                key={t}
                className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-[12px] font-medium text-ink"
              >
                {t}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[13px] italic text-muted">no labels</span>
        )}
        {e.note && (
          <p className="mt-1 truncate text-[13px] text-muted">“{e.note}”</p>
        )}
      </div>
      <span
        title={e.synced ? "Synced" : "Waiting to sync"}
        className={`mt-1 size-2.5 shrink-0 rounded-full ${
          e.synced ? "bg-good" : "border-2 border-warn bg-transparent"
        }`}
      >
        <span className="sr-only">{e.synced ? "synced" : "pending sync"}</span>
      </span>
    </Link>
  );
}

function EntriesList() {
  const { entries, ready, pendingCount, activeSession } = useEntries();

  const groups = useMemo(() => {
    const map = new Map<string, LocalEntry[]>();
    for (const e of entries) {
      const k = dayKey(e.occurred_at);
      const arr = map.get(k);
      if (arr) arr.push(e);
      else map.set(k, [e]);
    }
    return [...map.entries()];
  }, [entries]);

  return (
    <div>
      <header className="mb-4">
        <p className="eyebrow">
          {entries.length} entr{entries.length === 1 ? "y" : "ies"}
          {pendingCount > 0 && ` · ${pendingCount} pending sync`}
        </p>
        <h1 className="text-[28px] font-extrabold tracking-tight">Entries</h1>
      </header>

      {!ready ? (
        <p className="font-mono text-sm text-muted">LOADING…</p>
      ) : entries.length === 0 ? (
        <div className="mt-16 text-center">
          <p className="font-mono text-sm uppercase tracking-widest text-muted">
            No entries yet
          </p>
          <p className="mx-auto mt-2 max-w-[240px] text-[15px] text-muted">
            Tap <span className="font-semibold text-ink">Log</span> to record
            what&rsquo;s happening, or add a past entry below.
          </p>
        </div>
      ) : (
        groups.map(([day, list]) => (
          <section key={day}>
            <h2 className="eyebrow sticky top-0 z-10 -mx-4 bg-paper/95 px-4 py-2.5 backdrop-blur">
              {fmtDayHeading(day)} — {list.length}
            </h2>
            {list.map((e, i) => (
              <Row key={e.id} e={e} index={i} />
            ))}
          </section>
        ))
      )}

      {!activeSession && (
        <Link
          href="/entries/new"
          aria-label="Add past entry"
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex size-14 items-center justify-center rounded-2xl bg-accent text-white shadow-xl shadow-accent/30 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      )}
    </div>
  );
}

function NewEntryPage() {
  const router = useRouter();
  return (
    <div>
      <header className="mb-5">
        <p className="eyebrow">Retroactive</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">
          Add past entry
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Enter the start and end of something you did earlier.
        </p>
      </header>
      <EntryForm onDone={() => router.push("/entries")} />
    </div>
  );
}

function EditEntry({ id }: { id: string }) {
  const router = useRouter();
  const { byId, ready } = useEntries();

  if (!ready) {
    return <p className="font-mono text-sm text-muted">LOADING…</p>;
  }

  const entry = byId(id);
  if (!entry) {
    return (
      <div className="mt-16 text-center">
        <p className="font-mono text-sm uppercase tracking-widest text-muted">
          Entry not found
        </p>
        <p className="mt-2 text-[15px] text-muted">
          It may have been deleted or cleared from this device.
        </p>
        <Link
          href="/entries"
          className="mt-4 inline-block font-semibold text-accent"
        >
          Back to entries
        </Link>
      </div>
    );
  }

  return (
    <div>
      <header className="mb-5">
        <p className="eyebrow">{entry.synced ? "Synced" : "Pending sync"}</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">
          Edit entry
        </h1>
      </header>
      <EntryForm initial={entry} onDone={() => router.push("/entries")} />
    </div>
  );
}
