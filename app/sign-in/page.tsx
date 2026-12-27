"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/components/diary";

// Accounts are issued by the study team — no public sign-up. Participants get
// a username + password; usernames map to <username>@veet.study under the
// hood (a full email also works).
const USERNAME_DOMAIN = "veet.study";

export default function SignInPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const id = username.trim();
    const email = id.includes("@")
      ? id
      : `${id.toLowerCase()}@${USERNAME_DOMAIN}`;
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Wrong username or password."
          : error.message
      );
      setLoading(false);
      return;
    }
    router.replace("/tasks");
    router.refresh();
  }

  const field =
    "h-12 w-full rounded-xl border-2 border-line bg-paper px-3 text-[16px] text-ink";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <header className="mb-7">
        <p className="eyebrow">VEET · Field instrument</p>
        <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-tight">
          Ground-truth log
        </h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Sign in with the username and password you were given.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border-2 border-line bg-card p-5"
      >
        <label className="mb-3 block">
          <span className="mb-1.5 block text-[13px] font-semibold">
            Username
          </span>
          <input
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="Study username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={field}
          />
        </label>
        <label className="mb-4 block">
          <span className="mb-1.5 block text-[13px] font-semibold">
            Password
          </span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
          />
        </label>
        {error && (
          <p role="alert" className="mb-3 text-[14px] font-medium text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="min-h-13 w-full rounded-xl bg-accent text-base font-bold text-white shadow-lg shadow-accent/25 active:scale-[0.98] disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-5 text-center text-[14px] text-muted">
        No account? Ask the study lead — accounts are set up for you.
      </p>
    </div>
  );
}
