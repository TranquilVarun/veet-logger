import localforage from "localforage";
import { screenCsv } from "./tasks";

// Entry and session types

export type Labels = {
  environment?: string;
  environment_detail?: string;
  /** Multiple screens/devices may be in use at once. Older entries may hold a
   *  single string; read with screenList()/screenDisplay() from lib/tasks. */
  screen?: string[];
  wear?: string;
  activity?: string;
  /** Set when the entry was logged for a prescribed task (timer or retro). */
  task?: string;
  task_window?: string;
};

/** A running timer (persisted so it survives reloads). taskKey null = a
 *  free-form log session; otherwise a prescribed-task session. */
export type ActiveSession = {
  taskKey: string | null;
  window: string | null;
  screen?: string[];
  labels?: Labels;
  note?: string | null;
  startedAt: string;
};

// A "moment" has ended_at = null; a "time block" has an explicit ended_at.
export type LocalEntry = {
  id: string;
  user_id: string;
  occurred_at: string; // UTC ISO — start of block / instant of moment
  ended_at: string | null;
  labels: Labels;
  note: string | null;
  created_at: string;
  updated_at: string;
  synced: boolean;
};

export type EntryRow = {
  id: string;
  user_id: string;
  occurred_at: string;
  ended_at: string | null;
  labels: Labels | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type OutboxOp =
  | { type: "upsert"; entry: LocalEntry }
  | { type: "delete"; id: string };

export type Profile = {
  participant_code: string;
  site: string;
};

export type EntryDraft = {
  id?: string;
  occurred_at: string;
  ended_at: string | null;
  labels: Labels;
  note: string | null;
};

// Per-user storage

// One write persists the running timer, entries and pending changes together.
export type Diary = {
  mirror: Record<string, LocalEntry>;
  outbox: OutboxOp[];
  session: ActiveSession | null;
  profile: Profile;
};

const store = localforage.createInstance({
  name: "veet-study",
  storeName: "diaries",
});

export function emptyDiary(): Diary {
  return {
    mirror: {},
    outbox: [],
    session: null,
    profile: { participant_code: "", site: "" },
  };
}

export const loadDiary = (uid: string) => store.getItem<Diary>(uid);
export const saveDiary = (uid: string, diary: Diary) => store.setItem(uid, diary);
export const clearDiary = (uid: string) => store.removeItem(uid);

// Pending edits and reconciliation

export const opId = (op: OutboxOp) => op.type === "upsert" ? op.entry.id : op.id;

// Only the most recent change to a given entry needs to be transmitted.
export function applyEdit(diary: Diary, op: OutboxOp): Diary {
  const mirror = { ...diary.mirror };
  const id = opId(op);
  if (op.type === "delete") delete mirror[id];
  else mirror[id] = op.entry;
  const outbox = [...diary.outbox.filter(o => opId(o) !== id), op];
  return { ...diary, mirror, outbox };
}

export function fromServer(row: EntryRow): LocalEntry {
  return { ...row, labels: row.labels ?? {}, synced: true };
}

export function reconcile(diary: Diary, rows: EntryRow[]): Diary {
  const mirror = Object.fromEntries(rows.map(row => [row.id, fromServer(row)]));
  for (const op of diary.outbox) {
    if (op.type === "delete") delete mirror[op.id];
    else mirror[op.entry.id] = op.entry;
  }
  return { ...diary, mirror };
}

// Local display and UTC timestamps

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO UTC → value for <input type="datetime-local"> (local wall time). */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value → ISO UTC. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Local-date bucket key, e.g. "2026-06-10". */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "TUE · JUN 10" style sticky-header label from a dayKey. */
export function fmtDayHeading(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date
    .toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

export function fmtDuration(startIso: string, endIso: string): string {
  const mins = durationMinutes(startIso, endIso);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function durationMinutes(startIso: string, endIso: string): number {
  return Math.max(
    0,
    Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000)
  );
}

export function durationSeconds(startIso: string, endIso: string): number {
  return Math.max(
    0,
    Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000)
  );
}

/** mm:ss from a second count (negative shown as 0:00 by callers). */
export function clock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Sortable local timestamp for the CSV sanity column: "2026-06-10 14:32:05". */
export function localStamp(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// Participant CSV export

const CSV_HEADERS = [
  "entry_id",
  "participant_code",
  "site",
  "entry_type",
  "occurred_at_iso",
  "occurred_at_local",
  "ended_at_iso",
  "ended_at_local",
  "duration_min",
  "environment",
  "environment_detail",
  "screen",
  "wear",
  "activity",
  "task",
  "task_window",
  "note",
  "created_at",
  "updated_at",
  "sync_status",
];

function escapeCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function entriesToCsv(entries: LocalEntry[], profile: Profile): string {
  const sorted = [...entries].sort((a, b) =>
    Date.parse(a.occurred_at) - Date.parse(b.occurred_at)
  );
  const rows = sorted.map((e) =>
    [
      e.id,
      profile.participant_code,
      profile.site,
      e.ended_at ? "block" : "moment",
      e.occurred_at,
      localStamp(e.occurred_at),
      e.ended_at ?? "",
      e.ended_at ? localStamp(e.ended_at) : "",
      e.ended_at ? durationMinutes(e.occurred_at, e.ended_at) : "",
      e.labels.environment ?? "",
      e.labels.environment_detail ?? "",
      screenCsv(e.labels.screen),
      e.labels.wear ?? "",
      e.labels.activity ?? "",
      e.labels.task ?? "",
      e.labels.task_window ?? "",
      e.note ?? "",
      e.created_at,
      e.updated_at,
      e.synced ? "synced" : "pending",
    ]
      .map(escapeCell)
      .join(",")
  );
  return [CSV_HEADERS.join(","), ...rows].join("\r\n");
}

/** Saves the CSV as a local file on the user's device. Works offline. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
