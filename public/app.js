const $ = (id) => document.getElementById(id);
let mailbox = null;
let expiresAt = 0;
let timerId = null;
let pollId = null;

function notice(text) { $("notice").textContent = text; }
function setEnabled(on) {
  $("copyBtn").disabled = !on;
  $("refreshBtn").disabled = !on;
  $("reloadBtn").disabled = !on;
}
function stopTimers() {
  clearInterval(timerId);
  clearInterval(pollId);
}
function showExpired() {
  stopTimers();
  mailbox = null;
  setEnabled(false);
  $("timer").textContent = "00:00";
  notice("Your 10-minute inbox has expired. Generate a new address.");
  $("address").textContent = "Inbox expired";
}
function updateTimer() {
  const remaining = Math.max(0, expiresAt - Date.now());
  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  $("timer").textContent = `${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;
  if (remaining <= 0) showExpired();
}
async function generate() {
  stopTimers();
  $("newBtn").disabled = true;
  $("newBtn").textContent = "Creating…";
  $("reader").classList.add("hidden");
  $("messages").classList.remove("hidden");
  $("messages").className = "empty";
  $("messages").innerHTML = '<div class="empty-icon">✉</div><strong>Creating your inbox…</strong><span>Please wait a moment</span>';
  try {
    const response = await fetch("/api/create", { method: "POST" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not create inbox.");
    mailbox = data;
    expiresAt = data.expiresAt;
    $("address").textContent = data.address;
    setEnabled(true);
    notice("Your inbox is ready. It will automatically expire in 10 minutes.");
    updateTimer();
    timerId = setInterval(updateTimer, 1000);
    await refreshInbox();
    pollId = setInterval(refreshInbox, 5000);
  } catch (err) {
    $("messages").innerHTML = '<div class="empty-icon">!</div><strong>Setup required</strong><span></span>';
    $("messages").querySelector("span").textContent = err.message;
    notice(err.message);
  } finally {
    $("newBtn").disabled = false;
    $("newBtn").textContent = "✦ Generate new email";
  }
}
async function refreshInbox() {
  if (!mailbox) return;
  try {
    const response = await fetch(`/api/inbox?token=${encodeURIComponent(mailbox.token)}`);
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 410) showExpired();
      throw new Error(data.error || "Inbox refresh failed.");
    }
    expiresAt = data.expiresAt;
    renderMessages(data.messages || []);
  } catch (err) {
    notice(err.message);
  }
}
function renderMessages(items) {
  $("count").textContent = items.length;
  $("reader").classList.add("hidden");
  if (!items.length) {
    $("messages").className = "empty";
    $("messages").innerHTML = '<div class="empty-icon">✉</div><strong>Your inbox is empty</strong><span>Waiting for incoming emails…</span>';
    return;
  }
  $("messages").className = "message-list";
  $("messages").innerHTML = "";
  for (const item of items) {
    const button = document.createElement("button");
    button.className = "message";
    const subject = document.createElement("b");
    subject.textContent = item.subject || "(No subject)";
    const sender = document.createElement("span");
    sender.textContent = `${item.sender || "Unknown sender"} · ${new Date(item.received_at).toLocaleTimeString()}`;
    button.append(subject, sender);
    button.addEventListener("click", () => openMessage(item));
    $("messages").append(button);
  }
}
function openMessage(item) {
  const reader = $("reader");
  reader.classList.remove("hidden");
  reader.innerHTML = "";
  const title = document.createElement("h3");
  title.textContent = item.subject || "(No subject)";
  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `From: ${item.sender || "Unknown"} · ${new Date(item.received_at).toLocaleString()}`;
  const body = document.createElement("div");
  body.className = "body";
  // Display plain text only; never inject untrusted email HTML into the page.
  body.textContent = item.text_body || "This email has no plain-text body.";
  reader.append(title, meta, body);
  reader.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
$("newBtn").addEventListener("click", generate);
$("refreshBtn").addEventListener("click", refreshInbox);
$("reloadBtn").addEventListener("click", refreshInbox);
$("copyBtn").addEventListener("click", async () => {
  if (!mailbox) return;
  await navigator.clipboard.writeText(mailbox.address);
  notice("Email address copied to clipboard.");
});
setEnabled(false);