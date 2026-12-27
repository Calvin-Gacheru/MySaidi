import postgres from "npm:postgres@3.4.7";
import { type Env, tick, update } from "./core.ts";
import { readMails, sync } from "./mail.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20 });
let keys: Record<string, string> | null = null;
async function secrets() {
  if (!keys) keys = Object.fromEntries((await sql`select name, decrypted_secret from vault.decrypted_secrets where name in ('saidi_cron_key', 'saidi_webhook_key', 'saidi_mail_key')`).map((r) => [r.name, r.decrypted_secret]));
  return keys!;
}
async function same(a: string, b: string) { // compares without leaking where they differ
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return a.length > 0 && x.reduce((n, v, i) => n | (v ^ y[i]), 0) === 0;
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Not found", { status: 404 });
  const k = await secrets();
  const e: Env = { sql: sql as unknown as Env["sql"], fetch, token: Deno.env.get("TELEGRAM_BOT_TOKEN")?.trim(), aiKey: Deno.env.get("ANTHROPIC_API_KEY")?.trim(), deepKey: Deno.env.get("DEEPSEEK_API_KEY")?.trim(), url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/bot`, webhookKey: k.saidi_webhook_key, mailKey: k.saidi_mail_key, now: () => new Date() };
  const run = (p: Promise<unknown>) => (globalThis as any).EdgeRuntime.waitUntil(p.catch((x) => console.error("run", String(x))));
  if (await same(req.headers.get("x-cron-key") ?? "", k.saidi_cron_key)) {
    try { return Response.json({ status: await tick(e) }); } catch (x) { console.error("tick", String(x)); return Response.json({ status: "error" }, { status: 500 }); }
  }
  if (await same(req.headers.get("x-telegram-bot-api-secret-token") ?? "", k.saidi_webhook_key)) {
    const u = await req.json().catch(() => null);
    if (u?.update_id != null) run(update(e, u));
    return new Response("ok");
  }
  if (await same(req.headers.get("x-mail-key") ?? "", k.saidi_mail_key ?? "")) { // the script in the user's own Google account
    const p = await req.json().catch(() => null);
    if (!p) return new Response("Bad request", { status: 400 });
    const res = await sync(e, p), owner = (await sql`select value from saidi.settings where key = 'owner'`)[0]?.value;
    if (owner && p.mails?.length) run(readMails(e, owner));
    return Response.json(res);
  }
  return new Response("Not found", { status: 404 });
});
