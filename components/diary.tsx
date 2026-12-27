"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { TASK_BY_KEY } from "@/lib/tasks";
import {
  applyEdit, clearDiary, emptyDiary, fromServer, loadDiary, reconcile, saveDiary,
  type ActiveSession, type Diary, type EntryDraft, type EntryRow, type LocalEntry, type Profile,
} from "@/lib/diary";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

type EntriesContextValue = {
  ready: boolean;
  entries: LocalEntry[];
  byId: (id: string) => LocalEntry | undefined;
  pendingCount: number;
  online: boolean;
  syncing: boolean;
  lastError: string | null;
  profile: Profile;
  saveEntry: (draft: EntryDraft) => Promise<LocalEntry>;
  deleteEntry: (id: string) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
  activeSession: ActiveSession | null | undefined;
  startSession: (s: Omit<ActiveSession, "startedAt">) => Promise<boolean>;
  stopSession: () => Promise<LocalEntry | null>;
  cancelSession: () => Promise<void>;
};

const EntriesContext = createContext<EntriesContextValue | null>(null);

export function useEntries(): EntriesContextValue {
  const ctx = useContext(EntriesContext);
  if (!ctx) throw new Error("useEntries must be used inside EntriesProvider");
  return ctx;
}

export function EntriesProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [diary, setDiary] = useState<Diary | null>(null);
  const current = useRef<Diary | null>(null);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const saving = useRef(Promise.resolve());
  const inFlight = useRef(false);
  const retry = useRef(false);
  const signingOut = useRef(false);

  // Serialize local transactions so a response cannot clobber a newer edit.
  const commit = useCallback((change: (d: Diary) => Diary) => {
    const next = saving.current.then(async () => {
      if (!current.current || signingOut.current) throw new Error("Diary unavailable");
      const value = change(current.current);
      await saveDiary(userId, value);
      current.current = value;
      setDiary(value);
    });
    saving.current = next.catch(() => {
      setLastError("Could not save on this device. Check storage space and try again.");
    });
    return next;
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !current.current || signingOut.current) return;
    if (inFlight.current) {
      retry.current = true;
      return;
    }
    inFlight.current = true;
    setSyncing(true);
    try {
      do {
        retry.current = false;
        // Push the queue in order. A newer edit may replace an op while awaiting the server.
        while (current.current.outbox.length && navigator.onLine) {
          const op = current.current.outbox[0];
          let saved: EntryRow | undefined;
          if (op.type === "upsert") {
            const e = op.entry;
            const { data, error } = await supabase.from("entries").upsert({
              id: e.id, user_id: userId, occurred_at: e.occurred_at, ended_at: e.ended_at,
              labels: e.labels, note: e.note, created_at: e.created_at, updated_at: e.updated_at,
            }).select().single();
            if (error) throw error;
            saved = data;
          } else {
            const { error } = await supabase.from("entries").delete()
              .eq("user_id", userId).eq("id", op.id);
            if (error) throw error;
          }
          await commit(d => {
            if (!d.outbox.includes(op)) return d;
            const mirror = saved ? { ...d.mirror, [saved.id]: fromServer(saved) } : d.mirror;
            return { ...d, mirror, outbox: d.outbox.filter(o => o !== op) };
          });
        }
        if (!navigator.onLine) return;

        const { data: profile, error: profileError } = await supabase.from("profiles")
          .select("participant_code,site").eq("id", userId).single();
        if (profileError) throw profileError;

        // Page by ID. A low Data API row limit must never truncate an offline export.
        const rows: EntryRow[] = [];
        for (;;) {
          let request = supabase.from("entries").select("*").eq("user_id", userId)
            .order("id").limit(500);
          if (rows.length) request = request.gt("id", rows[rows.length - 1].id);
          const { data, error } = await request;
          if (error) throw error;
          if (!data.length) break;
          rows.push(...data);
        }
        await commit(d => ({
          ...reconcile(d, rows),
          profile: { participant_code: profile.participant_code, site: profile.site ?? "" },
        }));
        setLastError(null);
      } while (retry.current && navigator.onLine);
    } catch {
      setLastError("Sync incomplete. Keep your local copy and retry from Export.");
    } finally {
      inFlight.current = false;
      setSyncing(false);
    }
  }, [commit, supabase, userId]);

  useEffect(() => {
    let cancelled = false;
    let unlock: (() => void) | undefined;
    const open = async () => {
      if (cancelled) return;
      const stored = await loadDiary(userId);
      if (cancelled) return;
      const initial = stored ?? emptyDiary();
      if (!stored) await saveDiary(userId, initial);
      if (cancelled) return;
      current.current = initial;
      setDiary(initial);
      setOnline(navigator.onLine);
      void syncNow();
    };
    // Store a single snapshot per account. Keep one writer while the diary is open.
    const unavailable = () => setLastError("Cannot open the diary. Enable browser storage and reload.");
    if (navigator.locks) {
      void navigator.locks.request("veet-diary:" + userId, { ifAvailable: true }, async lock => {
        if (cancelled) return;
        if (!lock) {
          setLastError("This diary is open in another tab. Close it and reload here.");
          return;
        }
        const released = new Promise<void>(resolve => { unlock = resolve; });
        await open();
        await released;
      }).catch(unavailable);
    } else {
      void open().catch(unavailable);
    }
    const auth = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_OUT" || (session && session.user.id !== userId)) {
        setDiary(null);
        current.current = null;
        // This also handles an account change in another tab.
        if (!signingOut.current) window.location.reload();
      }
    });
    const onOnline = () => { setOnline(true); void syncNow(); };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      cancelled = true;
      auth.data.subscription.unsubscribe();
      current.current = null;
      void saving.current.then(() => unlock?.());
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [userId, syncNow, supabase]);

  async function saveEntry(draft: EntryDraft, stop = false) {
    const now = new Date().toISOString();
    const existing = draft.id ? current.current?.mirror[draft.id] : undefined;
    const entry: LocalEntry = {
      ...draft, id: draft.id ?? crypto.randomUUID(), user_id: userId,
      created_at: existing?.created_at ?? now, updated_at: now, synced: false,
    };
    await commit(d => ({
      ...applyEdit(d, { type: "upsert", entry }),
      session: stop ? null : d.session,
    }));
    void syncNow();
    return entry;
  }

  async function deleteEntry(id: string) {
    await commit(d => applyEdit(d, { type: "delete", id }));
    void syncNow();
  }

  async function startSession(s: Omit<ActiveSession, "startedAt">) {
    const session = { ...s, startedAt: new Date().toISOString() };
    await commit(d => d.session ? d : { ...d, session });
    return current.current?.session === session;
  }

  async function stopSession() {
    const s = current.current?.session;
    if (!s) return null;
    const labels = s.taskKey ? {
      ...TASK_BY_KEY[s.taskKey].labels,
      ...(s.screen?.length ? { screen: s.screen } : {}),
      task: s.taskKey,
      ...(s.window ? { task_window: s.window } : {}),
    } : s.labels ?? {};
    return saveEntry({
      occurred_at: s.startedAt,
      ended_at: new Date().toISOString(),
      labels,
      note: s.note ?? null,
    }, true);
  }

  const entries = useMemo(() => Object.values(diary?.mirror ?? {})
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at)), [diary]);

  const value: EntriesContextValue = {
    ready: !!diary,
    entries,
    byId: id => diary?.mirror[id],
    pendingCount: diary?.outbox.length ?? 0,
    online, syncing, lastError,
    profile: diary?.profile ?? { participant_code: "", site: "" },
    saveEntry, deleteEntry, syncNow,
    signOut: async () => {
      if (inFlight.current || signingOut.current) return;
      signingOut.current = true;
      await saving.current;
      const canClear = !current.current?.outbox.length && !current.current?.session;
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        signingOut.current = false;
        setLastError("Sign out failed. Check your connection and try again.");
        return;
      }
      try {
        if (canClear) await clearDiary(userId);
      } finally {
        window.location.reload();
      }
    },
    activeSession: diary?.session,
    startSession, stopSession,
    cancelSession: () => commit(d => ({ ...d, session: null })),
  };
  return <EntriesContext.Provider value={value}>{children}</EntriesContext.Provider>;
}
