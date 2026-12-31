/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Shop Owner Panel Controller (shop.js)
   v3.0 Free Pro Edition:
   - Real Login Auth Gate (redirects to login.html if not logged in)
   - Live Order Alert Banner + Auto-Unlocked Chime + 2.5s Local/Cloud Polling
   - Blank Defaults for New Shopkeepers + Optional Firebase RTDB Cloud Sync
   - 100% Free Forever (No Paid Plans / No Trial Countdown)
   - WhatsApp Support: 6377625255
   ========================================================================== */

let currentView = "dashboard";
let orderFilter = "all"; // 'all' | 'new' | 'ready' | 'completed'
let orderSearch = "";
let activeSubTool = null;
let knownOrderIds = new Set();
let pollTimer = null;

const POSTER_THEMES = [
  { id: "signature", name: "Signature", bg: "#FFFFFF", headerBg: "#E85D26", headerText: "#FFFFFF", accent: "#E85D26", text: "#18181B" },
  { id: "midnight", name: "Midnight", bg: "#18181B", headerBg: "#27272A", headerText: "#FFFFFF", accent: "#FB923C", text: "#FFFFFF" },
  { id: "ticket", name: "Counter Ticket", bg: "#FFFBEB", headerBg: "#D97706", headerText: "#FFFFFF", accent: "#B45309", text: "#18181B" },
  { id: "seva", name: "Digital Seva", bg: "#EFF6FF", headerBg: "#1D4ED8", headerText: "#FFFFFF", accent: "#1D4ED8", text: "#0F172A" },
  { id: "wall", name: "Wall Poster", bg: "#FFF5F0", headerBg: "#C2410C", headerText: "#FFFFFF", accent: "#EA580C", text: "#18181B" },
  { id: "studio", name: "Studio", bg: "#FAF5FF", headerBg: "#7E22CE", headerText: "#FFFFFF", accent: "#7E22CE", text: "#1E1B4B" },
  { id: "phone", name: "Phone to Print", bg: "#F0FDF4", headerBg: "#15803D", headerText: "#FFFFFF", accent: "#15803D", text: "#14532D" },
  { id: "campus", name: "Campus", bg: "#F8FAFC", headerBg: "#0F172A", headerText: "#F8FAFC", accent: "#0284C7", text: "#0F172A" }
];

let qrCustom = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.QR_CUSTOM) || "null") || {
      theme: "signature",
      language: "en",
      paper: "A4",
      landscape: false,
      inkSaver: false,
      contact: "",
      instructions: "No WhatsApp needed. Scan, upload PDF/photo & tell your Token number."
    };
  } catch {
    return { theme: "signature", language: "en", paper: "A4", landscape: false, inkSaver: false, contact: "", instructions: "" };
  }
})();

/* ---------- Helper: Build Customer QR URL with shopId & optional Cloud DB ---------- */
function getCustomerUrl() {
  const shop = Store.getShop();
  const url = new URL("customer.html", location.href);
  url.searchParams.set("shopId", shop.id);
  if (shop.name) url.searchParams.set("shop", shop.name);
  const dbUrl = Store.getCloudDbUrl(shop.id);
  if (dbUrl) url.searchParams.set("db", dbUrl);
  return url.href;
}

function openCustomerLink() {
  window.open(getCustomerUrl(), "_blank");
}

/* ---------- Init, Auth Gate & Real-Time Polling ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Enforce Real Login Gate — redirect to login.html if not logged in
  const session = Store.getSession();
  if (!session || !session.shopId) {
    location.replace("login.html");
    return;
  }

  // Record existing orders so we only chime on genuinely NEW incoming orders
  Store.getOrders().forEach(o => knownOrderIds.add(o.id));

  updateHeaderShopInfo();
  updateBadgesAndNotifs();

  const urlView = new URLSearchParams(location.search).get("view");
  navigateTo(urlView || "dashboard");

  // Listen for instant BroadcastChannel / localStorage events (same device/browser)
  Store.onEvent((evt) => {
    const activeId = Store.getActiveShopId();
    if (evt.type === "NEW_ORDER") {
      const order = evt.payload?.order || evt.payload;
      const evtShopId = evt.payload?.shopId;
      if (evtShopId && evtShopId !== activeId) return;
      if (order && order.id && !knownOrderIds.has(order.id)) {
        knownOrderIds.add(order.id);
        handleIncomingOrderAlert(order);
      }
      updateBadgesAndNotifs();
      if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
    } else if (evt.type === "ORDERS_UPDATED" || evt.type === "ORDER_STATUS_CHANGED") {
      checkIncomingOrders(false);
    } else if (evt.type === "SHOP_UPDATED") {
      updateHeaderShopInfo();
    }
  });

  // PRIVATE FIREBASE MODE (100% isolated real-time orders + auto-delete 24h)
  if (FirebaseBackend.isConfigured()) {
    FirebaseBackend.waitForAuthUser().then((user) => {
      if (!user) {
        Store.logout();
        location.replace("login.html");
        return;
      }
      const uid = user.uid;
      FirebaseBackend.loadShopProfile(uid).then((prof) => {
        if (prof) {
          localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + uid, JSON.stringify({ ...DEFAULT_EMPTY_SHOP, ...prof, id: uid }));
          updateHeaderShopInfo();
          if (currentView === "settings" || currentView === "dashboard" || currentView === "qr") renderCurrentView();
        }
      });
      FirebaseBackend.cleanupExpiredOrders(uid, Store.getShop(uid).autoDeleteHours || 24);
      FirebaseBackend.listenShopOrders(uid, {
        onConnChange: (st) => {
          const b = document.getElementById("liveConnBadge");
          if (!b) return;
          if (st === "online") { b.className = "badge badge-green"; b.textContent = "🔒 Private Live"; }
          else { b.className = "badge badge-orange"; b.textContent = "🟡 Connecting..."; }
        },
        onOrder: (remoteOrder) => {
          if (!remoteOrder || !remoteOrder.id) return;
          const res = Store.upsertRemoteOrder(remoteOrder, uid);
          if (res.isNew && !knownOrderIds.has(res.order.id)) {
            knownOrderIds.add(res.order.id);
            if (res.order.status === "new") handleIncomingOrderAlert(res.order);
          }
          updateBadgesAndNotifs();
          if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
        }
      });
    });
  } else {
  // Zero-Config Built-In Live Relay (works across Chrome <-> Samsung Internet & Phone <-> PC!)
  LiveRelay.connect(session.shopId, "shop", {
    onConnChange: (st) => {
      const b = document.getElementById("liveConnBadge");
      if (!b) return;
      if (st === "online") { b.className = "badge badge-green"; b.textContent = "🟢 Live"; }
      else if (st === "connecting") { b.className = "badge badge-orange"; b.textContent = "🟡 Connecting..."; }
      else { b.className = "badge badge-gray"; b.textContent = "⚪ Local"; }
    },
    onOrder: (remoteOrder) => {
      if (!remoteOrder || !remoteOrder.id) return;
      const res = Store.upsertRemoteOrder(remoteOrder, session.shopId);
      if (res.isNew && !knownOrderIds.has(res.order.id)) {
        knownOrderIds.add(res.order.id);
        if (res.order.status === "new") handleIncomingOrderAlert(res.order);
      }
      updateBadgesAndNotifs();
      if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
    },
    onPreview: (orderId, previewDataUrl) => {
      Store.attachOrderPreview(orderId, previewDataUrl, session.shopId);
      if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
    },
    onStatus: (stObj) => {
      if (stObj && stObj.id && stObj.status) {
        Store.updateOrderStatus(stObj.id, stObj.status, session.shopId, true);
        updateBadgesAndNotifs();
        if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
      }
    }
  });
  }

  // Sync existing local account/profile to cloud & pull latest updates from other devices
  if (!FirebaseBackend.isConfigured()) Store.pullCloudProfileIfNewer().then((updated) => {
    if (updated) {
      updateHeaderShopInfo();
      if (currentView === "settings" || currentView === "dashboard" || currentView === "qr") renderCurrentView();
    } else {
      Store.syncCurrentAccountToCloud().catch(() => {});
    }
  }).catch(() => {});

    // 2.5-second polling for Local & Optional Firebase Cloud Sync
  pollTimer = setInterval(() => checkIncomingOrders(true), 2500);
  checkIncomingOrders(true);

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown")) closeAllDropdowns();
  });
});

async function checkIncomingOrders(includeCloud = true) {
  const activeId = Store.getActiveShopId();
  if (includeCloud && typeof LiveRelay !== "undefined" && LiveRelay.forceSync) {
    LiveRelay.forceSync();
  }
  let newlyFound = [];

  if (includeCloud && Store.getCloudDbUrl(activeId)) {
    const cloudRes = await Store.syncCloudOrders(activeId);
    if (cloudRes && Array.isArray(cloudRes.all)) {
      cloudRes.all.forEach(o => {
        if (!knownOrderIds.has(o.id)) {
          knownOrderIds.add(o.id);
          if (o.status === "new") newlyFound.push(o);
        }
      });
    }
  } else {
    Store.getOrders(activeId).forEach(o => {
      if (!knownOrderIds.has(o.id)) {
        knownOrderIds.add(o.id);
        if (o.status === "new") newlyFound.push(o);
      }
    });
  }

  if (newlyFound.length > 0) {
    handleIncomingOrderAlert(newlyFound[0]);
    updateBadgesAndNotifs();
    if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
  }
}

function handleIncomingOrderAlert(order) {
  const shop = Store.getShop();
  if (shop.soundEnabled) Store.playOrderChime();

  const banner = document.getElementById("liveOrderAlertBanner");
  const txt = document.getElementById("liveOrderAlertText");
  if (banner && txt) {
    txt.textContent = `🔔 New Print Order! Token #${order.token} — ${order.fileName} (${order.colorMode})`;
    banner.classList.remove("hidden");
    banner.style.display = "flex";
  }

  showToast(`🔔 New Order! Token #${order.token} — ${order.fileName}`, "success");
}

function dismissAlertBanner() {
  const banner = document.getElementById("liveOrderAlertBanner");
  if (banner) {
    banner.classList.add("hidden");
    banner.style.display = "none";
  }
}

function testOrderAlertSound() {
  Store.playOrderChime();
  showToast("🔊 Notification sound ON & working! Naya order aane par yahi bell bajegi.", "success");
}

function logoutShop() {
  if (pollTimer) clearInterval(pollTimer);
  Store.logout();
  location.href = "login.html";
}

function updateHeaderShopInfo() {
  const shop = Store.getShop();
  const sess = Store.getSession();
  const displayName = shop.name || sess?.name || "My Shop";
  const initial = displayName.charAt(0).toUpperCase();

  document.getElementById("shopAvatarInitial").textContent = initial;
  document.getElementById("topbarShopName").textContent = displayName;
  document.getElementById("menuShopName").textContent = displayName;
  const emailEl = document.getElementById("menuShopEmail");
  if (emailEl) emailEl.textContent = shop.email || sess?.email || "";

  const soundLbl = document.getElementById("soundStatusLabel");
  if (soundLbl) {
    soundLbl.textContent = shop.soundEnabled ? "ON" : "OFF";
    soundLbl.style.color = shop.soundEnabled ? "var(--success)" : "var(--text-muted)";
  }
  const soundBtn = document.getElementById("soundQuickBtn");
  if (soundBtn) {
    soundBtn.textContent = shop.soundEnabled ? "🔊 Sound ON" : "🔇 Sound OFF";
  }
  document.getElementById("topbarSub").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function updateBadgesAndNotifs() {
  const orders = Store.getOrders();
  const activeCount = orders.filter(o => o.status === "new" || o.status === "ready").length;
  const badge = document.getElementById("sidebarOrderBadge");
  if (activeCount > 0) {
    badge.textContent = activeCount;
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }

  const notifs = Store.getNotifications();
  const unread = notifs.filter(n => !n.read).length;
  document.getElementById("notifDot").classList.toggle("hidden", unread === 0);
  const notifList = document.getElementById("notifList");
  if (notifs.length === 0) {
    notifList.innerHTML = `<div class="text-xs text-muted text-center" style="padding:14px;">No new notifications</div>`;
  } else {
    notifList.innerHTML = notifs.map(n => `
      <div style="padding:8px 10px;border-bottom:1px solid var(--bg-subtle);background:${n.read ? '#fff' : '#FFF7ED'};cursor:pointer;" onclick="navigateTo('orders');closeAllDropdowns();">
        <div class="text-xs font-semibold">${n.text}</div>
        <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">${formatTimeAgo(n.time)}</div>
      </div>
    `).join("");
  }
}

function markAllNotifsRead() {
  Store.markAllNotificationsRead();
  updateBadgesAndNotifs();
}

function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
}

function toggleDropdown(id) {
  const el = document.getElementById(id);
  const wasHidden = el.classList.contains("hidden");
  closeAllDropdowns();
  if (wasHidden) el.classList.remove("hidden");
}

function closeAllDropdowns() {
  document.querySelectorAll(".dropdown-menu").forEach(m => m.classList.add("hidden"));
}

function toggleOrderSound() {
  const shop = Store.getShop();
  const next = !shop.soundEnabled;
  Store.saveShop({ soundEnabled: next });
  updateHeaderShopInfo();
  if (next) Store.playOrderChime();
  showToast(`Order alert sound turned ${next ? "ON" : "OFF"}`);
}

/* ---------- Navigation Router ---------- */
function navigateTo(view, subTool = null) {
  currentView = view;
  activeSubTool = subTool;
  document.querySelectorAll(".sidebar-nav .nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  document.getElementById("sidebar").classList.remove("open");

  const titles = {
    dashboard: "Dashboard",
    orders: "Print Orders",
    studio: "Print Studio",
    tools: subTool ? getSubToolTitle(subTool) : "Editing Tools",
    qr: "Shop QR Code",
    settings: "Shop Settings",
    guides: "Guides & Printer Setup"
  };
  document.getElementById("topbarTitle").textContent = titles[view] || "Dashboard";
  renderCurrentView();
}

function getSubToolTitle(sub) {
  const map = {
    autocrop: "Auto Crop & Scan",
    bgremove: "Background Remover",
    templates: "Ready Templates",
    biodata: "Marriage Biodata Maker",
    resume: "Resume / CV Maker",
    letters: "Application Letters",
    card: "Invitation & Shaadi Card",
    notice: "Shop Notice & Project Front Page"
  };
  return map[sub] || "Editing Tools";
}

function renderCurrentView() {
  const container = document.getElementById("mainContent");
  switch (currentView) {
    case "dashboard": renderDashboard(container); break;
    case "orders": renderOrdersView(container); break;
    case "studio": PrintStudio.render(container); break;
    case "tools":
      if (activeSubTool === "autocrop") EditingTools.renderAutoCrop(container);
      else if (activeSubTool === "bgremove") EditingTools.renderBgRemover(container);
      else if (activeSubTool === "templates") ReadyTemplates.renderHub(container);
      else if (activeSubTool === "biodata") ReadyTemplates.renderBiodata(container);
      else if (activeSubTool === "resume") ReadyTemplates.renderResume(container);
      else if (activeSubTool === "letters") ReadyTemplates.renderLetters(container);
      else if (activeSubTool === "card") ReadyTemplates.renderCards(container);
      else if (activeSubTool === "notice") ReadyTemplates.renderNotice(container);
      else EditingTools.renderHub(container);
      break;
    case "qr": renderQrStudio(container); break;
    case "settings": renderSettingsView(container); break;
    case "guides": renderGuidesView(container); break;
    default: renderDashboard(container);
  }
}

/* ==========================================================================
   1. DASHBOARD VIEW
   ========================================================================== */
function renderDashboard(el) {
  const shop = Store.getShop();
  const orders = Store.getOrders();
  const newCount = orders.filter(o => o.status === "new").length;
  const readyCount = orders.filter(o => o.status === "ready").length;
  const completedToday = orders.filter(o => o.status === "completed").reduce((s, o) => s + (o.amount || 0), 0);
  const pendingAmt = orders.filter(o => o.status !== "completed").reduce((s, o) => s + (o.amount || 0), 0);
  const cloudConnected = Boolean(Store.getCloudDbUrl(shop.id));

  const hr = new Date().getHours();
  const greeting = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  const ownerTitle = shop.owner || shop.name || "Shop Owner";

  el.innerHTML = `
    <div class="flex justify-between items-center mb-3" style="flex-wrap:wrap;gap:10px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:800;">${greeting}, ${ownerTitle}!</h1>
        <p class="text-xs text-muted" style="margin:3px 0 0;">
          ${cloudConnected
            ? "☁️ Live Cloud Sync Active — Alag-alag phone se bheje gaye orders yahan live dikhenge."
            : "🟢 Live Relay Active — Alag-alag phone ya browser se aane wale orders turant sound ke saath yahan dikhenge!"}
        </p>
      </div>
      <div class="flex gap-2" style="flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" onclick="openCustomerLink()">📱 Test Customer QR</button>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('qr')">View my QR</button>
      </div>
    </div>

    <!-- Top 2 Big Status Cards -->
    <div class="kpi-large-grid">
      <div class="kpi-large-card" onclick="orderFilter='new';navigateTo('orders')">
        <div>
          <div class="text-xs font-semibold text-muted">New Orders</div>
          <div class="kpi-num" style="color:${newCount > 0 ? 'var(--primary)' : 'var(--text)'};">${newCount}</div>
        </div>
        <span style="font-size:28px;">📥</span>
      </div>
      <div class="kpi-large-card" onclick="orderFilter='ready';navigateTo('orders')">
        <div>
          <div class="text-xs font-semibold text-muted">Ready for Pickup</div>
          <div class="kpi-num" style="color:#2563EB;">${readyCount}</div>
        </div>
        <span style="font-size:28px;">✅</span>
      </div>
    </div>

    <!-- 4 Dark Revenue Cards -->
    <div class="rev-grid">
      <div class="rev-card">
        <div class="rev-label">Today's earnings</div>
        <div class="rev-val">₹${completedToday.toFixed(2)}</div>
      </div>
      <div class="rev-card">
        <div class="rev-label">Total orders</div>
        <div class="rev-val">${orders.length}</div>
      </div>
      <div class="rev-card">
        <div class="rev-label">This month</div>
        <div class="rev-val">₹${completedToday.toFixed(2)}</div>
      </div>
      <div class="rev-card rev-orange">
        <div class="rev-label" style="color:#FDBA8C;">Pending payments</div>
        <div class="rev-val">₹${pendingAmt.toFixed(2)}</div>
      </div>
    </div>

    <!-- Cloud Sync / Quick Setup Strip -->
    <div class="setup-bar-card">
      <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:8px;">
        <div>
          <span class="font-bold text-sm">${cloudConnected ? "☁️ Cross-Device Live Sync ON" : "⚡ Setup Live Orders Across Devices"}</span>
          <span class="badge ${cloudConnected ? 'badge-green' : 'badge-orange'}" style="margin-left:8px;">${cloudConnected ? 'Connected' : 'Optional'}</span>
          <div class="text-xs text-muted mt-1">
            ${cloudConnected
              ? "Customer apne phone se QR scan karke file bhejega to aapke PC/Phone par turant sound ke saath dikhega."
              : "Built-in Live Relay ON hai — alag phone/browser se QR scan karne par order turant aayega. (Private backup ke liye optional Firebase URL Settings mein jod sakte hain.)"}
          </div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-outline btn-sm" onclick="navigateTo('settings')">⚙️ Shop Settings</button>
          <button class="btn btn-primary btn-sm" onclick="navigateTo('qr')">📥 My Free QR Poster</button>
        </div>
      </div>
    </div>

    <!-- Print Order Queue Preview -->
    <div class="card card-pad mb-3">
      <div class="flex justify-between items-center mb-3">
        <h3 style="margin:0;font-size:16px;font-weight:800;">Print order queue</h3>
        <button class="btn btn-ghost btn-sm" style="color:var(--primary);" onclick="navigateTo('orders')">View All Orders →</button>
      </div>
      ${orders.length === 0 ? `
        <div class="text-center" style="padding:32px 16px;background:var(--bg);border-radius:10px;border:1px dashed var(--border-strong);">
          <div style="font-size:32px;">📭</div>
          <div class="font-bold text-sm mt-2">Abhi koi print order nahi aaya hai</div>
          <p class="text-xs text-muted mt-1">Customer ko apna Shop QR scan karwayein, ya <strong>Test Customer QR</strong> par click karke live test karein.</p>
          <button class="btn btn-primary btn-sm mt-2" onclick="openCustomerLink()">📱 Test Customer QR</button>
        </div>
      ` : `
        <div class="flex-col gap-2">
          ${orders.slice(0, 5).map(o => `
            <div class="flex items-center justify-between" style="padding:11px 14px;border:1px solid var(--border);border-radius:10px;cursor:pointer;background:${o.status==='new'?'#FFFBF7':'#fff'};" onclick="openOrderDrawer('${o.id}')">
              <div class="flex items-center gap-3">
                <span class="token-pill">Token ${o.token}</span>
                <div>
                  <div class="font-bold text-sm">${o.fileName}</div>
                  <div class="text-xs text-muted">${o.summary} · ${o.colorMode} · ${formatFullDateTime(o.createdAt)}</div>
                  ${o.tag ? `<span class="badge badge-green mt-1" style="font-size:10.5px;">${o.tag}</span>` : ""}
                </div>
              </div>
              <div class="flex items-center gap-2">
                ${renderStatusPill(o.status)}
                <span class="font-bold text-sm">${o.isFree ? "Free" : "₹" + o.amount}</span>
                <span class="text-muted">›</span>
              </div>
            </div>
          `).join("")}
        </div>
      `}
    </div>

    <!-- Quick Actions -->
    <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;">Quick actions</h3>
    <div class="grid-3">
      <div class="card card-pad" style="cursor:pointer;" onclick="navigateTo('studio')">
        <div style="font-size:22px;">🎨</div>
        <div class="font-bold text-sm mt-2">Print Studio</div>
        <div class="text-xs text-muted mt-1">Create passport photos (6–36 copies) &amp; A4 ID layouts.</div>
      </div>
      <div class="card card-pad" style="cursor:pointer;" onclick="navigateTo('qr')">
        <div style="font-size:22px;">📱</div>
        <div class="font-bold text-sm mt-2">Shop QR Poster</div>
        <div class="text-xs text-muted mt-1">Customize 8 poster themes &amp; download printable A4 PDF.</div>
      </div>
      <div class="card card-pad" style="cursor:pointer;" onclick="navigateTo('tools')">
        <div style="font-size:22px;">✨</div>
        <div class="font-bold text-sm mt-2">Auto Crop, BG Remover &amp; Templates</div>
        <div class="text-xs text-muted mt-1">Scan docs, remove backgrounds, build Biodata &amp; Resumes.</div>
      </div>
    </div>
  `;
}

function renderStatusPill(status) {
  if (status === "new") return `<span class="badge badge-orange">New order</span>`;
  if (status === "ready") return `<span class="badge badge-blue">Ready</span>`;
  return `<span class="badge badge-green">Completed</span>`;
}

/* ==========================================================================
   2. PRINT ORDERS QUEUE VIEW
   ========================================================================== */
function renderOrdersView(el) {
  const all = Store.getOrders();
  const counts = {
    all: all.length,
    new: all.filter(o => o.status === "new").length,
    ready: all.filter(o => o.status === "ready").length,
    completed: all.filter(o => o.status === "completed").length
  };
  const filtered = all.filter(o => {
    if (orderFilter !== "all" && o.status !== orderFilter) return false;
    if (orderSearch) {
      const q = orderSearch.toLowerCase();
      return String(o.token).includes(q) || o.fileName.toLowerCase().includes(q) || (o.pickupCode || "").toLowerCase().includes(q);
    }
    return true;
  });

  el.innerHTML = `
    <div class="flex justify-between items-center mb-3" style="flex-wrap:wrap;gap:12px;">
      <div class="filter-tabs">
        <button class="filter-tab ${orderFilter==='all'?'active':''}" onclick="orderFilter='all';renderCurrentView()">All orders (${counts.all})</button>
        <button class="filter-tab ${orderFilter==='new'?'active':''}" onclick="orderFilter='new';renderCurrentView()">New (${counts.new})</button>
        <button class="filter-tab ${orderFilter==='ready'?'active':''}" onclick="orderFilter='ready';renderCurrentView()">Ready for Pickup (${counts.ready})</button>
        <button class="filter-tab ${orderFilter==='completed'?'active':''}" onclick="orderFilter='completed';renderCurrentView()">Completed (${counts.completed})</button>
      </div>
      <div class="flex gap-2 items-center" style="flex-wrap:wrap;">
        <input type="text" class="form-control" style="width:200px;padding:7px 12px;" placeholder="Search token # or file..." value="${orderSearch}" oninput="orderSearch=this.value;renderCurrentView()" />
        <button class="btn btn-outline btn-sm" onclick="checkIncomingOrders(true);renderCurrentView();showToast('Queue refreshed!')">🔄 Refresh</button>
        <button class="btn btn-soft btn-sm" onclick="openCustomerLink()">+ Test Order</button>
      </div>
    </div>

    ${filtered.length === 0 ? `
      <div class="card card-pad text-center" style="padding:48px 20px;">
        <div style="font-size:36px;">📭</div>
        <div class="font-bold mt-2">Abhi koi print order nahi hai</div>
        <p class="text-xs text-muted">Customer ko apna Shop QR scan karwayein ya <strong>+ Test Order</strong> par click karke file bhejein.</p>
      </div>
    ` : `
      <div class="order-grid">
        ${filtered.map(o => `
          <div class="order-card status-${o.status}">
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-2">
                <span class="token-pill">Token ${o.token}</span>
                ${renderStatusPill(o.status)}
              </div>
              <span class="text-xs text-muted">${formatTimeAgo(o.createdAt)}</span>
            </div>

            <div class="flex gap-3 items-start">
              <div class="order-file-thumb" onclick="openOrderDrawer('${o.id}')" title="Click to preview">
                ${o.previewDataUrl ? `<img src="${o.previewDataUrl}" alt="preview"/>` : `<span>PDF</span><span style="font-size:9px;font-weight:600;">View</span>`}
              </div>
              <div style="flex:1;min-width:0;">
                <div class="font-bold text-sm" style="word-break:break-word;">${o.summary}</div>
                <div class="text-xs text-muted">${o.colorMode} · ${o.paperSize}</div>
                <div class="text-xs text-muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📄 ${o.fileName}</div>
                ${o.tag ? `<span class="badge badge-green mt-1" style="font-size:10.5px;">${o.tag}</span>` : ""}
              </div>
            </div>

            <div class="flex justify-between items-center" style="padding-top:6px;border-top:1px solid var(--bg-subtle);">
              <span class="font-bold" style="font-size:16px;">${o.isFree ? "Free" : "₹" + o.amount}</span>
              <span class="text-xs text-muted">Code: <strong>${o.pickupCode}</strong></span>
            </div>

            <div class="flex-col gap-2">
              ${o.status === "new" ? `
                <button class="btn btn-primary w-full" onclick="openPrintModal('${o.id}')">🖨️ Print file</button>
              ` : o.status === "ready" ? `
                <button class="btn btn-primary w-full" onclick="confirmCompleteOrder('${o.id}')">✓ Complete order</button>
              ` : ``}

              <div class="flex gap-2">
                ${o.status === "ready" ? `<button class="btn btn-outline btn-sm" style="flex:1;" onclick="openPrintModal('${o.id}')">Print again</button>` : ""}
                <button class="btn btn-outline btn-sm" style="flex:1;" onclick="openOrderDrawer('${o.id}')">Order details</button>
                <div class="dropdown">
                  <button class="btn btn-outline btn-sm" onclick="toggleDropdown('more_${o.id}')">More ▾</button>
                  <div id="more_${o.id}" class="dropdown-menu hidden">
                    <button class="dropdown-item" onclick="downloadOrderFile('${o.id}');closeAllDropdowns();">📥 Download file</button>
                    <button class="dropdown-item" onclick="sendOrderToAutoCrop('${o.id}');closeAllDropdowns();">✂️ Scan &amp; clean</button>
                    <button class="dropdown-item" onclick="sendOrderToStudio('${o.id}');closeAllDropdowns();">🎨 Print Studio</button>
                    <button class="dropdown-item" onclick="openOrderDrawer('${o.id}');closeAllDropdowns();">ℹ️ Order details</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `}
  `;
}

/* ---------- Order Slide-Over Drawer ---------- */
function openOrderDrawer(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  const drawer = document.getElementById("orderDrawer");
  document.getElementById("orderDrawerBody").innerHTML = `
    <div class="flex justify-between items-center mb-3">
      <div>
        <span class="token-pill">Token ${o.token}</span>
        ${renderStatusPill(o.status)}
      </div>
      <button class="btn btn-ghost btn-icon" onclick="closeOrderDrawer()">✕</button>
    </div>

    <h3 style="margin:0 0 6px;font-size:17px;word-break:break-word;">${o.fileName}</h3>
    ${o.tag ? `<span class="badge badge-green mb-3">${o.tag}</span>` : ""}

    ${o.previewDataUrl ? `
      <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px;margin:10px 0 14px;text-align:center;">
        <img src="${o.previewDataUrl}" style="max-height:260px;margin:0 auto;border-radius:6px;box-shadow:var(--shadow-xs);" alt="Order preview"/>
      </div>
    ` : `
      <div style="background:var(--bg);border:1px dashed var(--border-strong);border-radius:10px;padding:24px;margin:10px 0 14px;text-align:center;">
        <div style="font-size:32px;">📄</div>
        <div class="text-xs text-muted mt-1">Preview image not attached.</div>
      </div>
    `}

    <div class="card" style="padding:14px;margin-bottom:16px;font-size:13px;">
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Print</span><strong>${o.summary} · ${o.colorMode}</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Pages</span><strong>${o.pages} page(s)</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Paper</span><strong>${o.paperSize}</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Sides</span><strong>${o.sides}</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Amount</span><strong>${o.isFree ? "Free" : "₹" + o.amount}</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;border-bottom:1px solid var(--bg-subtle);"><span class="text-muted">Pickup Code</span><strong>${o.pickupCode}</strong></div>
      <div class="flex justify-between py-1" style="padding:5px 0;"><span class="text-muted">Received</span><strong>${formatFullDateTime(o.createdAt)}</strong></div>
    </div>

    <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:10px 12px;font-size:12px;color:#1E40AF;margin-bottom:16px;">
      Check the printed pages before you hand them to the customer.
    </div>

    <div class="flex-col gap-2" style="margin-top:auto;">
      <button class="btn btn-primary w-full" onclick="closeOrderDrawer();openPrintModal('${o.id}')">🖨️ ${o.status === 'new' ? 'Print' : 'Print again'}</button>
      <button class="btn btn-outline w-full" onclick="downloadOrderFile('${o.id}')">📥 Download file</button>
      ${o.status === "new" ? `<button class="btn btn-soft w-full" onclick="Store.updateOrderStatus('${o.id}','ready');closeOrderDrawer();showToast('Marked Ready for Pickup!','success');renderCurrentView();">Mark ready</button>` : ""}
      ${o.status !== "completed" ? `<button class="btn btn-dark w-full" onclick="closeOrderDrawer();confirmCompleteOrder('${o.id}')">✓ Complete order</button>` : ""}
    </div>
  `;
  drawer.classList.remove("hidden");
}

function closeOrderDrawer() {
  document.getElementById("orderDrawer").classList.add("hidden");
}

/* ---------- Print From Phone / PC Modal ---------- */
function openPrintModal(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  openModal(`
    <div class="flex justify-between items-center mb-2">
      <span class="eyebrow" style="margin:0;">PRINT FROM THIS DEVICE</span>
      <button class="btn btn-ghost btn-icon" onclick="closeModal()">✕</button>
    </div>
    <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;">Print this order</h2>
    <div class="card" style="padding:12px 14px;display:flex;gap:12px;align-items:center;margin-bottom:14px;">
      <span style="font-size:24px;">📄</span>
      <div>
        <div class="font-bold text-sm">${o.fileName}</div>
        <div class="text-xs text-muted">${o.summary} · ${o.colorMode} · ${o.paperSize}</div>
      </div>
    </div>

    <div id="printStep1">
      <button class="btn btn-primary w-full btn-lg" onclick="triggerOrderPrint('${o.id}')">🖨️ Print now</button>
      <button class="btn btn-outline w-full mt-2" onclick="shareToPrinterApp('${o.id}')">📤 Send to printer app</button>
    </div>

    <div id="printStep2" class="hidden">
      <div class="font-bold text-sm mb-2">Did the pages print correctly?</div>
      <button class="btn btn-primary w-full" onclick="Store.updateOrderStatus('${o.id}','completed');closeModal();showToast('Order #${o.token} completed!','success');renderCurrentView();">Yes, complete order ✓</button>
      <div class="flex gap-2 mt-2">
        <button class="btn btn-outline" style="flex:1;" onclick="triggerOrderPrint('${o.id}')">No, try again</button>
        <button class="btn btn-ghost" style="flex:1;" onclick="Store.updateOrderStatus('${o.id}','ready');closeModal();renderCurrentView();">Mark ready</button>
      </div>
    </div>

    <details class="mt-3" style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px 12px;font-size:12px;">
      <summary class="font-bold" style="cursor:pointer;">Connect a printer to this phone (Mopria / Wi-Fi)</summary>
      <ul style="margin:8px 0 10px;padding-left:18px;color:var(--text-secondary);">
        <li>Keep printer and phone on the same Wi-Fi (or turn on Printer Wi-Fi Direct).</li>
        <li>Install <strong>Mopria Print Service</strong> or HP Smart / Epson Smart Panel / Canon PRINT from Play Store.</li>
        <li>Go to Phone Settings → Connected devices → Printing → turn the service ON.</li>
      </ul>
      <button class="btn btn-outline btn-xs" onclick="window.print()">Print a test page</button>
    </details>
  `);
}

function triggerOrderPrint(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  const surf = document.getElementById("printSurface");
  surf.className = "print-target";
  if (o.previewDataUrl) {
    surf.innerHTML = `<img src="${o.previewDataUrl}" style="width:100%;height:auto;display:block;" />`;
  } else {
    surf.innerHTML = `<div style="padding:40px;font-family:sans-serif;"><h2>ScanSePrint Order #${o.token}</h2><p>File: ${o.fileName}</p><p>${o.summary} (${o.colorMode})</p></div>`;
  }
  setTimeout(() => {
    window.print();
    surf.className = "hidden";
    const s1 = document.getElementById("printStep1");
    const s2 = document.getElementById("printStep2");
    if (s1 && s2) { s1.classList.add("hidden"); s2.classList.remove("hidden"); }
  }, 150);
}

async function shareToPrinterApp(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  if (navigator.share && o.previewDataUrl) {
    try {
      const res = await fetch(o.previewDataUrl);
      const blob = await res.blob();
      const file = new File([blob], o.fileName.replace(/\.pdf$/i, ".png"), { type: blob.type });
      await navigator.share({ title: o.fileName, files: [file] });
      return;
    } catch { /* fallback */ }
  }
  downloadOrderFile(orderId);
  showToast("File downloaded — open it in your printer app!");
}

function confirmCompleteOrder(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  openModal(`
    <div class="text-center">
      <div style="width:48px;height:48px;border-radius:50%;background:var(--success-bg);color:var(--success);font-size:22px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;">✓</div>
      <h3 style="margin:0 0 6px;">Complete this order?</h3>
      <p class="text-xs text-muted">Confirm that the customer collected Token #${o.token} (${o.fileName}) and payment is complete.</p>
      <div class="flex gap-2 mt-4">
        <button class="btn btn-outline" style="flex:1;" onclick="closeModal()">Go back</button>
        <button class="btn btn-primary" style="flex:1;" onclick="Store.updateOrderStatus('${o.id}','completed');closeModal();showToast('Order #${o.token} marked completed!','success');renderCurrentView();">Yes, complete</button>
      </div>
    </div>
  `);
}

function downloadOrderFile(orderId) {
  const o = Store.getOrderById(orderId);
  if (!o) return;
  if (!o.previewDataUrl) {
    showToast("No downloadable image attached to this order.", "warning");
    return;
  }
  const a = document.createElement("a");
  a.href = o.previewDataUrl;
  a.download = o.fileName.replace(/\.pdf$/i, ".png");
  a.click();
  showToast("Download started!", "success");
}

function sendOrderToAutoCrop(orderId) {
  const o = Store.getOrderById(orderId);
  if (o && o.previewDataUrl) localStorage.setItem(STORAGE_KEYS.SCAN_BRIDGE, o.previewDataUrl);
  navigateTo("tools", "autocrop");
}

function sendOrderToStudio(orderId) {
  const o = Store.getOrderById(orderId);
  if (o && o.previewDataUrl) localStorage.setItem(STORAGE_KEYS.STUDIO_BRIDGE, o.previewDataUrl);
  navigateTo("studio");
}

/* ==========================================================================
   3. SHOP QR CODE & POSTER STUDIO (8 Themes)
   ========================================================================== */
function renderQrStudio(el) {
  const shop = Store.getShop();
  const customerUrl = getCustomerUrl();
  const displayShopName = shop.name || "Your Shop Name";
  const theme = POSTER_THEMES.find(t => t.id === qrCustom.theme) || POSTER_THEMES[0];
  const isHi = qrCustom.language === "hi";

  const bg = qrCustom.inkSaver ? "#FFFFFF" : theme.bg;
  const headerBg = qrCustom.inkSaver ? "#FFFFFF" : theme.headerBg;
  const headerText = qrCustom.inkSaver ? "#18181B" : theme.headerText;
  const textCol = qrCustom.inkSaver ? "#18181B" : theme.text;
  const accentCol = qrCustom.inkSaver ? "#18181B" : theme.accent;

  el.innerHTML = `
    <div class="card card-pad mb-3">
      <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:10px;">
        <div>
          <div class="font-bold text-sm">Customer link in your QR <span class="badge badge-gray" style="margin-left:6px;font-size:10.5px;">ID: ${shop.id}</span></div>
          <div class="text-xs text-muted" style="word-break:break-all;">${customerUrl}</div>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <a href="${customerUrl}" target="_blank" class="btn btn-primary btn-sm">Open customer page →</a>
          <button class="btn btn-outline btn-sm" onclick="navigator.clipboard.writeText('${customerUrl}');showToast('Customer link copied!','success')">Copy link</button>
          <button class="btn btn-soft btn-sm" onclick="navigator.clipboard.writeText('Print karne ke liye is link par click karein (${displayShopName}): ${customerUrl}');showToast('WhatsApp message copied!','success')">Copy WhatsApp message</button>
        </div>
      </div>
    </div>

    <div class="template-builder">
      <!-- Left Customization Controls -->
      <div class="card card-pad">
        <h3 style="margin:0 0 12px;font-size:16px;font-weight:800;">Poster design (8 Themes)</h3>
        <div class="poster-grid">
          ${POSTER_THEMES.map(t => `
            <button class="poster-theme-btn ${qrCustom.theme===t.id?'active':''}" onclick="updateQrCustom('theme','${t.id}')">
              <div style="height:24px;border-radius:5px;background:${t.headerBg};margin-bottom:5px;border:1px solid var(--border);"></div>
              <div>${t.name}</div>
            </button>
          `).join("")}
        </div>

        <div class="form-group">
          <label class="form-label">Shop name (biggest on the poster)</label>
          <input class="form-control" placeholder="Enter your shop name" value="${shop.name || ''}" oninput="Store.saveShop({name:this.value});updateHeaderShopInfo();renderQrPreviewOnly();" />
        </div>
        <div class="form-group">
          <label class="form-label">Services line</label>
          <input class="form-control" value="${shop.servicesLine || ''}" oninput="Store.saveShop({servicesLine:this.value});renderQrPreviewOnly();" />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Poster language</label>
            <select class="form-control" onchange="updateQrCustom('language',this.value)">
              <option value="en" ${qrCustom.language==='en'?'selected':''}>English</option>
              <option value="hi" ${qrCustom.language==='hi'?'selected':''}>हिंदी / Hinglish</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Paper</label>
            <select class="form-control" onchange="updateQrCustom('paper',this.value)">
              <option value="A4" ${qrCustom.paper==='A4'?'selected':''}>A4 (210 × 297 mm)</option>
              <option value="A5" ${qrCustom.paper==='A5'?'selected':''}>A5 (148 × 210 mm)</option>
            </select>
          </div>
        </div>
        <div class="flex gap-4 mb-3">
          <label class="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" ${qrCustom.inkSaver?'checked':''} onchange="updateQrCustom('inkSaver',this.checked)" /> Ink saver (black &amp; white)</label>
        </div>
        <div class="form-group">
          <label class="form-label">Contact details (optional)</label>
          <input class="form-control" placeholder="e.g. Call 98xxxxxx10 · Open 9 am to 8 pm" value="${qrCustom.contact || ''}" oninput="updateQrCustom('contact',this.value,true)" />
        </div>
        <div class="form-group">
          <label class="form-label">Customer instructions (optional)</label>
          <input class="form-control" value="${qrCustom.instructions || ''}" oninput="updateQrCustom('instructions',this.value,true)" />
        </div>
        <button class="btn btn-outline btn-sm" onclick="localStorage.removeItem(STORAGE_KEYS.QR_CUSTOM);qrCustom={theme:'signature',language:'en',paper:'A4',landscape:false,inkSaver:false,contact:'',instructions:'No WhatsApp needed. Scan, upload PDF/photo & collect print.'};renderCurrentView();">Reset customization</button>
      </div>

      <!-- Right Live Poster Preview -->
      <div class="template-preview-wrap">
        <div class="flex gap-2 mb-3 w-full" style="max-width:420px;">
          <button class="btn btn-primary" style="flex:1;" onclick="downloadPosterPDF()">📥 Download poster PDF</button>
          <button class="btn btn-outline" style="flex:1;" onclick="printElement('qrPosterCanvasCard')">🖨️ Print poster</button>
        </div>

        <div id="qrPosterCanvasCard" class="poster-preview-card" style="background:${bg};color:${textCol};border:${qrCustom.inkSaver?'2px solid #18181B':'none'};">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
              <div style="width:42px;height:42px;border-radius:10px;background:${accentCol};color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;">${displayShopName.substring(0,2).toUpperCase()}</div>
              <div>
                <div style="font-size:20px;font-weight:800;line-height:1.1;">${displayShopName}</div>
                <div style="font-size:11px;opacity:0.8;">${shop.servicesLine || ''}</div>
              </div>
            </div>

            <div style="background:${headerBg};color:${headerText};border:${qrCustom.inkSaver?'2px solid #18181B':'none'};border-radius:14px;padding:14px;text-align:center;">
              <div style="font-size:24px;font-weight:800;letter-spacing:-0.02em;">${isHi ? "प्रिंट के लिए स्कैन करें" : "Scan to print"}</div>
              <div style="background:#fff;padding:12px;border-radius:12px;display:inline-block;margin:12px auto 6px;">
                <div id="realQrBox" style="width:176px;height:176px;"></div>
              </div>
              <div style="font-size:11.5px;opacity:0.95;margin-top:4px;">${isHi ? "1. QR स्कैन करें → 2. फाइल चुनें → 3. प्रिंट लें" : "1. Scan QR → 2. Upload file → 3. Collect print"}</div>
            </div>
          </div>

          <div class="text-center" style="margin-top:12px;">
            <div style="font-size:11.5px;font-weight:600;">${qrCustom.instructions || ""}</div>
            ${qrCustom.contact ? `<div style="font-size:11px;opacity:0.8;margin-top:4px;">📞 ${qrCustom.contact}</div>` : ""}
            <div style="font-size:11px;font-weight:800;margin-top:10px;opacity:0.75;">🖨️ ScanSePrint · ${qrCustom.paper}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  generateRealQR(customerUrl);
}

function generateRealQR(url) {
  const box = document.getElementById("realQrBox");
  if (!box) return;
  box.innerHTML = "";
  if (typeof QRCode !== "undefined") {
    new QRCode(box, { text: url, width: 176, height: 176, colorDark: "#18181B", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M });
  } else {
    box.innerHTML = `<div style="width:176px;height:176px;background:#18181B;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;padding:10px;text-align:center;">QR ready when online:<br/>${url}</div>`;
  }
}

function updateQrCustom(key, val, skipFull = false) {
  qrCustom[key] = val;
  localStorage.setItem(STORAGE_KEYS.QR_CUSTOM, JSON.stringify(qrCustom));
  if (!skipFull) renderCurrentView();
  else renderQrPreviewOnly();
}

function renderQrPreviewOnly() {
  renderCurrentView();
}

async function downloadPosterPDF() {
  const el = document.getElementById("qrPosterCanvasCard");
  if (!el) return;
  if (typeof html2canvas !== "undefined" && typeof window.jspdf !== "undefined") {
    showToast("Generating A4 Poster PDF...");
    const canvas = await html2canvas(el, { scale: 2, useCORS: true });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: qrCustom.paper.toLowerCase() });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 10, 10, pw - 20, ph - 20);
    pdf.save(`Shop-QR-Poster-${(Store.getShop().name || "Shop").replace(/\s+/g, "-")}.pdf`);
    showToast("Poster PDF downloaded!", "success");
  } else {
    printElement("qrPosterCanvasCard");
  }
}

/* ==========================================================================
   4. SHOP SETTINGS & LIVE CLOUD SYNC (Blank Defaults for New Shopkeepers)
   ========================================================================== */
function renderSettingsView(el) {
  const s = Store.getShop();
  el.innerHTML = `
    <div class="card card-pad mb-3" style="max-width:760px;">
      <h2 style="margin:0 0 6px;font-size:20px;font-weight:800;">Shop Settings &amp; Rate Card</h2>
      <p class="text-xs text-muted mb-4">Apni dukaan ki details bharein — yahi details aapke QR Poster aur Customer Page par dikhengi.</p>

      <form onsubmit="saveShopSettingsForm(event)">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Shop Name</label>
            <input id="set_name" class="form-control" placeholder="e.g. Balaji Digital Print & CSC" value="${s.name || ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Owner Name</label>
            <input id="set_owner" class="form-control" placeholder="Enter shop owner name" value="${s.owner || ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Shop WhatsApp / Phone</label>
            <input id="set_phone" class="form-control" placeholder="10-digit mobile number" value="${s.phone || ''}" />
          </div>
          <div class="form-group">
            <label class="form-label">Shop UPI ID (optional)</label>
            <input id="set_upi" class="form-control" placeholder="e.g. yourshop@upi" value="${s.upiId || ''}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Shop Address</label>
          <input id="set_addr" class="form-control" placeholder="Shop no., Market, City" value="${s.address || ''}" />
        </div>

        <h3 style="margin:18px 0 10px;font-size:15px;">Pricing &amp; Rates (₹)</h3>
        <label class="flex items-center gap-2 mb-3 text-sm font-semibold">
          <input type="checkbox" id="set_freeMode" ${s.freeMode ? "checked" : ""} />
          <span>Pay-at-Counter mode (Customer ko "Koi online payment nahi" dikhaye)</span>
        </label>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">B&amp;W per page (₹)</label><input type="number" id="set_bw" class="form-control" value="${s.rates.bwPerPage}" /></div>
          <div class="form-group"><label class="form-label">Colour per page (₹)</label><input type="number" id="set_color" class="form-control" value="${s.rates.colorPerPage}" /></div>
          <div class="form-group"><label class="form-label">Passport Sheet (₹)</label><input type="number" id="set_pass" class="form-control" value="${s.rates.passportSheet}" /></div>
        </div>

        <!-- Live Cross-Device Cloud Sync Section -->
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:16px;margin:18px 0;">
          <div class="flex justify-between items-center mb-2" style="flex-wrap:wrap;gap:8px;">
            <strong style="font-size:14.5px;color:#1E3A8A;">☁️ Live Cloud Sync (Alag-Alag Phone / PC par Order Dekhne ke liye)</strong>
            <span class="badge ${s.firebaseDbUrl ? 'badge-green' : 'badge-blue'}">${s.firebaseDbUrl ? 'Connected' : 'Free Setup'}</span>
          </div>
          <p class="text-xs" style="color:#1E40AF;margin:0 0 10px;line-height:1.5;">
            GitHub Pages static site hai — bina database ke order sirf usi phone/browser mein dikhta hai. Agar customer apne phone se QR scan kare aur aapke PC/Phone par <strong>live sound ke saath screen par dikhe</strong>, to apna free Firebase Realtime Database URL yahan paste karein:
          </p>
          <div class="flex gap-2" style="flex-wrap:wrap;">
            <input id="set_firebaseDbUrl" class="form-control" style="flex:1;min-width:220px;" placeholder="https://your-project-default-rtdb.firebaseio.com" value="${s.firebaseDbUrl || ''}" />
            <button type="button" class="btn btn-outline btn-sm" onclick="testFirebaseSyncUrl()">Test Sync</button>
          </div>
          <details class="mt-2" style="font-size:12px;color:#1E3A8A;">
            <summary style="cursor:pointer;font-weight:700;">Free Firebase URL kaise banayein? (Sirf 2 minute)</summary>
            <ol style="margin:6px 0 0;padding-left:18px;line-height:1.7;">
              <li><strong>console.firebase.google.com</strong> kholein → Create Project (Free Spark Plan).</li>
              <li>Left menu mein <strong>Build → Realtime Database → Create Database</strong> (Start in test mode).</li>
              <li>Upar dikhne wala URL (<code>https://...-default-rtdb.firebaseio.com</code>) copy karke upar box mein paste karein aur Save dabayein. Phir naya QR download karein!</li>
            </ol>
          </details>
        </div>

        <div class="flex gap-2 items-center" style="flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary">Save Shop Settings</button>
          <a href="https://wa.me/916377625255" target="_blank" class="btn btn-outline">💬 Need Help? WhatsApp 6377625255</a>
        </div>
      </form>
    </div>
  `;
}

async function testFirebaseSyncUrl() {
  const input = document.getElementById("set_firebaseDbUrl");
  const url = (input?.value || "").trim().replace(/\/+$/, "");
  if (!url) {
    showToast("Pehle Firebase Realtime Database URL paste karein.", "warning");
    return;
  }
  try {
    const res = await fetch(`${url}/.json?shallow=true`);
    if (res.ok) {
      showToast("✅ Cloud Sync Connected! Ab Save dabayein aur naya QR use karein.", "success");
    } else {
      showToast("❌ Connection failed (HTTP " + res.status + "). Firebase rules ko test mode mein rakhein.", "error");
    }
  } catch {
    showToast("❌ URL reach nahi ho paya. Sahi https://...firebaseio.com URL check karein.", "error");
  }
}

function saveShopSettingsForm(e) {
  e.preventDefault();
  Store.saveShop({
    name: document.getElementById("set_name").value.trim(),
    owner: document.getElementById("set_owner").value.trim(),
    phone: document.getElementById("set_phone").value.trim(),
    upiId: document.getElementById("set_upi").value.trim(),
    address: document.getElementById("set_addr").value.trim(),
    firebaseDbUrl: document.getElementById("set_firebaseDbUrl").value.trim().replace(/\/+$/, ""),
    freeMode: document.getElementById("set_freeMode").checked,
    rates: {
      ...Store.getShop().rates,
      bwPerPage: Number(document.getElementById("set_bw").value) || 2,
      colorPerPage: Number(document.getElementById("set_color").value) || 10,
      passportSheet: Number(document.getElementById("set_pass").value) || 30
    }
  });
  updateHeaderShopInfo();
  showToast("Shop settings saved!", "success");
}

/* ==========================================================================
   5. GUIDES VIEW
   ========================================================================== */
function renderGuidesView(el) {
  el.innerHTML = `
    <div class="grid-2">
      <div class="card card-pad">
        <span class="badge badge-orange">WINDOWS COUNTER PC</span>
        <h3 style="margin:10px 0 8px;">Set up 1-Click Automatic Printing</h3>
        <ol class="text-sm text-secondary" style="padding-left:18px;line-height:1.8;">
          <li>Open <strong>ScanSePrint</strong> in Chrome/Edge on your shop computer.</li>
          <li>Keep your USB or Wi-Fi printer set as the Windows Default Printer.</li>
          <li>When a customer scans your QR, an order chimes in <strong>Print Orders</strong>.</li>
          <li>Click <strong>Print file → Print now</strong> (set scale to 100% Actual Size, turn off Headers &amp; Footers).</li>
        </ol>
      </div>
      <div class="card card-pad">
        <span class="badge badge-blue">ANDROID PHONE PRINTING</span>
        <h3 style="margin:10px 0 8px;">Print Directly from Your Phone</h3>
        <ol class="text-sm text-secondary" style="padding-left:18px;line-height:1.8;">
          <li>Connect your phone and printer to the same Wi-Fi (or Wi-Fi Direct).</li>
          <li>Install <strong>Mopria Print Service</strong> (or HP Smart / Canon / Epson app) from Play Store.</li>
          <li>Enable Printing in Android Settings → Connected Devices → Printing.</li>
          <li>Tap <strong>Print file</strong> on any order card and select your printer!</li>
        </ol>
      </div>
    </div>

    <div class="card card-pad mt-3">
      <span class="badge badge-green">WHATSAPP SUPPORT</span>
      <h3 style="margin:10px 0 6px;">Koi bhi dikkat ho to seedhe sampark karein</h3>
      <p class="text-sm text-secondary" style="margin:0 0 12px;">Setup, printer connection ya cloud sync mein madad ke liye WhatsApp karein.</p>
      <a href="https://wa.me/916377625255" target="_blank" class="btn btn-primary btn-sm">💬 WhatsApp Support: 6377625255</a>
    </div>
  `;
}

/* ---------- Universal Modal & Print Helpers ---------- */
function openModal(html, isLarge = false) {
  const box = document.getElementById("modalBox");
  box.className = "modal-box" + (isLarge ? " modal-xl" : "");
  box.innerHTML = html;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
}

function printElement(elementId) {
  const src = document.getElementById(elementId);
  if (!src) return;
  const surf = document.getElementById("printSurface");
  surf.className = "print-target";
  surf.innerHTML = src.outerHTML;
  setTimeout(() => {
    window.print();
    surf.className = "hidden";
    surf.innerHTML = "";
  }, 150);
}
