/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Core Configuration, Real Auth,
   Real-Time Sync (Local + Optional Firebase RTDB), & Advanced Image Engine
   100% Free Edition — WhatsApp Support: +91 6377625255
   ========================================================================== */

const APP_CONFIG = {
  brandName: "ScanSePrint",
  tagline: "100% Free QR Printing for Local Shops & Cyber Cafes",
  version: "3.0.0-Free-Pro",
  supportWhatsApp: "916377625255",
  supportPhoneDisplay: "6377625255",
  // Optional: Paste your Firebase Realtime Database URL here (or in Shop Settings)
  // Example: "https://your-project-id-default-rtdb.firebaseio.com"
  firebaseDbUrl: ""
};

const DEFAULT_EMPTY_SHOP = {
  id: "",
  name: "",
  owner: "",
  phone: "",
  email: "",
  address: "",
  upiId: "",
  servicesLine: "PDF · Photos · Aadhaar · Forms · Resume",
  freeMode: true,
  rates: {
    bwPerPage: 2,
    colorPerPage: 10,
    idCardColor: 20,
    idCardBw: 10,
    passportSheet: 30,
    biodataResume: 20
  },
  soundEnabled: true,
  autoDeleteHours: 24,
  showInTopShops: true,
  language: "en",
  logoDataUrl: "",
  firebaseDbUrl: ""
};

const STORAGE_KEYS = {
  ACCOUNTS: "ssp_accounts_v3",
  SESSION: "ssp_session_v3",
  SHOP_PREFIX: "ssp_shop_v3_",
  ORDERS_PREFIX: "ssp_orders_v3_",
  NOTIFS_PREFIX: "ssp_notifs_v3_",
  ACTIVE_SHOP_ID: "ssp_active_shop_id_v3",
  STUDIO_BRIDGE: "ssp_studio_bridge_v3",
  SCAN_BRIDGE: "ssp_scan_bridge_v3",
  QR_CUSTOM: "ssp_qr_custom_v3"
};

const SSP_CHANNEL = typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("scanseprint_realtime_v3")
  : null;

/* ---------- Audio Chime (Auto-unlocked on first user gesture) ---------- */
let _audioCtx = null;
function unlockAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!_audioCtx) _audioCtx = new AudioCtx();
    if (_audioCtx.state === "suspended") _audioCtx.resume();
  } catch { /* ignore */ }
}
["click", "touchstart", "keydown"].forEach(ev => {
  window.addEventListener(ev, unlockAudioContext, { passive: true });
});

/* ---------- Auth + Multi-Shop + Real-Time Store ---------- */
const Store = {
  getAccounts() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || "[]"); }
    catch { return []; }
  },

  saveAccounts(list) {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(list));
  },

  getSession() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || "null"); }
    catch { return null; }
  },

  registerAccount({ name, email, phone, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    const accounts = this.getAccounts();
    if (accounts.some(a => a.email === cleanEmail)) {
      return { ok: false, error: "Is email se account pehle se bana hua hai. Sign in karein." };
    }
    const shopId = "shop_" + Math.random().toString(36).substring(2, 10);
    const acc = {
      shopId,
      name: (name || "").trim(),
      email: cleanEmail,
      phone: (phone || "").trim(),
      password: password,
      createdAt: Date.now()
    };
    accounts.push(acc);
    this.saveAccounts(accounts);

    // Initialize clean shop profile for new dukandar (no pre-filled other person's details!)
    const freshShop = {
      ...DEFAULT_EMPTY_SHOP,
      id: shopId,
      name: acc.name,
      owner: acc.name,
      email: acc.email,
      phone: acc.phone
    };
    localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + shopId, JSON.stringify(freshShop));
    localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + shopId, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId, email: cleanEmail, name: acc.name, loggedInAt: Date.now() }));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, shopId);
    return { ok: true, account: acc };
  },

  loginAccount({ email, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    const accounts = this.getAccounts();
    const found = accounts.find(a => a.email === cleanEmail);
    if (!found) {
      return { ok: false, error: "Ye email registered nahi hai. Pehle 'Create account' karein." };
    }
    if (found.password !== password) {
      return { ok: false, error: "Galat password. Dobara check karein." };
    }
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId: found.shopId, email: found.email, name: found.name, loggedInAt: Date.now() }));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, found.shopId);
    return { ok: true, account: found };
  },

  logout() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  },

  getActiveShopId() {
    const urlShopId = new URLSearchParams(location.search).get("shopId");
    if (urlShopId) return urlShopId;
    const sess = this.getSession();
    if (sess?.shopId) return sess.shopId;
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_SHOP_ID) || "default_shop";
  },

  getShop(shopId = null) {
    const id = shopId || this.getActiveShopId();
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SHOP_PREFIX + id);
      return raw ? { ...DEFAULT_EMPTY_SHOP, ...JSON.parse(raw), id } : { ...DEFAULT_EMPTY_SHOP, id };
    } catch {
      return { ...DEFAULT_EMPTY_SHOP, id };
    }
  },

  saveShop(shopData, shopId = null) {
    const id = shopId || this.getActiveShopId();
    const updated = { ...this.getShop(id), ...shopData, id };
    localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + id, JSON.stringify(updated));
    this.broadcast("SHOP_UPDATED", updated);
    return updated;
  },

  getCloudDbUrl(shopId = null) {
    const urlParam = new URLSearchParams(location.search).get("db");
    if (urlParam) return urlParam.replace(/\/+$/, "");
    const s = this.getShop(shopId);
    const url = s.firebaseDbUrl || APP_CONFIG.firebaseDbUrl || "";
    return url.trim().replace(/\/+$/, "");
  },

  getOrders(shopId = null) {
    const id = shopId || this.getActiveShopId();
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ORDERS_PREFIX + id);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  saveOrders(orders, shopId = null) {
    const id = shopId || this.getActiveShopId();
    localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + id, JSON.stringify(orders));
    this.broadcast("ORDERS_UPDATED", { shopId: id, count: orders.length });
  },

  async syncCloudOrders(shopId = null) {
    const id = shopId || this.getActiveShopId();
    const dbUrl = this.getCloudDbUrl(id);
    if (!dbUrl) return null;
    try {
      const res = await fetch(`${dbUrl}/shops/${encodeURIComponent(id)}/orders.json`);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data) return [];
      const arr = Object.values(data).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const prevIds = new Set(this.getOrders(id).map(o => o.id));
      const newlyArrived = arr.filter(o => !prevIds.has(o.id) && o.status === "new");
      localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + id, JSON.stringify(arr));
      return { all: arr, newlyArrived };
    } catch {
      return null;
    }
  },

  async addOrder(orderInput, shopId = null) {
    const id = shopId || this.getActiveShopId();
    const orders = this.getOrders(id);
    const maxToken = orders.reduce((max, o) => Math.max(max, o.token || 0), 0);
    const nextToken = maxToken + 1;
    const pickupCode = Math.random().toString(16).substring(2, 10).toUpperCase();
    const newOrder = {
      id: "ORD_" + nextToken + "_" + Date.now().toString(36),
      token: nextToken,
      pickupCode,
      fileName: orderInput.fileName || "document.pdf",
      summary: orderInput.summary || `${orderInput.pages || 1} page, ${orderInput.copies || 1} copy`,
      pages: orderInput.pages || 1,
      copies: orderInput.copies || 1,
      colorMode: orderInput.colorMode || "Colour",
      paperSize: orderInput.paperSize || "A4 portrait",
      sides: orderInput.sides || "Single-sided",
      amount: orderInput.amount || 0,
      isFree: orderInput.isFree !== undefined ? orderInput.isFree : true,
      status: "new",
      tag: orderInput.tag || "Customer · QR Upload",
      type: orderInput.type || "document",
      filterUsed: orderInput.filterUsed || "Original",
      previewDataUrl: orderInput.previewDataUrl || "",
      createdAt: Date.now()
    };

    orders.unshift(newOrder);
    if (orders.length > 25) orders.slice(20).forEach(o => { o.previewDataUrl = ""; });
    this.saveOrders(orders, id);
    this.addNotification(`New print order #${nextToken}: ${newOrder.fileName}`, id);
    this.broadcast("NEW_ORDER", { shopId: id, order: newOrder });

    // Optional Cloud Push (Firebase Realtime DB REST API) for cross-device live sync!
    const dbUrl = this.getCloudDbUrl(id);
    if (dbUrl) {
      try {
        await fetch(`${dbUrl}/shops/${encodeURIComponent(id)}/orders/${encodeURIComponent(newOrder.id)}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newOrder)
        });
      } catch (err) {
        console.warn("Cloud sync write failed:", err);
      }
    }
    return newOrder;
  },

  async updateOrderStatus(orderId, newStatus, shopId = null) {
    const id = shopId || this.getActiveShopId();
    const orders = this.getOrders(id);
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].status = newStatus;
      orders[idx].updatedAt = Date.now();
      this.saveOrders(orders, id);
      this.broadcast("ORDER_STATUS_CHANGED", { shopId: id, id: orderId, status: newStatus, token: orders[idx].token });

      const dbUrl = this.getCloudDbUrl(id);
      if (dbUrl) {
        try {
          await fetch(`${dbUrl}/shops/${encodeURIComponent(id)}/orders/${encodeURIComponent(orderId)}.json`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: newStatus, updatedAt: Date.now() })
          });
        } catch { /* ignore */ }
      }
      return orders[idx];
    }
    return null;
  },

  getOrderById(orderId, shopId = null) {
    return this.getOrders(shopId).find(o => o.id === orderId) || null;
  },

  getNotifications(shopId = null) {
    const id = shopId || this.getActiveShopId();
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTIFS_PREFIX + id) || "[]"); }
    catch { return []; }
  },

  addNotification(text, shopId = null) {
    const id = shopId || this.getActiveShopId();
    const list = this.getNotifications(id);
    list.unshift({ id: Date.now(), text, read: false, time: Date.now() });
    localStorage.setItem(STORAGE_KEYS.NOTIFS_PREFIX + id, JSON.stringify(list.slice(0, 20)));
  },

  markAllNotificationsRead(shopId = null) {
    const id = shopId || this.getActiveShopId();
    const list = this.getNotifications(id).map(n => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFS_PREFIX + id, JSON.stringify(list));
  },

  broadcast(type, payload) {
    if (SSP_CHANNEL) {
      try { SSP_CHANNEL.postMessage({ type, payload, ts: Date.now() }); }
      catch { /* ignore */ }
    }
  },

  onEvent(callback) {
    if (SSP_CHANNEL) {
      SSP_CHANNEL.addEventListener("message", (e) => callback(e.data));
    }
    window.addEventListener("storage", (e) => {
      if (e.key && e.key.startsWith(STORAGE_KEYS.ORDERS_PREFIX)) {
        callback({ type: "ORDERS_UPDATED", payload: null });
      } else if (e.key && e.key.startsWith(STORAGE_KEYS.SHOP_PREFIX)) {
        callback({ type: "SHOP_UPDATED", payload: this.getShop() });
      }
    });
  },

  playOrderChime() {
    try {
      unlockAudioContext();
      const ctx = _audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      _audioCtx = ctx;
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      // Clear 4-note shop bell chime
      [587.33, 783.99, 987.77, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.32, now + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.38);
      });
    } catch { /* ignore */ }
  }
};

/* ---------- Formatting Utilities ---------- */
function formatTimeAgo(ts) {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  return new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
}

function formatFullDateTime(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + ", " +
    d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
}

function showToast(message, type = "default") {
  let container = document.getElementById("ssp-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "ssp-toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3600);
}

/* ==========================================================================
   ADVANCED CLIENT-SIDE DOCUMENT & CARD SCANNER ENGINE
   1. Auto-detects Aadhaar / PAN / ID Card edges against dark/textured backgrounds
   2. Auto-rotates vertical card photos to landscape
   3. Illumination / Shadow Normalization for genuine "Saaf Scan" whiteness!
   ========================================================================== */
const ImageUtils = {
  // Automatically detect rectangular bright card (Aadhaar/PAN/ID) against table/surface background
  detectCardCorners(srcImg) {
    const sw = srcImg.naturalWidth || srcImg.width;
    const sh = srcImg.naturalHeight || srcImg.height;
    const maxS = 220;
    const scale = Math.min(maxS / sw, maxS / sh, 1);
    const w = Math.max(40, Math.round(sw * scale));
    const h = Math.max(40, Math.round(sh * scale));

    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(srcImg, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;

    // Sample outer 5% border to measure background color & luminance
    let bgR = 0, bgG = 0, bgB = 0, bgCnt = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < w * 0.05 || x > w * 0.95 || y < h * 0.05 || y > h * 0.95) {
          const i = (y * w + x) * 4;
          bgR += d[i]; bgG += d[i + 1]; bgB += d[i + 2]; bgCnt++;
        }
      }
    }
    bgR /= bgCnt; bgG /= bgCnt; bgB /= bgCnt;
    const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

    // Compute foreground mask: pixels significantly different from outer border OR bright card paper
    const rowScores = new Float32Array(h);
    const colScores = new Float32Array(w);

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const i = (y * w + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
        const isCardLike = (distBg > 42) || (bgLum < 150 && lum > bgLum + 32) || (lum > 185 && distBg > 24);
        if (isCardLike) {
          rowScores[y]++;
          colScores[x]++;
        }
      }
    }

    // Find tight bounding box where at least 18% of row/col is card foreground
    const minColHit = h * 0.14;
    const minRowHit = w * 0.14;
    let minX = 0, maxX = w - 1, minY = 0, maxY = h - 1;

    for (let x = 2; x < w - 2; x++) { if (colScores[x] >= minColHit) { minX = x; break; } }
    for (let x = w - 3; x >= 2; x--) { if (colScores[x] >= minColHit) { maxX = x; break; } }
    for (let y = 2; y < h - 2; y++) { if (rowScores[y] >= minRowHit) { minY = y; break; } }
    for (let y = h - 3; y >= 2; y--) { if (rowScores[y] >= minRowHit) { maxY = y; break; } }

    // Safety fallback if detection collapsed or covered <20% of image
    const boxW = (maxX - minX) / w;
    const boxH = (maxY - minY) / h;
    if (boxW < 0.22 || boxH < 0.18) {
      return [{ x: 0.04, y: 0.04 }, { x: 0.96, y: 0.04 }, { x: 0.96, y: 0.96 }, { x: 0.04, y: 0.96 }];
    }

    // Add tiny 1.2% breathing margin so card border isn't clipped
    const x1 = Math.max(0.01, minX / w - 0.012);
    const y1 = Math.max(0.01, minY / h - 0.012);
    const x2 = Math.min(0.99, maxX / w + 0.012);
    const y2 = Math.min(0.99, maxY / h + 0.012);

    return [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
  },

  // Illumination Normalization + Clean Scan Filters ('original' | 'saaf' | 'colour' | 'bw' | 'grayscale' | 'sharp')
  applyScanFilter(canvas, filterType, fineTune = null) {
    if (filterType === "original" && !fineTune) return;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // For Saaf / Colour / B&W scans, estimate uneven lighting via low-res blurred background map!
    let bgData = null;
    if (filterType === "saaf" || filterType === "colour" || filterType === "bw" || filterType === "sharp") {
      const bw = Math.max(16, Math.round(w / 18));
      const bh = Math.max(16, Math.round(h / 18));
      const small = document.createElement("canvas");
      small.width = bw; small.height = bh;
      const sCtx = small.getContext("2d");
      sCtx.filter = "blur(3px)";
      sCtx.drawImage(canvas, 0, 0, bw, bh);

      const up = document.createElement("canvas");
      up.width = w; up.height = h;
      const uCtx = up.getContext("2d");
      uCtx.drawImage(small, 0, 0, w, h);
      bgData = uCtx.getImageData(0, 0, w, h).data;
    }

    const brightness = fineTune ? (fineTune.brightness - 100) * 2.0 : 0;
    const contrastVal = fineTune ? fineTune.contrast / 100 : 1;
    const threshold = fineTune ? fineTune.threshold : 162;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];

      if ((filterType === "saaf" || filterType === "colour") && bgData) {
        // Divide out shadows while preserving natural skin/photo/tricolor saturation!
        const br = Math.max(70, bgData[i]);
        const bg = Math.max(70, bgData[i + 1]);
        const bb = Math.max(70, bgData[i + 2]);
        const bgAvg = (br + bg + bb) / 3;
        const gain = Math.min(1.65, 242 / Math.max(95, bgAvg));

        r = Math.min(255, r * gain);
        g = Math.min(255, g * gain);
        b = Math.min(255, b * gain);

        // Clean near-white paper background to crisp pure white, deepen dark text
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum > 198 && sat < 0.18) {
          r = g = b = 255;
        } else {
          r = Math.min(255, Math.max(0, (r - 128) * 1.18 + 132));
          g = Math.min(255, Math.max(0, (g - 128) * 1.18 + 132));
          b = Math.min(255, Math.max(0, (b - 128) * 1.18 + 132));
        }
      } else if (filterType === "bw" && bgData) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bgLum = Math.max(85, 0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]);
        const norm = (lum / bgLum) * 235;
        const val = norm > threshold ? 255 : (norm < threshold - 45 ? 12 : Math.min(255, Math.max(0, (norm - (threshold - 45)) * 5.4)));
        r = g = b = val;
      } else if (filterType === "grayscale") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = Math.min(255, Math.max(0, (lum - 128) * 1.18 + 136));
      } else if (filterType === "sharp" && bgData) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bgLum = Math.max(90, 0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]);
        const norm = (lum / bgLum) * 240;
        r = g = b = norm > 180 ? 255 : norm * 0.65;
      }

      if (fineTune) {
        r = Math.min(255, Math.max(0, (r - 128) * contrastVal + 128 + brightness));
        g = Math.min(255, Math.max(0, (g - 128) * contrastVal + 128 + brightness));
        b = Math.min(255, Math.max(0, (b - 128) * contrastVal + 128 + brightness));
      }

      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    ctx.putImageData(imgData, 0, 0);
  },

  // Perspective / 4-corner warp from srcImg using 4 normalized corners [{x,y},...] (TL, TR, BR, BL)
  perspectiveWarp(srcImg, corners, outWidth, outHeight) {
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = srcImg.naturalWidth || srcImg.width;
    srcCanvas.height = srcImg.naturalHeight || srcImg.height;
    const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
    sCtx.drawImage(srcImg, 0, 0);
    const srcData = sCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
    const sPix = srcData.data;
    const sw = srcCanvas.width, sh = srcCanvas.height;

    const dstCanvas = document.createElement("canvas");
    dstCanvas.width = outWidth;
    dstCanvas.height = outHeight;
    const dCtx = dstCanvas.getContext("2d");
    const dstData = dCtx.createImageData(outWidth, outHeight);
    const dPix = dstData.data;

    const p0 = { x: corners[0].x * sw, y: corners[0].y * sh };
    const p1 = { x: corners[1].x * sw, y: corners[1].y * sh };
    const p2 = { x: corners[2].x * sw, y: corners[2].y * sh };
    const p3 = { x: corners[3].x * sw, y: corners[3].y * sh };

    for (let y = 0; y < outHeight; y++) {
      const v = y / (outHeight - 1 || 1);
      const lx = p0.x + (p3.x - p0.x) * v;
      const ly = p0.y + (p3.y - p0.y) * v;
      const rx = p1.x + (p2.x - p1.x) * v;
      const ry = p1.y + (p2.y - p1.y) * v;

      for (let x = 0; x < outWidth; x++) {
        const u = x / (outWidth - 1 || 1);
        const sx = Math.min(sw - 1, Math.max(0, Math.round(lx + (rx - lx) * u)));
        const sy = Math.min(sh - 1, Math.max(0, Math.round(ly + (ry - ly) * u)));
        const sIdx = (sy * sw + sx) * 4;
        const dIdx = (y * outWidth + x) * 4;
        dPix[dIdx] = sPix[sIdx];
        dPix[dIdx + 1] = sPix[sIdx + 1];
        dPix[dIdx + 2] = sPix[sIdx + 2];
        dPix[dIdx + 3] = sPix[sIdx + 3];
      }
    }
    dCtx.putImageData(dstData, 0, 0);
    return dstCanvas;
  },

  // Smart client-side Background Remover (border-sampled flood fill + soft edge feathering)
  removeBackgroundSmart(srcImg, options = {}) {
    const mode = options.mode || "person";
    const tolerance = options.tolerance || (mode === "person" ? 46 : 38);
    const feather = options.feather || 14;
    const maxDim = 900;
    let w = srcImg.naturalWidth || srcImg.width;
    let h = srcImg.naturalHeight || srcImg.height;
    if (w > maxDim || h > maxDim) {
      const scale = maxDim / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(srcImg, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const samples = [];
    const step = Math.max(2, Math.floor(w / 24));
    for (let x = 0; x < w; x += step) {
      const idx = x * 4;
      samples.push([d[idx], d[idx + 1], d[idx + 2]]);
    }
    for (let y = 0; y < Math.floor(h * 0.7); y += step) {
      const idxL = (y * w) * 4;
      const idxR = (y * w + (w - 1)) * 4;
      samples.push([d[idxL], d[idxL + 1], d[idxL + 2]]);
      samples.push([d[idxR], d[idxR + 1], d[idxR + 2]]);
    }

    let avgR = 0, avgG = 0, avgB = 0;
    samples.forEach(s => { avgR += s[0]; avgG += s[1]; avgB += s[2]; });
    avgR /= samples.length; avgG /= samples.length; avgB /= samples.length;

    const visited = new Uint8Array(w * h);
    const mask = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;

    const colorDist = (idx, r2, g2, b2) => {
      const dr = d[idx] - r2, dg = d[idx + 1] - g2, db = d[idx + 2] - b2;
      return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
    };

    const seed = (x, y) => {
      const pos = y * w + x;
      if (visited[pos]) return;
      const idx = pos * 4;
      if (colorDist(idx, avgR, avgG, avgB) < tolerance * 1.45) {
        visited[pos] = 1;
        mask[pos] = 1;
        queue[tail++] = pos;
      }
    };

    for (let x = 0; x < w; x++) { seed(x, 0); if (mode !== "person") seed(x, h - 1); }
    for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

    const dirs = [-1, 1, -w, w];
    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const cIdx = cur * 4;
      const cr = d[cIdx], cg = d[cIdx + 1], cb = d[cIdx + 2];

      for (let k = 0; k < 4; k++) {
        const next = cur + dirs[k];
        if (next < 0 || next >= w * h || visited[next]) continue;
        const nx = next % w;
        if (Math.abs(nx - cx) > 1) continue;
        const nIdx = next * 4;
        const distBg = colorDist(nIdx, avgR, avgG, avgB);
        const distLocal = colorDist(nIdx, cr, cg, cb);
        const inCorePerson = mode === "person" && nx > w * 0.28 && nx < w * 0.72 && cy > h * 0.25;
        const thresh = inCorePerson ? tolerance * 0.68 : tolerance;
        if (distBg < thresh || (distLocal < 14 && distBg < thresh * 1.35)) {
          visited[next] = 1;
          mask[next] = 1;
          queue[tail++] = next;
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      if (mask[i] === 1) {
        d[idx + 3] = 0;
      } else if (feather > 0) {
        let bgNeighbors = 0;
        if (i > 0 && mask[i - 1]) bgNeighbors++;
        if (i + 1 < w * h && mask[i + 1]) bgNeighbors++;
        if (i >= w && mask[i - w]) bgNeighbors++;
        if (i + w < w * h && mask[i + w]) bgNeighbors++;
        if (bgNeighbors > 0) {
          d[idx + 3] = Math.max(40, 255 - bgNeighbors * Math.min(55, feather * 3));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }
};
