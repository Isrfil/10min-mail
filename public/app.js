const $ = id => document.getElementById(id);
let expiresAt = 0, timer, address = "";

function generate() {
  clearInterval(timer);
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let name = "";
  for (let i = 0; i < 10; i++)
    name += chars[Math.floor(Math.random() * chars.length)];

  address = name + "@demo.invalid";
  expiresAt = Date.now() + 600000;

  $("address").textContent = address;
  $("copyBtn").disabled = false;
  $("refreshBtn").disabled = false;
  $("reloadBtn").disabled = false;

  $("count").textContent = "0";
  $("messages").className = "empty";
  $("messages").innerHTML =
    '<div class="empty-icon">✉</div><strong>Demo inbox is empty</strong><span>Real email receiving is not connected.</span>';

  $("notice").textContent = "Demo email created successfully!";
  updateTimer();
  timer = setInterval(updateTimer, 1000);
}

function updateTimer() {
  let left = Math.max(0, expiresAt - Date.now());
  $("timer").textContent =
    String(Math.floor(left / 60000)).padStart(2, "0") + ":" +
    String(Math.floor(left / 1000) % 60).padStart(2, "0");

  if (left === 0) {
    clearInterval(timer);
    address = "";
    $("address").textContent = "Inbox expired";
    $("notice").textContent = "Please generate a new email.";
  }
}

$("newBtn").addEventListener("click", generate);

$("copyBtn").addEventListener("click", async () => {
  if (!address) return;
  await navigator.clipboard.writeText(address);
  $("notice").textContent = "Email copied!";
});

$("refreshBtn").addEventListener("click", () => {
  $("notice").textContent = "Demo mode: real email is not connected.";
});

$("reloadBtn").addEventListener("click", () => {
  $("notice").textContent = "Demo inbox refreshed.";
});
