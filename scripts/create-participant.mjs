// Administrator CLI only. See README.md#setup for project setup.
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";

class SetupError extends Error {}

async function readSecret(prompt) {
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw new SetupError("Use a private terminal or inject secrets through a secret manager.");
  }
  const muted = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({ input: process.stdin, output: muted, terminal: true });
  const controller = new AbortController();
  terminal.once("SIGINT", () => controller.abort());
  terminal.once("close", () => controller.abort());
  process.stderr.write(prompt);
  try {
    return await terminal.question("", { signal: controller.signal });
  } catch {
    throw new SetupError("Input cancelled.");
  } finally {
    terminal.close();
    process.stderr.write("\n");
  }
}

async function provision() {
  const [username, code, site, extra] = process.argv.slice(2);
  const token = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
  if (extra !== undefined || !token.test(username ?? "") || !token.test(code ?? "") ||
      (site !== undefined && !token.test(site))) {
    throw new SetupError("Usage: node --env-file=.env.local scripts/create-participant.mjs <username> <code> [site]");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !URL.canParse(url)) {
    throw new SetupError("Set NEXT_PUBLIC_SUPABASE_URL to the study project origin.");
  }
  const target = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  if (target.username || target.password || target.pathname !== "/" || target.search ||
      target.hash || !(target.protocol === "https:" || (local && target.protocol === "http:"))) {
    throw new SetupError("Use the project HTTPS origin or a local Supabase origin.");
  }

  console.error(`Target project: ${target.origin}`);
  const key = process.env.SUPABASE_SECRET_KEY ?? await readSecret("Project secret key (hidden): ");
  const password = process.env.VEET_PARTICIPANT_PASSWORD ?? await readSecret("New participant password (hidden): ");
  if (!key || key.startsWith("sb_publishable_") || key === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new SetupError("Provide the project secret key for admin operations.");
  }
  if (password.length < 12) throw new SetupError("Use a password of at least 12 characters.");

  const client = createClient(target.origin, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: (input, options) => fetch(input, { ...options, redirect: "error" }) },
  });

  // Auth and the profile insert are separate requests. Do not modify an
  // existing account or delete an identity on an ambiguous network failure.
  const { data, error } = await client.auth.admin.createUser({
    email: `${username.toLowerCase()}@veet.study`,
    password,
    email_confirm: true,
  });
  if (error || !data?.user?.id) {
    throw new SetupError("Account creation could not be confirmed. Check Auth users, password policy and key.");
  }
  const { error: profileError } = await client.from("profiles").insert({
    id: data.user.id,
    participant_code: code,
    site: site ?? null,
  });
  if (profileError) {
    throw new SetupError("Auth user created but profile unconfirmed. Check the profile and code before issuing credentials.");
  }
  console.log("Participant account and profile created.");
}

provision().catch((error) => {
  // Unexpected SDK/network errors can contain request details.
  console.error(error instanceof SetupError ? error.message : "Provisioning interrupted. Verify the account and profile.");
  process.exitCode = 1;
});
