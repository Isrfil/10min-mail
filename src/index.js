import PostalMime from "postal-mime";

const TEN_MINUTES = 10 * 60 * 1000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    }
  });
}

function randomHex(bytes = 16) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return [...data].map(x => x.toString(16).padStart(2, "0")).join("");
}

async function cleanup(db, now) {
  await db.prepare("DELETE FROM messages WHERE mailbox_address IN (SELECT address FROM mailboxes WHERE expires_at <= ?)").bind(now).run();
  await db.prepare("DELETE FROM mailboxes WHERE expires_at <= ?").bind(now).run();
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const now = Date.now();

  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type"
      }
    });
  }

  if (url.pathname === "/api/create" && request.method === "POST") {
    if (!env.MAIL_DOMAIN || env.MAIL_DOMAIN === "example.com") {
      return json({ error: "Set MAIL_DOMAIN in wrangler.toml to your verified domain first." }, 503);
    }
    await cleanup(env.DB, now);
    const token = randomHex(24);
    const address = `${randomHex(5)}@${env.MAIL_DOMAIN}`;
    const expiresAt = now + TEN_MINUTES;
    await env.DB.prepare(
      "INSERT INTO mailboxes (token,address,expires_at,created_at) VALUES (?,?,?,?)"
    ).bind(token, address, expiresAt, now).run();
    return json({ token, address, expiresAt });
  }

  if (url.pathname === "/api/inbox" && request.method === "GET") {
    const token = url.searchParams.get("token") || "";
    if (!/^[a-f0-9]{48}$/.test(token)) return json({ error: "Invalid mailbox token." }, 400);
    const box = await env.DB.prepare(
      "SELECT address, expires_at FROM mailboxes WHERE token = ? AND expires_at > ?"
    ).bind(token, now).first();
    if (!box) return json({ error: "This mailbox has expired. Create a new one." }, 410);
    const result = await env.DB.prepare(
      "SELECT id, sender, subject, text_body, html_body, received_at FROM messages WHERE mailbox_address = ? ORDER BY received_at DESC LIMIT 50"
    ).bind(box.address).all();
    return json({ address: box.address, expiresAt: box.expires_at, messages: result.results || [] });
  }

  if (url.pathname.startsWith("/api/message/") && request.method === "GET") {
    const token = url.searchParams.get("token") || "";
    const id = url.pathname.split("/").pop();
    const box = await env.DB.prepare(
      "SELECT address FROM mailboxes WHERE token = ? AND expires_at > ?"
    ).bind(token, now).first();
    if (!box) return json({ error: "Mailbox expired." }, 410);
    const msg = await env.DB.prepare(
      "SELECT id, sender, subject, text_body, html_body, received_at FROM messages WHERE id = ? AND mailbox_address = ?"
    ).bind(id, box.address).first();
    return msg ? json(msg) : json({ error: "Message not found." }, 404);
  }

  return env.ASSETS.fetch(request);
}

export default {
  fetch: handleRequest,

  async email(message, env) {
    const now = Date.now();
    await cleanup(env.DB, now);

    const recipient = (message.to || "").toLowerCase();
    const box = await env.DB.prepare(
      "SELECT address FROM mailboxes WHERE lower(address) = ? AND expires_at > ?"
    ).bind(recipient, now).first();

    // Ignore mail sent to addresses that are not active temporary inboxes.
    if (!box) return;

    const raw = await new Response(message.raw).arrayBuffer();
    const parsed = await PostalMime.parse(raw);
    const id = randomHex(16);

    await env.DB.prepare(
      `INSERT INTO messages
       (id, mailbox_address, sender, subject, text_body, html_body, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      box.address,
      parsed.from?.address || message.from || "Unknown sender",
      parsed.subject || "(No subject)",
      (parsed.text || "").slice(0, 30000),
      (typeof parsed.html === "string" ? parsed.html : "").slice(0, 50000),
      now
    ).run();
  }
};