/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Shop Owner Panel Controller (shop.js)
   Handles Navigation, Dashboard KPIs, Real-Time Order Queue, Print Modal,
   Shop QR Poster Studio (8 Themes), Settings, Billing, Guides, Top Shops.
   ========================================================================== */

let currentView = "dashboard";
let orderFilter = "all"; // 'all' | 'new' | 'ready' | 'completed'
let orderSearch = "";
let activeSubTool = null; // 'autocrop' | 'bgremove' | 'templates' | 'biodata' | 'resume' | etc.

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

/* ---------- Init & Real-Time Event Listener ---------- */
document.addEventListener("DOMContentLoaded", () => {
  updateHeaderShopInfo();
  updateBadgesAndNotifs();

  const urlView = new URLSearchParams(location.search).get("view");
  navigateTo(urlView || "dashboard");

  // Listen for real-time orders from customer.html in another tab!
  Store.onEvent((evt) => {
    if (evt.type === "NEW_ORDER") {
      const shop = Store.getShop();
      if (shop.soundEnabled) Store.playOrderChime();
      showToast(`🔔 New Print Order! Token #${evt.payload.token} — ${evt.payload.fileName}`, "success");
      updateBadgesAndNotifs();
      if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
    } else if (evt.type === "ORDERS_UPDATED" || evt.type === "ORDER_STATUS_CHANGED") {
      updateBadgesAndNotifs();
      if (currentView === "dashboard" || currentView === "orders") renderCurrentView();
    } else if (evt.type === "SHOP_UPDATED") {
      updateHeaderShopInfo();
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown")) closeAllDropdowns();
  });
});

function updateHeaderShopInfo() {
  const shop = Store.getShop();
  const initial = (shop.name || "A").charAt(0).toUpperCase();
  document.getElementById("shopAvatarInitial").textContent = initial;
  document.getElementById("topbarShopName").textContent = shop.name;
  document.getElementById("menuShopName").textContent = shop.name;
  document.getElementById("soundStatusLabel").textContent = shop.soundEnabled ? "ON" : "OFF";
  document.getElementById("soundStatusLabel").style.color = shop.soundEnabled ? "var(--success)" : "var(--text-muted)";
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

function toggleLanguage() {
  const shop = Store.getShop();
  const next = shop.language === "en" ? "hi" : "en";
  Store.saveShop({ language: next });
  showToast(next === "hi" ? "भाषा: हिंदी / Hinglish मोड" : "Language: English mode");
  renderCurrentView();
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
    billing: "Plan & Billing",
    settings: "Shop Settings",
    guides: "Guides & Printer Setup",
    topshops: "Top Shops"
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
    case "billing": renderBillingView(container); break;
    case "settings": renderSettingsView(container); break;
    case "guides": renderGuidesView(container); break;
    case "topshops": renderTopShopsView(container); break;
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

  const hr = new Date().getHours();
  const greeting = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";

  el.innerHTML = `
    <div class="flex justify-between items-center mb-3" style="flex-wrap:wrap;gap:10px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:800;">${greeting}, ${shop.owner}!</h1>
        <p class="text-xs text-muted" style="margin:3px 0 0;">For auto print, open ScanSePrint on your counter PC or print directly below.</p>
      </div>
      <div class="flex gap-2">
        <a href="customer.html" target="_blank" class="btn btn-outline btn-sm">📱 Test Customer QR</a>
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
        <div class="rev-label">Yesterday</div>
        <div class="rev-val">₹0.00</div>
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

    <!-- Shop Setup Progress -->
    <div class="setup-bar-card">
      <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:8px;">
        <div>
          <span class="font-bold text-sm">Shop setup · 3 of 5 complete</span>
          <span class="badge badge-orange" style="margin-left:8px;">60%</span>
          <div class="text-xs text-muted mt-1">Step 3 of 5 · Download &amp; print your free QR poster for the counter</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('qr')">📥 Download My Free Poster</button>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:60%;"></div></div>
    </div>

    <!-- Print Order Queue Preview -->
    <div class="card card-pad mb-3">
      <div class="flex justify-between items-center mb-3">
        <h3 style="margin:0;font-size:16px;font-weight:800;">Print order queue</h3>
        <button class="btn btn-ghost btn-sm" style="color:var(--primary);" onclick="navigateTo('orders')">View All Orders →</button>
      </div>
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

    <!-- Top Shops Promotion Card -->
    <div class="card card-pad mt-3 flex justify-between items-center" style="flex-wrap:wrap;gap:12px;background:#FFFDF7;border-color:#FDE68A;">
      <div>
        <div class="font-bold text-sm">🏆 Complete your first QR order this month to get a rank</div>
        <label class="flex items-center gap-2 mt-2 text-xs" style="cursor:pointer;">
          <input type="checkbox" ${shop.showInTopShops ? "checked" : ""} onchange="Store.saveShop({showInTopShops:this.checked});showToast('Top Shops visibility updated');" />
          <span>Show my shop on the public Top Shops list</span>
        </label>
      </div>
      <button class="btn btn-outline btn-sm" onclick="navigateTo('topshops')">See the list →</button>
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
      <div class="flex gap-2 items-center">
        <input type="text" class="form-control" style="width:220px;padding:7px 12px;" placeholder="Search token # or file..." value="${orderSearch}" oninput="orderSearch=this.value;renderCurrentView()" />
        <a href="customer.html" target="_blank" class="btn btn-soft btn-sm">+ Simulate Order</a>
      </div>
    </div>

    ${filtered.length === 0 ? `
      <div class="card card-pad text-center" style="padding:48px 20px;">
        <div style="font-size:36px;">📭</div>
        <div class="font-bold mt-2">No orders match this filter</div>
        <p class="text-xs text-muted">Share your Shop QR or click "Simulate Order" to place a live test print job.</p>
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
        <div class="text-xs text-muted mt-1">Sample seeded PDF — place a real order from Customer QR to see live preview!</div>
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

/* ---------- Print From Phone / PC Modal (Matches Video 2 03:29 - 03:50) ---------- */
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
    showToast("Sample demo order has no binary file. Send a real file from Customer QR!", "warning");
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
   3. SHOP QR CODE & POSTER STUDIO (Matches Video 1 07:27 - 07:41)
   ========================================================================== */
function renderQrStudio(el) {
  const shop = Store.getShop();
  const customerUrl = new URL("customer.html", location.href).href + "?shop=" + encodeURIComponent(shop.name);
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
          <div class="font-bold text-sm">Customer link in your QR</div>
          <div class="text-xs text-muted" style="word-break:break-all;">${customerUrl}</div>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <a href="${customerUrl}" target="_blank" class="btn btn-primary btn-sm">Open customer page →</a>
          <button class="btn btn-outline btn-sm" onclick="navigator.clipboard.writeText('${customerUrl}');showToast('Customer link copied!','success')">Copy link</button>
          <button class="btn btn-soft btn-sm" onclick="navigator.clipboard.writeText('Print karne ke liye is link par click karein (${shop.name}): ${customerUrl}');showToast('WhatsApp message copied!','success')">Copy WhatsApp message</button>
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
          <input class="form-control" value="${shop.name}" oninput="Store.saveShop({name:this.value});updateHeaderShopInfo();renderQrPreviewOnly();" />
        </div>
        <div class="form-group">
          <label class="form-label">Services line</label>
          <input class="form-control" value="${shop.servicesLine}" oninput="Store.saveShop({servicesLine:this.value});renderQrPreviewOnly();" />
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
              <div style="width:42px;height:42px;border-radius:10px;background:${accentCol};color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;">${(shop.name||'S').substring(0,2).toUpperCase()}</div>
              <div>
                <div style="font-size:20px;font-weight:800;line-height:1.1;">${shop.name}</div>
                <div style="font-size:11px;opacity:0.8;">${shop.servicesLine}</div>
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
    pdf.save(`Shop-QR-Poster-${Store.getShop().name.replace(/\s+/g, "-")}.pdf`);
    showToast("Poster PDF downloaded!", "success");
  } else {
    printElement("qrPosterCanvasCard");
  }
}

/* ==========================================================================
   4. SETTINGS, BILLING, GUIDES, TOP SHOPS
   ========================================================================== */
function renderSettingsView(el) {
  const s = Store.getShop();
  el.innerHTML = `
    <div class="card card-pad" style="max-width:720px;">
      <h2 style="margin:0 0 16px;font-size:20px;font-weight:800;">Shop Settings &amp; Rate Card</h2>
      <form onsubmit="saveShopSettingsForm(event)">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Shop Name</label>
            <input id="set_name" class="form-control" value="${s.name}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Owner Name</label>
            <input id="set_owner" class="form-control" value="${s.owner}" required />
          </div>
          <div class="form-group">
            <label class="form-label">WhatsApp / Phone</label>
            <input id="set_phone" class="form-control" value="${s.phone}" />
          </div>
          <div class="form-group">
            <label class="form-label">Shop UPI ID (for direct payment)</label>
            <input id="set_upi" class="form-control" value="${s.upiId}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Shop Address</label>
          <input id="set_addr" class="form-control" value="${s.address}" />
        </div>

        <h3 style="margin:18px 0 10px;font-size:15px;">Pricing &amp; Rates (₹)</h3>
        <label class="flex items-center gap-2 mb-3 text-sm font-semibold">
          <input type="checkbox" id="set_freeMode" ${s.freeMode ? "checked" : ""} />
          <span>Free Print / Pay-at-Counter mode (shows "Free / Koi payment nahi" to customers)</span>
        </label>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">B&amp;W per page (₹)</label><input type="number" id="set_bw" class="form-control" value="${s.rates.bwPerPage}" /></div>
          <div class="form-group"><label class="form-label">Colour per page (₹)</label><input type="number" id="set_color" class="form-control" value="${s.rates.colorPerPage}" /></div>
          <div class="form-group"><label class="form-label">Passport Sheet (₹)</label><input type="number" id="set_pass" class="form-control" value="${s.rates.passportSheet}" /></div>
        </div>

        <button type="submit" class="btn btn-primary mt-2">Save Shop Settings</button>
      </form>
    </div>
  `;
}

function saveShopSettingsForm(e) {
  e.preventDefault();
  Store.saveShop({
    name: document.getElementById("set_name").value.trim(),
    owner: document.getElementById("set_owner").value.trim(),
    phone: document.getElementById("set_phone").value.trim(),
    upiId: document.getElementById("set_upi").value.trim(),
    address: document.getElementById("set_addr").value.trim(),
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

function renderBillingView(el) {
  el.innerHTML = `
    <div class="card card-pad mb-3" style="background:linear-gradient(135deg,#18181B,#27272A);color:#fff;">
      <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:12px;">
        <div>
          <span class="badge badge-orange">ACTIVE · FREE TRIAL</span>
          <h2 style="margin:8px 0 4px;">24-Hour Free Trial (22 hours remaining)</h2>
          <p class="text-xs" style="color:#A1A1AA;margin:0;">All pro tools — Print Studio, Auto Crop, BG Remover &amp; Templates — are unlocked.</p>
        </div>
        <div class="text-right">
          <div class="text-xs" style="color:#FDBA8C;">Refer a shop &amp; earn</div>
          <div style="font-size:24px;font-weight:800;">₹30 / referral</div>
        </div>
      </div>
    </div>
    <div class="grid-3">
      <div class="pricing-card">
        <div class="font-bold">Free Trial</div>
        <div class="price-val">₹0</div>
        <ul class="price-list"><li>24 hours full access</li><li>Unlimited QR orders</li></ul>
        <button class="btn btn-outline w-full" disabled>Current Plan</button>
      </div>
      <div class="pricing-card">
        <div class="font-bold">Monthly</div>
        <div class="price-val">₹149 <span class="text-xs text-muted">/mo</span></div>
        <ul class="price-list"><li>All tools &amp; templates</li><li>Direct UPI payments</li><li>WhatsApp support</li></ul>
        <button class="btn btn-dark w-full" onclick="showToast('Monthly plan selected! Contact support or connect Razorpay in config.js.','success')">Choose Monthly</button>
      </div>
      <div class="pricing-card featured">
        <span class="pricing-badge">BEST VALUE</span>
        <div class="font-bold" style="color:var(--primary);">Yearly</div>
        <div class="price-val">₹649 <span class="text-xs text-muted">/yr</span></div>
        <ul class="price-list"><li>Save ₹1,139 per year</li><li>Priority auto-print</li><li>All pro tools unlocked</li></ul>
        <button class="btn btn-primary w-full" onclick="showToast('Yearly plan selected!','success')">Choose Yearly</button>
      </div>
    </div>
  `;
}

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
  `;
}

function renderTopShopsView(el) {
  const shop = Store.getShop();
  const shops = [
    { rank: 1, name: "Sharma Digital Print & CSC", city: "Jaipur", orders: 412 },
    { rank: 2, name: "Balaji Cyber Cafe & Photo Studio", city: "Sikar", orders: 368 },
    { rank: 3, name: "Krishna E-Mitra & Xerox", city: "Alwar", orders: 295 },
    { rank: 4, name: shop.name + " (Your Shop)", city: "Local Counter", orders: Store.getOrders().length }
  ];
  el.innerHTML = `
    <div class="card card-pad">
      <h2 style="margin:0 0 6px;">🏆 Top ScanSePrint Shops</h2>
      <p class="text-xs text-muted mb-3">Shops completing the most QR print orders this month.</p>
      <div class="flex-col gap-2">
        ${shops.map(s => `
          <div class="flex justify-between items-center" style="padding:12px 14px;border:1px solid var(--border);border-radius:10px;background:${s.rank===4?'var(--primary-light)':'#fff'};">
            <div class="flex items-center gap-3">
              <span class="badge ${s.rank<=3?'badge-orange':'badge-dark'}">#${s.rank}</span>
              <div>
                <div class="font-bold text-sm">${s.name}</div>
                <div class="text-xs text-muted">${s.city}</div>
              </div>
            </div>
            <div class="font-bold text-sm">${s.orders} orders</div>
          </div>
        `).join("")}
      </div>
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
