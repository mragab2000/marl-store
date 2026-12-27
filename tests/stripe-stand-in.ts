/**
 * A local stand-in for the parts of Stripe this store uses, so tests can pay, cancel and refund without the internet.
 * It keeps state, serves a pretend payment page and sends correctly signed webhooks. It is never part of the store itself.
 * Set STRIPE_MOCK_URL to a running stripe-mock to also check every request against Stripe's published API definition.
 */
import { createServer } from "node:http";
import Stripe from "stripe";

const PORT = Number(process.env.STAND_IN_PORT ?? 4242);
const HOOK = `${process.env.APP_URL ?? "http://localhost:3000"}/api/stripe/webhook`;
const SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_localstandin";
const signer = new Stripe("sk_test_standin");
type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const sessions = new Map<string, Obj>(), coupons = new Map<string, Obj>(), replays = new Map<string, Obj>(), refunds: Obj[] = [];
let muted = false, count = 0;
const id = (prefix: string) => `${prefix}_test_${Date.now().toString(36)}${++count}`;

/** a[b][0][c]=1 becomes { a: { b: { 0: { c: "1" } } } } */
function parse(body: string) {
  const out: Obj = {};
  for (const [key, value] of new URLSearchParams(body)) {
    const path = key.split(/[[\]]+/).filter(Boolean);
    let at = out;
    path.forEach((p, i) => { if (i === path.length - 1) at[p] = value; else at = at[p] ??= {}; });
  }
  return out;
}

async function webhook(type: string, object: Obj) {
  if (muted) return;
  const payload = JSON.stringify({ id: id("evt"), object: "event", type, created: Math.floor(Date.now() / 1000), data: { object } });
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  const send = () => fetch(HOOK, { method: "POST", body: payload, headers: { "stripe-signature": signature, "content-type": "application/json" } });
  const first = await send();
  if (!first.ok) console.error("[stand-in] webhook failed", type, first.status);
  await send(); // Stripe can deliver twice. The store has to cope.
}

const view = ({ total: _t, ...s }: Obj) => s;

function createSession(b: Obj) {
  const lines = Object.values(b.line_items as Obj);
  const subtotal = lines.reduce((n: number, l: Obj) => n + Number(l.quantity) * Number(l.price_data.unit_amount), 0);
  const off = coupons.get(b.discounts?.[0]?.coupon)?.amount_off ?? 0;
  const shipping = Number(b.shipping_options?.[0]?.shipping_rate_data?.fixed_amount?.amount ?? 0);
  const sid = id("cs");
  const s = { id: sid, object: "checkout.session", status: "open", payment_status: "unpaid", amount_subtotal: subtotal, amount_total: subtotal - Number(off) + shipping, currency: "usd", payment_intent: null, customer_email: b.customer_email, metadata: b.metadata, success_url: b.success_url, cancel_url: b.cancel_url, expires_at: Number(b.expires_at), url: `http://localhost:${PORT}/pay/${sid}` };
  sessions.set(sid, s);
  return s;
}

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString();
  const path = new URL(req.url!, "http://x").pathname, method = req.method!;
  const json = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const go = (to: string) => { res.writeHead(303, { location: to }); res.end(); };
  const fail = (message: string, code = "") => json(400, { error: { type: "invalid_request_error", message, code } });

  if (path === "/_test/mute") { muted = raw === "1"; return json(200, { muted }); }
  if (path === "/_test/state") return json(200, { sessions: [...sessions.values()], refunds });
  if (path.startsWith("/_test/expire/")) { const s = sessions.get(path.split("/")[3]!); if (!s) return fail("No session"); s.status = "expired"; await webhook("checkout.session.expired", view(s)); return json(200, s); }

  if (path.startsWith("/v1/")) {
    if (process.env.STRIPE_MOCK_URL) {
      const check = await fetch(process.env.STRIPE_MOCK_URL + req.url, { method, headers: { authorization: req.headers.authorization ?? "", "content-type": "application/x-www-form-urlencoded" }, ...(raw && { body: raw }) });
      if (!check.ok) { console.error("[stripe-mock rejected]", method, path, await check.text()); return fail("Rejected by stripe-mock"); }
      console.log("[stripe-mock accepted]", method, path.replace(/cs_test_\w+/, ":id"));
    }
    const key = req.headers["idempotency-key"] as string | undefined;
    if (method === "POST" && key && replays.has(key)) return json(200, replays.get(key));
    const reply = (body: Obj) => { if (key) replays.set(key, body); json(200, body); };
    const b = parse(raw);
    if (path === "/v1/coupons") { const c = { id: id("co"), object: "coupon", ...b }; coupons.set(c.id, c); return reply(c); }
    if (path === "/v1/checkout/sessions" && method === "POST") return reply(view(createSession(b)));
    const s = sessions.get(path.split("/")[4] ?? "");
    if (path.startsWith("/v1/checkout/sessions/")) {
      if (!s) return fail("No such session");
      if (!path.endsWith("/expire")) return json(200, view(s));
      if (s.status !== "open") return fail("Session is not open");
      s.status = "expired";
      json(200, view(s));
      return void webhook("checkout.session.expired", view(s));
    }
    if (path === "/v1/refunds") {
      const paid = [...sessions.values()].find((x) => x.payment_intent === b.payment_intent);
      if (!paid) return fail("No such payment_intent");
      const r = { id: id("re"), object: "refund", status: "succeeded", amount: paid.amount_total, payment_intent: b.payment_intent };
      refunds.push(r);
      reply(r);
      return void webhook("charge.refunded", { id: id("ch"), object: "charge", refunded: true, payment_intent: b.payment_intent });
    }
    return json(404, { error: { message: `The stand-in doesn't cover ${method} ${path}` } });
  }

  const [, page, sid, act] = path.split("/");
  const s = sessions.get(sid ?? "");
  if (page !== "pay" || !s) { res.writeHead(404); return res.end("Not found"); }
  if (act === "back") return go(s.cancel_url);
  if (act === "confirm" && method === "POST") {
    if (s.status !== "open") { res.writeHead(410); return res.end("This payment page has expired."); }
    Object.assign(s, { status: "complete", payment_status: "paid", payment_intent: id("pi") });
    await webhook("checkout.session.completed", view(s));
    return go(s.success_url);
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(s.status !== "open" ? "This payment page has expired." : `<title>Test payment</title><body style="font:18px system-ui;padding:3rem"><h1>Test payment page (not Stripe)</h1><p>Total: <b id="total">$${(s.amount_total / 100).toFixed(2)}</b></p><form method="post" action="/pay/${sid}/confirm"><button>Pay now</button></form><p><a href="/pay/${sid}/back">Go back</a></p>`);
}).listen(PORT, () => console.log(`Stripe stand-in on http://localhost:${PORT}`));
