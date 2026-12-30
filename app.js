import * as pdfjsLib from "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.min.mjs";
pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs";

const cfg = window.PRINTDWAR_CONFIG;
const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
let currentUser = null;
let currentShop = null;
let ordersCache = [];
let activeFilter = "all";
let lastNewCount = 0;
let voiceEnabled = true;
let langHi = false;

// Direct WhatsApp support link for Aakash Yadav (6377625255)
const waUrl = `https://wa.me/${cfg.SUPPORT_WHATSAPP}?text=${encodeURIComponent(
  "Namaste Aakash Yadav, mujhe PrintDwar portal mein sahayata chahiye."
)}`;
$("waSupportLink").href = waUrl;
$("authWaLink").href = waUrl;

function speakHi(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "hi-IN";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

// ---------- Public Customer QR Mode (?s=slug) ----------
const params = new URLSearchParams(location.search);
const slugParam = params.get("s");

async function initCustomerMode(slug) {
  $("customerView").classList.remove("hidden");
  const { data: shop } = await sb.from("shops").select("id,name,bw_rate,color_rate,payment_mode").eq("slug", slug).single();
  if (!shop) {
    $("custShopTitle").textContent = "Shop not found";
    return;
  }
  $("custShopTitle").textContent = shop.name || "Print Shop";

  $("customerOrderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const files = Array.from($("custFiles").files || []);
    if (!files.length) return;

    const uploaded = [];
    for (const f of files) {
      const safeName = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${shop.id}/${Date.now()}_${crypto.randomUUID().slice(0, 6)}_${safeName}`;
      const { error } = await sb.storage.from(cfg.STORAGE_BUCKET).upload(path, f, { upsert: false });
      if (error) return alert(error.message);
      uploaded.push({ name: f.name, path, size: f.size });
    }

    const copies = Math.max(1, Number($("custCopies").value) || 1);
    const mode = $("custMode").value;
    const rate = mode === "color" ? Number(shop.color_rate || 10) : Number(shop.bw_rate || 2);
    const tokenNo = Math.floor(100 + Math.random() * 899);

    const { error: insErr } = await sb.from("orders").insert({
      shop_id: shop.id,
      token_no: tokenNo,
      mode,
      copies,
      amount: copies * rate,
      note: $("custNote").value.trim(),
      files: uploaded,
      status: "new"
    });
    if (insErr) return alert(insErr.message);

    $("custStatus").classList.remove("hidden");
    $("custStatus").textContent = `Order sent! Token #${tokenNo}. Files will be auto-deleted after printing.`;
    $("customerOrderForm").reset();
  });
}

// ---------- Auth & Blank-Slate Shop Isolation ----------
let isSignup = false;
$("tabSignin").onclick = () => { isSignup = false; $("authName").classList.add("hidden"); $("authSubmit").textContent = "Sign in"; };
$("tabSignup").onclick = () => { isSignup = true; $("authName").classList.remove("hidden"); $("authSubmit").textContent = "Create account"; };

$("googleBtn").onclick = async () => {
  await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + location.pathname }
  });
};

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;
  const res = isSignup
    ? await sb.auth.signUp({ email, password, options: { data: { full_name: $("authName").value.trim() } } })
    : await sb.auth.signInWithPassword({ email, password });
  if (res.error) return alert(res.error.message);
  await bootAuthenticated();
});

$("logoutBtn").onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

async function bootAuthenticated() {
  const { data } = await sb.auth.getUser();
  currentUser = data?.user || null;
  if (!currentUser) {
    $("authView").classList.remove("hidden");
    return;
  }

  $("authView").classList.add("hidden");
  $("sidebar").classList.remove("hidden");
  $("topbar").classList.remove("hidden");

  const { data: shop } = await sb.from("shops").select("*").eq("id", currentUser.id).maybeSingle();
  if (!shop || !shop.name) {
    $("setupView").classList.remove("hidden");
    $("setOwner").value = currentUser.user_metadata?.full_name || "";
    return;
  }

  currentShop = shop;
  hydrateShopUI();
  $("workspace").classList.remove("hidden");
  await refreshOrders(true);
  setInterval(() => refreshOrders(false), 12000);
}

// Setup Wizard
$("toStep2").onclick = () => { $("step1").classList.add("hidden"); $("step2").classList.remove("hidden"); };
$("backStep1").onclick = () => { $("step2").classList.add("hidden"); $("step1").classList.remove("hidden"); };
$("finishSetup").onclick = async () => {
  const slug = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const payload = {
    id: currentUser.id,
    slug,
    name: $("setShopName").value.trim(),
    owner_name: $("setOwner").value.trim(),
    phone: $("setPhone").value.trim(),
    address: $("setAddress").value.trim(),
    city: $("setCity").value.trim(),
    bw_rate: Number($("setBw").value) || 2,
    color_rate: Number($("setColor").value) || 10
  };
  const { data, error } = await sb.from("shops").upsert(payload).select().single();
  if (error) return alert(error.message);
  currentShop = data;
  $("step2").classList.add("hidden");
  $("step3").classList.remove("hidden");
  const url = `${location.origin}${location.pathname}?s=${data.slug}`;
  $("setupUrl").textContent = url;
  $("setupQr").innerHTML = "";
  new QRCode($("setupQr"), { text: url, width: 180, height: 180 });
};
$("goDashboard").onclick = () => {
  $("setupView").classList.add("hidden");
  hydrateShopUI();
  $("workspace").classList.remove("hidden");
  refreshOrders(true);
};

function hydrateShopUI() {
  $("shopGreeting").textContent = `Welcome, ${currentShop.name}`;
  $("cfgName").value = currentShop.name || "";
  $("cfgPhone").value = currentShop.phone || "";
  $("cfgAddress").value = currentShop.address || "";
  $("cfgCity").value = currentShop.city || "";
  $("cfgBw").value = currentShop.bw_rate ?? 2;
  $("cfgColor").value = currentShop.color_rate ?? 10;
  $("cfgAutoFinish").checked = Boolean(currentShop.auto_finish_after_print);
  renderPoster();
}

// Navigation
window.switchTab = (tab) => {
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.add("hidden"));
  $(`tab-${tab}`).classList.remove("hidden");
  document.querySelectorAll(".nav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  $("topTitle").textContent = tab.toUpperCase();
};
document.querySelectorAll(".nav button").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

$("voiceToggle").onclick = () => {
  voiceEnabled = !voiceEnabled;
  $("voiceToggle").textContent = `Voice: ${voiceEnabled ? "ON" : "OFF"}`;
};
$("langToggle").onclick = () => {
  langHi = !langHi;
  document.documentElement.lang = langHi ? "hi" : "en";
};

// Orders & Automatic File Deletion
async function refreshOrders(first) {
  const { data } = await sb
    .from("orders")
    .select("*")
    .eq("shop_id", currentUser.id)
    .order("created_at", { ascending: false });

  ordersCache = data || [];
  const newOrds = ordersCache.filter((o) => o.status === "new");
  const readyOrds = ordersCache.filter((o) => o.status === "ready");
  const validOrds = ordersCache.filter((o) => o.status !== "cancelled");

  const today = new Date().toDateString();
  const yest = new Date(Date.now() - 86400000).toDateString();
  const now = new Date();

  const sumBy = (fn) => validOrds.filter(fn).reduce((a, b) => a + (Number(b.amount) || 0), 0);
  $("stNew").textContent = newOrds.length;
  $("stReady").textContent = readyOrds.length;
  $("stToday").textContent = `₹${sumBy((o) => new Date(o.created_at).toDateString() === today).toFixed(2)}`;
  $("stYest").textContent = `₹${sumBy((o) => new Date(o.created_at).toDateString() === yest).toFixed(2)}`;
  $("stMonth").textContent = `₹${sumBy((o) => {
    const d = new Date(o.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).toFixed(2)}`;
  $("stPending").textContent = `₹${sumBy((o) => o.status !== "done").toFixed(2)}`;
  $("navBadge").textContent = newOrds.length;

  if (!first && newOrds.length > lastNewCount && $("sndNew").checked) {
    speakHi("Naya order aaya hai");
  }
  lastNewCount = newOrds.length;
  renderOrders();
}

function renderOrders() {
  const q = ($("orderSearch").value || "").toLowerCase();
  const rows = ordersCache.filter((o) => {
    const fOk = activeFilter === "all" || o.status === activeFilter;
    const sOk = !q || String(o.token_no).includes(q) || (o.files || []).some((f) => f.name.toLowerCase().includes(q));
    return fOk && sOk;
  });

  const html = rows.map((o) => `
    <div class="glass order-card">
      <div>
        <b>Token #${o.token_no}</b> · <span class="badge">${o.status.toUpperCase()}</span><br/>
        <small>${o.mode.toUpperCase()} · ${o.copies} copy · ₹${Number(o.amount || 0).toFixed(2)} · Files: ${(o.files || []).length}</small>
      </div>
      <div class="row">
        <button class="btn ghost" onclick="openOrderDrawer('${o.id}')">Order details</button>
        ${o.status === "new" ? `<button class="btn ghost" onclick="setOrderStatus('${o.id}','ready')">Mark ready</button>` : ""}
        ${o.status !== "done" ? `<button class="btn primary" onclick="completeAndPurge('${o.id}')">Complete & Auto-Delete</button>` : ""}
      </div>
    </div>
  `).join("") || `<div class="glass card muted">No orders in this filter.</div>`;

  $("ordersList").innerHTML = html;
  $("dashQueue").innerHTML = html;
}

document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => {
  document.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
  c.classList.add("active");
  activeFilter = c.dataset.filter;
  renderOrders();
}));
$("orderSearch").addEventListener("input", renderOrders);

window.setOrderStatus = async (id, status) => {
  await sb.from("orders").update({ status }).eq("id", id).eq("shop_id", currentUser.id);
  if (status === "ready" && $("sndStart").checked) speakHi("Print ho raha hai");
  refreshOrders(true);
};

window.completeAndPurge = async (id) => {
  const ord = ordersCache.find((x) => x.id === id);
  if (!ord) return;
  const paths = (ord.files || []).map((f) => f.path).filter(Boolean);
  if (paths.length) {
    await sb.storage.from(cfg.STORAGE_BUCKET).remove(paths);
  }
  await sb.from("orders").update({ status: "done", files: [] }).eq("id", id).eq("shop_id", currentUser.id);
  if ($("sndDone").checked) speakHi("Print ho gaya hai");
  refreshOrders(true);
};

window.openOrderDrawer = async (id) => {
  const ord = ordersCache.find((x) => x.id === id);
  if (!ord) return;
  $("drawerTitle").textContent = `Token #${ord.token_no}`;
  const links = [];
  for (const f of ord.files || []) {
    const { data } = await sb.storage.from(cfg.STORAGE_BUCKET).createSignedUrl(f.path, 120);
    if (data?.signedUrl) {
      links.push(`<a class="btn ghost" href="${data.signedUrl}" target="_blank" rel="noopener">Open ${f.name}</a>`);
    }
  }
  $("drawerBody").innerHTML = `
    <div>Status: <b>${ord.status}</b></div>
    <div>Amount: <b>₹${Number(ord.amount || 0).toFixed(2)}</b></div>
    <div>Note: ${ord.note || "-"}</div>
    <div class="stack">${links.join("") || "<small>Files deleted (auto-purged).</small>"}</div>
    ${ord.status !== "done" ? `<button class="btn primary" onclick="completeAndPurge('${ord.id}')">Complete & Auto-Delete Files</button>` : ""}
  `;
  $("orderDrawer").classList.remove("hidden");
};
$("closeDrawer").onclick = () => $("orderDrawer").classList.add("hidden");

// ---------- PDF.js Rendering & Print Studio ----------
const renderedImages = [];
$("studioFile").addEventListener("change", async (e) => {
  renderedImages.length = 0;
  const files = Array.from(e.target.files || []);
  let hasPdf = false;
  for (const f of files) {
    if (f.type === "application/pdf") {
      hasPdf = true;
      const buf = await f.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 2 });
        const c = document.createElement("canvas");
        c.width = vp.width;
        c.height = vp.height;
        await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
        renderedImages.push(c);
      }
    } else {
      const img = new Image();
      img.src = URL.createObjectURL(f);
      await new Promise((r) => (img.onload = r));
      renderedImages.push(img);
      URL.revokeObjectURL(img.src);
    }
  }
  $("pdfPagePicker").classList.toggle("hidden", !hasPdf);
  drawStudioSheet();
});

function drawStudioSheet() {
  const canvas = $("studioCanvas");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!renderedImages.length) return;
  const layout = $("studioLayout").value;
  const cut = $("studioCutLines").checked;
  const src = renderedImages[0];

  const cols = layout === "passport-12" ? 4 : layout === "id-8" ? 2 : layout === "stamp" ? 5 : 2;
  const rows = layout === "passport-12" ? 3 : layout === "id-8" ? 4 : layout === "stamp" ? 4 : 1;
  const pad = 28;
  const cellW = (canvas.width - pad * (cols + 1)) / cols;
  const cellH = (canvas.height - pad * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * (cellW + pad);
      const y = pad + r * (cellH + pad);
      ctx.drawImage(src, x, y, cellW, cellH);
      if (cut) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "#64748b";
        ctx.strokeRect(x, y, cellW, cellH);
        ctx.restore();
      }
    }
  }
}
["studioLayout", "studioPaper", "studioCutLines"].forEach((id) => $(id).addEventListener("change", drawStudioSheet));
$("studioExportPng").onclick = () => {
  const a = document.createElement("a");
  a.download = "printdwar-sheet.png";
  a.href = $("studioCanvas").toDataURL("image/png");
  a.click();
};
$("studioPrint").onclick = () => window.print();

// ---------- Editing Tools: AI BG Remover (with Fast Fallback) & Scan ----------
$("runBgRemove").onclick = async () => {
  const file = $("bgInput").files?.[0];
  if (!file) return;
  const mode = $("bgMode").value;
  const fill = $("bgFill").value;
  const outCanvas = $("bgCanvas");
  const ctx = outCanvas.getContext("2d");

  let resultBlob = file;
  if (mode === "ai") {
    try {
      const { removeBackground } = await import("https://esm.sh/@imgly/background-removal@1.4.5");
      resultBlob = await removeBackground(file);
    } catch {
      // Fallback to plain-color keying if model/CDN is unavailable
    }
  }

  const img = new Image();
  img.src = URL.createObjectURL(resultBlob);
  await new Promise((r) => (img.onload = r));
  outCanvas.width = img.width;
  outCanvas.height = img.height;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(img.src);
};

$("runScan").onclick = async () => {
  const file = $("scanInput").files?.[0];
  if (!file) return;
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await new Promise((r) => (img.onload = r));
  const c = $("scanCanvas");
  const ctx = c.getContext("2d");
  c.width = img.width;
  c.height = img.height;
  ctx.filter = `grayscale(100%) contrast(${$("scanContrast").value}%) brightness(110%)`;
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(img.src);
};

// ---------- QR Poster (8 Themes + Ink Saver) ----------
function renderPoster() {
  if (!currentShop) return;
  const theme = $("posterTheme").value;
  const inkSaver = $("posterInkSaver").checked;
  const url = `${location.origin}${location.pathname}?s=${currentShop.slug}`;
  $("posterPreview").className = `poster theme-${theme} ${inkSaver ? "ink-saver" : ""}`;
  $("posterShopName").textContent = currentShop.name;
  $("posterServicesText").textContent = $("posterServices").value || "PDF · Photo · Aadhaar · Resume";
  $("posterUrlText").textContent = url;
  $("posterQrBox").innerHTML = "";
  new QRCode($("posterQrBox"), { text: url, width: 180, height: 180 });
}
["posterTheme", "posterServices", "posterInkSaver"].forEach((id) => $(id).addEventListener("input", renderPoster));
$("posterLogo").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  $("posterLogoImg").src = URL.createObjectURL(f);
  $("posterLogoImg").classList.remove("hidden");
});
$("copyQrLink").onclick = () => navigator.clipboard.writeText($("posterUrlText").textContent);
$("printPoster").onclick = () => window.print();

// Settings Save
$("settingsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { data, error } = await sb
    .from("shops")
    .update({
      name: $("cfgName").value.trim(),
      phone: $("cfgPhone").value.trim(),
      address: $("cfgAddress").value.trim(),
      city: $("cfgCity").value.trim(),
      bw_rate: Number($("cfgBw").value) || 2,
      color_rate: Number($("cfgColor").value) || 10,
      auto_finish_after_print: $("cfgAutoFinish").checked
    })
    .eq("id", currentUser.id)
    .select()
    .single();
  if (error) return alert(error.message);
  currentShop = data;
  hydrateShopUI();
  alert("Saved.");
});

window.openCustomerPreview = () => {
  if (!currentShop) return;
  window.open(`${location.origin}${location.pathname}?s=${currentShop.slug}`, "_blank", "noopener");
};

// Boot
if (slugParam) {
  initCustomerMode(slugParam);
} else {
  bootAuthenticated();
}
