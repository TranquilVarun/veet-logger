import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  applyEdit,
  dayKey,
  durationMinutes,
  durationSeconds,
  entriesToCsv,
  reconcile,
  type LocalEntry,
} from "../lib/diary";
import {
  currentWindowKey,
  PROTOCOL_TASKS,
  screenCsv,
  screenDisplay,
  TASK_BY_KEY,
  TOTAL_DAILY_SLOTS,
} from "../lib/tasks";

const profile = { participant_code: "TEST", site: "test" };

function block(id: string, hour: number, screen?: string[]): LocalEntry {
  const start = new Date(2024, 11, 31, hour).toISOString();
  const end = new Date(2024, 11, 31, hour, 10).toISOString();
  return {
    id, user_id: "test-user", occurred_at: start, ended_at: end,
    labels: { screen }, note: null, created_at: end, updated_at: end, synced: false,
  };
}

const first = block("a", 9, ["None"]);
const second = block("b", 10, ["Phone", "Laptop"]);
const third = block("c", 11);

test("the local date boundary and all 11 ten-minute protocol slots", () => {
  assert.equal(TOTAL_DAILY_SLOTS, 11);
  assert.ok(PROTOCOL_TASKS.every(task => task.minutes === 10));
  assert.deepEqual([7, 8, 11, 12, 15, 16, 19, 20].map(hour =>
    currentWindowKey(new Date(2026, 0, 1, hour))),
    [null, "morning", "morning", "midday", "midday", "evening", "evening", null]);
  const midnight = new Date(2025, 0, 1);
  assert.equal(dayKey(new Date(midnight.getTime() - 1).toISOString()), "2024-12-31");
  assert.equal(dayKey(midnight.toISOString()), "2025-01-01");
  assert.deepEqual(TASK_BY_KEY["sun-no-device"].labels.screen, ["None"]);
  assert.equal(TASK_BY_KEY["near-window"].labels.screen, undefined);
});

test("screen absence, missing values and simultaneous selections are distinct", () => {
  assert.equal(screenCsv(undefined), "");
  assert.equal(screenCsv(["None"]), "None");
  assert.equal(screenCsv("Phone"), "Phone");
  assert.equal(screenDisplay(["Phone", "Laptop"]), "Phone + Laptop");
  assert.equal(screenCsv(second.labels.screen), "Phone|Laptop");
});

test("UTC durations across offset changes are independent of display rounding", () => {
  const start = "2025-11-02T01:55:00-07:00";
  const end = "2025-11-02T01:05:31-08:00";
  assert.equal(durationSeconds(start, end), 631);
  assert.equal(durationMinutes(start, end), 11);
});

test("CSV preserves the header, chronological order, quoted notes and sync states", () => {
  const note = 'Sample, "quoted"\nline';
  const rows = [{ ...third, note }, second, { ...first, synced: true }];
  const [header, ...lines] = entriesToCsv(rows, profile).split("\r\n");
  assert.equal(header, [
    "entry_id", "participant_code", "site", "entry_type",
    "occurred_at_iso", "occurred_at_local", "ended_at_iso", "ended_at_local",
    "duration_min", "environment", "environment_detail", "screen", "wear",
    "activity", "task", "task_window", "note", "created_at", "updated_at", "sync_status",
  ].join(","));
  assert.deepEqual(lines.map(line => line.split(",")[0]), ["a", "b", "c"]);
  assert.match(lines[0], /^a,TEST,test,block,.*,None,.*,synced$/);
  assert.match(lines[1], /,Phone\|Laptop,.*,pending$/);
  assert.ok(lines[2].includes('"Sample, ""quoted""\nline"'));
  assert.ok(lines[2].endsWith(",pending"));
});

test("the latest offline edit and delete survive a stale server response", () => {
  const initial = { mirror: { a: first, b: second }, outbox: [], profile, session: null };
  const edited = { ...first, note: "changed" };
  let diary = applyEdit(initial, { type: "upsert", entry: first });
  diary = applyEdit(diary, { type: "upsert", entry: edited });
  diary = applyEdit(diary, { type: "delete", id: second.id });
  assert.deepEqual(diary.outbox, [
    { type: "upsert", entry: edited },
    { type: "delete", id: second.id },
  ]);
  const merged = reconcile(diary, [first, second, third]);
  assert.deepEqual(merged.mirror[first.id], edited);
  assert.equal(merged.mirror[second.id], undefined);
  assert.equal(merged.mirror[third.id].synced, true);
  assert.deepEqual(merged.outbox, diary.outbox);
  assert.deepEqual(initial.mirror, { a: first, b: second });
});

test("database migration, role permissions, two-user isolation and rollback", async () => {
  // Disposable PostgreSQL instance. Emulate only the Auth objects needed by this migration.

  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    for (const file of ["migrations/0001_veet_logger.sql", "tests/rls.sql"]) {
      await db.exec(await readFile(new URL("../supabase/" + file, import.meta.url), "utf8"));
    }
    const { rows } = await db.query<{ total: number }>("select count(*)::int as total from auth.users");
    assert.equal(rows[0].total, 0);
  } finally {
    await db.close();
  }
});
