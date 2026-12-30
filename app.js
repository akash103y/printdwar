const cfg = window.PRINTDWAR_CONFIG || {};
const sb = window.supabase?.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

const waBtn = document.getElementById("waSupportBtn");
waBtn.href = `https://wa.me/${cfg.SUPPORT_WHATSAPP || "916377625255"}?text=${encodeURIComponent("Hi Aakash Yadav, need help with PrintDwar.")}`;

let currentUser = null;
let activeOrder = null;
let studioAngle = 0;
let frontImg = null;
let backImg = null;
let ordersCache = [];

// Tabs
document.querySelectorAll("#navTabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#navTabs button").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    document.getElementById("pageTitle").textContent = btn.textContent;
    renderAllCanvases();
  });
});

function loadFileToImg(file, cb) {
  if (!file) return cb(null);
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => cb(img);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function applyFilterCtx(ctx, mode) {
  if (mode === "bw") ctx.filter = "grayscale(100%) contrast(140%)";
  else if (mode === "scan") ctx.filter = "contrast(135%) brightness(108%)";
  else if (mode === "color") ctx.filter = "saturate(135%) contrast(110%)";
  else ctx.filter = "none";
}

function drawQrPreview() {
  const c = document.getElementById("qrPreviewCanvas");
  const ctx = c.getContext("2d");
  const preset = document.getElementById("presetType").value;
  const mode = document.getElementById("filterMode").value;
  const bg = document.getElementById("bgColor").value;

  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.save();
  applyFilterCtx(ctx, mode);

  if (preset === "passport") {
    const cols = 5, rows = 2, pad = 16;
    const w = (c.width - pad * (cols + 1)) / cols;
    const h = (c.height - pad * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = pad + col * (w + pad);
        const y = pad + r * (h + pad);
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, h);
        if (frontImg) ctx.drawImage(frontImg, x + 6, y + 6, w - 12, h - 12);
        ctx.strokeStyle = "#cbd5e1";
        ctx.strokeRect(x, y, w, h);
      }
    }
  } else if (preset === "id") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(36, 40, 265, 175);
    ctx.fillRect(36, 235, 265, 175);
    if (frontImg) ctx.drawImage(frontImg, 44, 48, 249, 159);
    if (backImg) ctx.drawImage(backImg, 44, 243, 249, 159);
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 16px sans-serif";
    ctx.fillText("ID Front + Back Merged Preview", 330, 120);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(70, 24, 500, 392);
    if (frontImg) ctx.drawImage(frontImg, 84, 38, 472, 364);
  }
  ctx.restore();
}

function drawStudioCanvas() {
  const c = document.getElementById("studioCanvas");
  const ctx = c.getContext("2d");
  const layout = document.getElementById("studioLayout").value;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((studioAngle * Math.PI) / 180);
  ctx.translate(-c.width / 2, -c.height / 2);

  if (layout === "passport14") {
    for (let i = 0; i < 14; i++) {
      const col = i % 7, row = Math.floor(i / 7);
      const x = 32 + col * 84, y = 70 + row * 155;
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(x, y, 72, 98);
      if (frontImg) ctx.drawImage(frontImg, x + 4, y + 4, 64, 90);
    }
  } else {
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 3;
    ctx.strokeRect(40, 40, c.width - 80, c.height - 80);
    if (frontImg) ctx.drawImage(frontImg, 60, 60, c.width - 120, c.height - 120);
  }
  ctx.restore();
}

function drawPosterCanvas() {
  const c = document.getElementById("posterCanvas");
  const ctx = c.getContext("2d");
  const theme = document.getElementById("posterTheme").value;
  const shop = document.getElementById("posterShop").value || "PrintDwar";

  ctx.fillStyle = theme === "midnight" ? "#0f172a" : theme === "ticket" ? "#fef3c7" : "#eff6ff";
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = theme === "midnight" ? "#f8fafc" : "#0f172a";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(shop, 44, 86);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(110, 145, 300, 300);
  ctx.fillStyle = "#0f172a";
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      if ((x * 7 + y * 13 + shop.length) % 3 !== 0) {
        ctx.fillRect(132 + x * 21, 167 + y * 21, 17, 17);
      }
    }
  }
  ctx.font = "600 22px sans-serif";
  ctx.fillText("Scan QR to Upload & Print", 112, 505);
}

function drawDocCanvas() {
  const c = document.getElementById("docCanvas");
  const ctx = c.getContext("2d");
  const type = document.getElementById("docTemplate").value;
  const name = document.getElementById("docName").value;
  const details = document.getElementById("docDetails").value;

  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, c.width - 48, c.height - 48);

  ctx.fillStyle = "#78350f";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(type === "biodata" ? "MARRIAGE BIODATA" : "RESUME PROFILE", 60, 92);

  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(name, 60, 155);
  ctx.font = "18px sans-serif";
  details.split("|").forEach((line, idx) => ctx.fillText(line.trim(), 60, 210 + idx * 36));
}

function renderAllCanvases() {
  drawQrPreview();
  drawStudioCanvas();
  drawPosterCanvas();
  drawDocCanvas();
}

["presetType", "filterMode", "bgColor", "studioLayout", "posterTheme", "posterShop", "docTemplate", "docName", "docDetails"]
  .forEach((id) => document.getElementById(id)?.addEventListener("input", renderAllCanvases));

document.getElementById("fileFront").addEventListener("change", (e) => loadFileToImg(e.target.files[0], (img) => { frontImg = img; renderAllCanvases(); }));
document.getElementById("fileBack").addEventListener("change", (e) => loadFileToImg(e.target.files[0], (img) => { backImg = img; renderAllCanvases(); }));
document.getElementById("rotateBtn").addEventListener("click", () => { studioAngle = (studioAngle + 90) % 360; drawStudioCanvas(); });

function downloadCanvas(id, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = document.getElementById(id).toDataURL("image/png");
  link.click();
}
document.getElementById("downloadSheetBtn").addEventListener("click", () => downloadCanvas("studioCanvas", "printdwar-sheet.png"));
document.getElementById("downloadPosterBtn").addEventListener("click", () => downloadCanvas("posterCanvas", "printdwar-qr-poster.png"));
document.getElementById("downloadDocBtn").addEventListener("click", () => downloadCanvas("docCanvas", "printdwar-document.png"));

// Auth
document.getElementById("loginBtn").addEventListener("click", async () => {
  const { error } = await sb.auth.signInWithPassword({ email: emailInput.value, password: passInput.value });
  if (error) alert(error.message);
});
document.getElementById("signupBtn").addEventListener("click", async () => {
  const { error } = await sb.auth.signUp({ email: emailInput.value, password: passInput.value });
  if (error) alert(error.message); else alert("Check email to confirm signup.");
});
document.getElementById("googleBtn").addEventListener("click", async () => {
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.href } });
  if (error) alert(error.message);
});
document.getElementById("logoutBtn").addEventListener("click", async () => { await sb.auth.signOut(); });

async function ensureShop(user) {
  const slug = "shop-" + user.id.slice(0, 8);
  await sb.from("shops").upsert({
    id: user.id,
    slug,
    name: user.email?.split("@")[0] || "PrintDwar Shop",
    owner_name: cfg.SUPPORT_NAME || "Aakash Yadav",
    phone: cfg.SUPPORT_WHATSAPP || "916377625255"
  }, { onConflict: "id" });
}

async function loadOrders() {
  if (!currentUser) return;
  const { data, error } = await sb.from("orders").select("*").eq("shop_id", currentUser.id).order("created_at", { ascending: false });
  if (error) return console.error(error);
  ordersCache = data || [];
  document.getElementById("statTotal").textContent = ordersCache.length;
  document.getElementById("statNew").textContent = ordersCache.filter((o) => o.status !== "done").length;
  document.getElementById("statDone").textContent = ordersCache.filter((o) => o.status === "done").length;
  const rev = ordersCache.reduce((s, o) => s + Number(o.amount || 0), 0);
  document.getElementById("statRevenue").textContent = "₹" + rev.toFixed(0);

  const list = document.getElementById("ordersList");
  list.innerHTML = ordersCache.length ? "" : "<div class='card'>No orders yet. Use Customer QR tab to create a test token.</div>";
  ordersCache.forEach((o) => {
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = `<strong>Token #${o.token_no}</strong><div>${o.customer_label}</div><div>Status: ${o.status} | Copies: ${o.copies}</div><br/><button class="btn primary">Print & Complete</button>`;
    el.querySelector("button").addEventListener("click", () => openPrintModal(o));
    list.appendChild(el);
  });
}

document.getElementById("submitOrderBtn").addEventListener("click", async () => {
  if (!currentUser) return alert("Pehle Sign In karein.");
  const tokenNo = Math.floor(100 + Math.random() * 899);
  const copies = Number(document.getElementById("custCopies").value || 1);
  const label = document.getElementById("custName").value || "Customer";
  const files = [];

  for (const [tag, inputId] of [["front", "fileFront"], ["back", "fileBack"]]) {
    const f = document.getElementById(inputId).files[0];
    if (f) {
      const path = `${currentUser.id}/${tokenNo}-${tag}-${Date.now()}-${f.name}`;
      const { error } = await sb.storage.from(cfg.STORAGE_BUCKET || "prints").upload(path, f);
      if (!error) files.push({ path, tag });
    }
  }

  const { error } = await sb.from("orders").insert({
    shop_id: currentUser.id,
    token_no: tokenNo,
    customer_label: label,
    copies,
    amount: copies * 2,
    files
  });
  if (error) return alert(error.message);

  const box = document.getElementById("tokenBox");
  box.classList.remove("hidden");
  box.innerHTML = `<strong>Token #${tokenNo} Created!</strong> Uploaded files: ${files.length}`;
  loadOrders();
});

function openPrintModal(order) {
  activeOrder = order;
  const mc = document.getElementById("modalCanvas");
  const ctx = mc.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, mc.width, mc.height);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(`Token #${order.token_no} — ${order.customer_label}`, 28, 60);
  ctx.font = "18px sans-serif";
  ctx.fillText(`Files attached: ${(order.files || []).length} | Copies: ${order.copies}`, 28, 105);
  if (frontImg) ctx.drawImage(frontImg, 28, 130, 240, 180);
  document.getElementById("printModal").classList.remove("hidden");
}

document.getElementById("closeModalBtn").addEventListener("click", () => {
  document.getElementById("printModal").classList.add("hidden");
});

document.getElementById("completeOrderBtn").addEventListener("click", async () => {
  if (!activeOrder) return;
  const paths = (activeOrder.files || []).map((f) => f.path).filter(Boolean);
  if (paths.length) await sb.storage.from(cfg.STORAGE_BUCKET || "prints").remove(paths);
  await sb.from("orders").update({ status: "done", files: [] }).eq("id", activeOrder.id);
  document.getElementById("printModal").classList.add("hidden");
  loadOrders();
});

sb.auth.onAuthStateChange(async (_evt, session) => {
  currentUser = session?.user || null;
  document.getElementById("authStatus").textContent = currentUser ? `Signed in: ${currentUser.email}` : "Not signed in (Sign in to manage orders)";
  document.getElementById("logoutBtn").classList.toggle("hidden", !currentUser);
  if (currentUser) {
    await ensureShop(currentUser);
    await loadOrders();
  }
});

renderAllCanvases();
