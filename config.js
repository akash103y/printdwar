/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Core Configuration & Real-Time Store
   Supports instant local/multi-tab sync (BroadcastChannel + localStorage)
   and optional Firebase Firestore/Storage hook for multi-device cloud sync.
   ========================================================================== */

const APP_CONFIG = {
  brandName: "ScanSePrint",
  tagline: "QR Printing for Local Shops & Cyber Cafes",
  version: "2.0.0-Pro",
  defaultShop: {
    id: "shop_akash_01",
    name: "Akash yadav",
    owner: "Akash yadav",
    phone: "9876543210",
    email: "akash@printdwar.in",
    address: "Main Market, Cyber Cafe & Print Counter",
    upiId: "akashyadav@upi",
    servicesLine: "PDF · Photos · Aadhaar · Forms · Resume",
    freeMode: true, // When true shows "Free" like in demo; turn off in Shop Settings for live pricing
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
    language: "en", // 'en' | 'hi'
    logoDataUrl: "",
    trialEndsAt: Date.now() + 22 * 60 * 60 * 1000 // 22 hours left
  },
  // Optional: Paste your Firebase config here to enable multi-device cloud sync
  firebase: {
    enabled: false,
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  }
};

/* ---------- Real-Time Local + Cross-Tab Data Store ---------- */
const STORAGE_KEYS = {
  SHOP: "ssp_shop_profile_v2",
  ORDERS: "ssp_orders_v2",
  USER: "ssp_auth_user_v2",
  NOTIFS: "ssp_notifications_v2",
  STUDIO_BRIDGE: "ssp_studio_bridge_v2",
  SCAN_BRIDGE: "ssp_scan_bridge_v2",
  QR_CUSTOM: "ssp_qr_custom_v2"
};

const SSP_CHANNEL = typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("scanseprint_realtime_v2")
  : null;

const Store = {
  getShop() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SHOP);
      return saved ? { ...APP_CONFIG.defaultShop, ...JSON.parse(saved) } : { ...APP_CONFIG.defaultShop };
    } catch {
      return { ...APP_CONFIG.defaultShop };
    }
  },

  saveShop(shopData) {
    const updated = { ...this.getShop(), ...shopData };
    localStorage.setItem(STORAGE_KEYS.SHOP, JSON.stringify(updated));
    this.broadcast("SHOP_UPDATED", updated);
    return updated;
  },

  getOrders() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ORDERS);
      if (raw) return JSON.parse(raw);
      // Seed realistic initial orders matching the demo
      const seeded = this.seedInitialOrders();
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(seeded));
      return seeded;
    } catch {
      return [];
    }
  },

  seedInitialOrders() {
    const now = Date.now();
    return [
      {
        id: "ORD-2",
        token: 2,
        pickupCode: "P94B72E1",
        fileName: "passport-photo-35x45-15.pdf",
        summary: "15 passport photos, 1 copy",
        pages: 1,
        copies: 1,
        colorMode: "Colour",
        paperSize: "A4 portrait",
        sides: "Single-sided",
        amount: 0,
        isFree: true,
        status: "ready", // 'new' | 'ready' | 'completed'
        tag: "Customer · Passport Studio",
        type: "passport",
        previewDataUrl: "",
        createdAt: now - 42 * 60 * 1000
      },
      {
        id: "ORD-1",
        token: 1,
        pickupCode: "A18C44D2",
        fileName: "id-card-front-back.pdf",
        summary: "1 page, 1 copy",
        pages: 1,
        copies: 1,
        colorMode: "Colour",
        paperSize: "A4 portrait",
        sides: "Single-sided",
        amount: 0,
        isFree: true,
        status: "completed",
        tag: "Customer · Auto-cropped",
        type: "idcard",
        previewDataUrl: "",
        createdAt: now - 58 * 60 * 1000
      }
    ];
  },

  saveOrders(orders) {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    this.broadcast("ORDERS_UPDATED", { count: orders.length });
  },

  addOrder(orderInput) {
    const orders = this.getOrders();
    const maxToken = orders.reduce((max, o) => Math.max(max, o.token || 0), 0);
    const nextToken = maxToken + 1;
    const pickupCode = Math.random().toString(16).substring(2, 10).toUpperCase();
    const newOrder = {
      id: "ORD-" + nextToken + "-" + Date.now().toString(36),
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
    // Keep storage within browser limits (trim oldest preview blobs if > 25 orders)
    if (orders.length > 25) {
      orders.slice(20).forEach(o => { o.previewDataUrl = ""; });
    }
    this.saveOrders(orders);
    this.addNotification(`New print order #${nextToken}: ${newOrder.fileName}`);
    this.broadcast("NEW_ORDER", newOrder);
    return newOrder;
  },

  updateOrderStatus(orderId, newStatus) {
    const orders = this.getOrders();
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].status = newStatus;
      orders[idx].updatedAt = Date.now();
      this.saveOrders(orders);
      this.broadcast("ORDER_STATUS_CHANGED", { id: orderId, status: newStatus, token: orders[idx].token });
      return orders[idx];
    }
    return null;
  },

  getOrderById(orderId) {
    return this.getOrders().find(o => o.id === orderId) || null;
  },

  getNotifications() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTIFS) || "[]");
    } catch {
      return [];
    }
  },

  addNotification(text) {
    const list = this.getNotifications();
    list.unshift({ id: Date.now(), text, read: false, time: Date.now() });
    localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(list.slice(0, 20)));
  },

  markAllNotificationsRead() {
    const list = this.getNotifications().map(n => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(list));
  },

  broadcast(type, payload) {
    if (SSP_CHANNEL) {
      try {
        SSP_CHANNEL.postMessage({ type, payload, ts: Date.now() });
      } catch (e) { /* ignore */ }
    }
  },

  onEvent(callback) {
    if (SSP_CHANNEL) {
      SSP_CHANNEL.addEventListener("message", (e) => callback(e.data));
    }
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEYS.ORDERS) {
        callback({ type: "ORDERS_UPDATED", payload: null });
      } else if (e.key === STORAGE_KEYS.SHOP) {
        callback({ type: "SHOP_UPDATED", payload: this.getShop() });
      }
    });
  },

  // Audio chime for new orders using Web Audio API (no external mp3 required)
  playOrderChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.28);
      });
    } catch { /* ignore autoplay restrictions */ }
  }
};

/* ---------- Formatting Utilities ---------- */
function formatTimeAgo(ts) {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const d = new Date(ts);
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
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
  }, 3200);
}

/* ---------- Client-Side Image Processing Helpers ---------- */
const ImageUtils = {
  // Apply Scan filters: 'original' | 'saaf' (clean color) | 'bw' (high contrast B&W) | 'grayscale' | 'sharp'
  applyScanFilter(canvas, filterType, fineTune = null) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;

    const brightness = fineTune ? (fineTune.brightness - 100) * 2.0 : 0;
    const contrastVal = fineTune ? fineTune.contrast / 100 : 1;
    const threshold = fineTune ? fineTune.threshold : 155;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];

      if (filterType === "saaf" || filterType === "colour") {
        // Clean document scan: boost whites, deepen ink, slightly boost saturation
        r = Math.min(255, Math.max(0, (r - 128) * 1.28 + 142));
        g = Math.min(255, Math.max(0, (g - 128) * 1.28 + 142));
        b = Math.min(255, Math.max(0, (b - 128) * 1.28 + 142));
        if (r > 215 && g > 215 && b > 215) { r = g = b = 255; }
      } else if (filterType === "bw") {
        // Adaptive-style crisp B&W scan
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const val = lum > threshold ? 255 : (lum < threshold - 45 ? 18 : Math.min(255, Math.max(0, (lum - (threshold - 45)) * 5.2)));
        r = g = b = val;
      } else if (filterType === "grayscale") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = Math.min(255, Math.max(0, (lum - 128) * 1.15 + 132));
      } else if (filterType === "sharp") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const val = lum > 168 ? 255 : lum * 0.72;
        r = g = b = val;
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

    // Bilinear quad mapping (fast & smooth in pure JS without OpenCV.js 8MB download)
    const p0 = { x: corners[0].x * sw, y: corners[0].y * sh }; // TL
    const p1 = { x: corners[1].x * sw, y: corners[1].y * sh }; // TR
    const p2 = { x: corners[2].x * sw, y: corners[2].y * sh }; // BR
    const p3 = { x: corners[3].x * sw, y: corners[3].y * sh }; // BL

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
    const mode = options.mode || "person"; // 'person' | 'other'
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

    // Sample border pixels (top, left, right edges) to estimate background colors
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

    // Compute median/dominant background color
    let avgR = 0, avgG = 0, avgB = 0;
    samples.forEach(s => { avgR += s[0]; avgG += s[1]; avgB += s[2]; });
    avgR /= samples.length; avgG /= samples.length; avgB /= samples.length;

    // Flood-fill from borders so interior skin/clothes are protected!
    const visited = new Uint8Array(w * h);
    const mask = new Uint8Array(w * h); // 1 = background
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
        // Protect center-bottom torso area slightly in person mode
        const inCorePerson = mode === "person" && nx > w * 0.28 && nx < w * 0.72 && cy > h * 0.25;
        const thresh = inCorePerson ? tolerance * 0.68 : tolerance;
        if (distBg < thresh || (distLocal < 14 && distBg < thresh * 1.35)) {
          visited[next] = 1;
          mask[next] = 1;
          queue[tail++] = next;
        }
      }
    }

    // Apply alpha with soft edge feathering
    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      if (mask[i] === 1) {
        d[idx + 3] = 0;
      } else if (feather > 0) {
        // Check if adjacent to background for anti-aliased edge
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
