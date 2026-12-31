/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Core Configuration, Real Auth,
   Zero-Config Cross-Device Live Relay (MQTT WSS + Optional Firebase RTDB),
   & HD Document / Aadhaar Auto-Crop + Homography + Sharp Scan Engine
   v4.0 — 100% Free Edition — WhatsApp Support: +91 6377625255
   ========================================================================== */

/* ==========================================================================
   PRIVATE FIREBASE BACKEND CONFIG (100% Free Google Spark Plan)
   Apne Firebase Console -> Project Settings -> Web App se 7 lines yahan paste karein.
   Paste karte hi sabhi dukandaron ka data 100% PRIVATE & ENCRYPTED ho jayega!
   ========================================================================== */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB6ANzzdq7EHuden0LMKbylAb2xm10V8Fc",
  authDomain: "printdwar-90630.firebaseapp.com",
  databaseURL: "https://printdwar-90630-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "printdwar-90630",
  storageBucket: "printdwar-90630.firebasestorage.app",
  messagingSenderId: "989806297821",
  appId: "1:989806297821:web:7f04e015330d5770da5134"
};

const FirebaseBackend = {
  app: null,
  auth: null,
  db: null,
  _inited: false,

  isConfigured() {
    return Boolean(
      FIREBASE_CONFIG &&
      FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.databaseURL &&
      typeof firebase !== "undefined"
    );
  },

  init() {
    if (!this.isConfigured()) return false;
    if (this._inited) return true;
    try {
      this.app = firebase.apps && firebase.apps.length
        ? firebase.apps[0]
        : firebase.initializeApp(FIREBASE_CONFIG);
      this.auth = firebase.auth();
      this.db = firebase.database();
      this._inited = true;
      return true;
    } catch (err) {
      console.error("Firebase init error:", err);
      return false;
    }
  },

  waitForAuthUser(timeoutMs = 4500) {
    if (!this.init()) return Promise.resolve(null);
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(this.auth.currentUser || null); } }, timeoutMs);
      const unsub = this.auth.onAuthStateChanged((user) => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          unsub();
          resolve(user || null);
        }
      });
    });
  },

  _friendlyError(err) {
    const code = err?.code || "";
    if (code === "auth/email-already-in-use") return "Is email se account pehle se bana hua hai. 'Sign in' karein.";
    if (code === "auth/user-not-found" || code === "auth/invalid-credential") return "Email ya password galat hai. Dobara check karein.";
    if (code === "auth/wrong-password") return "Galat password. Dobara check karein.";
    if (code === "auth/weak-password") return "Password kam se kam 6 aksharon ka rakhein.";
    if (code === "auth/invalid-email") return "Sahi email address dalein.";
    return err?.message || "Authentication error. Dobara try karein.";
  },

  async registerShop({ name, email, phone, password }) {
    if (!this.init()) return { ok: false, error: "Firebase configured nahi hai." };
    try {
      const cred = await this.auth.createUserWithEmailAndPassword(email, password);
      const uid = cred.user.uid;
      const freshShop = {
        ...DEFAULT_EMPTY_SHOP,
        id: uid,
        name: (name || "").trim(),
        owner: (name || "").trim(),
        email: (email || "").trim().toLowerCase(),
        phone: (phone || "").trim(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      await this.saveShopProfile(uid, freshShop);
      return { ok: true, uid, shop: freshShop };
    } catch (err) {
      return { ok: false, error: this._friendlyError(err) };
    }
  },

  async loginShop({ email, password }) {
    if (!this.init()) return { ok: false, error: "Firebase configured nahi hai." };
    try {
      const cred = await this.auth.signInWithEmailAndPassword(email, password);
      const uid = cred.user.uid;
      let shop = await this.loadShopProfile(uid);
      if (!shop) {
        shop = { ...DEFAULT_EMPTY_SHOP, id: uid, email: (email || "").trim().toLowerCase(), name: (email || "").split("@")[0] };
        await this.saveShopProfile(uid, shop);
      }
      return { ok: true, uid, shop };
    } catch (err) {
      return { ok: false, error: this._friendlyError(err) };
    }
  },

  async resetPassword(email) {
    if (!this.init()) return { ok: false, error: "Firebase configured nahi hai." };
    try {
      await this.auth.sendPasswordResetEmail(email);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this._friendlyError(err) };
    }
  },

  async logout() {
    if (this.init() && this.auth) {
      try { await this.auth.signOut(); } catch { /* ignore */ }
    }
  },

  async saveShopProfile(uid, shopData) {
    if (!this.init() || !uid) return false;
    const clean = { ...DEFAULT_EMPTY_SHOP, ...shopData, id: uid, updatedAt: Date.now() };
    const pub = {
      name: clean.name || "Print Shop",
      freeMode: Boolean(clean.freeMode),
      rates: clean.rates || DEFAULT_EMPTY_SHOP.rates,
      servicesLine: clean.servicesLine || DEFAULT_EMPTY_SHOP.servicesLine,
      updatedAt: clean.updatedAt
    };
    await Promise.all([
      this.db.ref(`shops/${uid}/profile`).set(clean),
      this.db.ref(`publicShops/${uid}`).set(pub)
    ]);
    return true;
  },

  async loadShopProfile(uid) {
    if (!this.init() || !uid) return null;
    try {
      const snap = await this.db.ref(`shops/${uid}/profile`).once("value");
      return snap.val() || null;
    } catch { return null; }
  },

  async fetchPublicShopInfo(shopId) {
    if (!this.init() || !shopId) return null;
    try {
      const snap = await this.db.ref(`publicShops/${shopId}`).once("value");
      return snap.val() || null;
    } catch { return null; }
  },

  async submitCustomerOrder(shopId, order) {
    if (!this.init() || !shopId || !order || !order.id) return false;
    let payload = { ...order };
    if (payload.previewDataUrl && payload.previewDataUrl.length > 420000) {
      payload.previewDataUrl = await LiveRelay._compressPreview(payload.previewDataUrl);
    }
    const statusObj = {
      id: order.id,
      token: order.token,
      status: order.status || "new",
      updatedAt: Date.now()
    };
    await Promise.all([
      this.db.ref(`shops/${shopId}/orders/${order.id}`).set(payload),
      this.db.ref(`orderStatus/${shopId}/${order.id}`).set(statusObj)
    ]);
    return true;
  },

  async updateOrderStatus(uid, orderId, status, token) {
    if (!this.init() || !uid || !orderId) return false;
    const now = Date.now();
    await Promise.all([
      this.db.ref(`shops/${uid}/orders/${orderId}`).update({ status, updatedAt: now }),
      this.db.ref(`orderStatus/${uid}/${orderId}`).set({ id: orderId, token: token || 0, status, updatedAt: now })
    ]);
    return true;
  },

  listenOrderStatus(shopId, orderId, cb) {
    if (!this.init() || !shopId || !orderId) return () => {};
    const ref = this.db.ref(`orderStatus/${shopId}/${orderId}`);
    const handler = (snap) => {
      const val = snap.val();
      if (val && cb) cb(val);
    };
    ref.on("value", handler);
    return () => ref.off("value", handler);
  },

  listenShopOrders(uid, { onOrder, onConnChange } = {}) {
    if (!this.init() || !uid) return () => {};
    const connRef = this.db.ref(".info/connected");
    const connHandler = (snap) => {
      if (onConnChange) onConnChange(snap.val() === true ? "online" : "connecting");
    };
    connRef.on("value", connHandler);

    const ordersRef = this.db.ref(`shops/${uid}/orders`);
    const addHandler = (snap) => { const v = snap.val(); if (v && onOrder) onOrder(v); };
    const chgHandler = (snap) => { const v = snap.val(); if (v && onOrder) onOrder(v); };
    ordersRef.on("child_added", addHandler);
    ordersRef.on("child_changed", chgHandler);

    return () => {
      connRef.off("value", connHandler);
      ordersRef.off("child_added", addHandler);
      ordersRef.off("child_changed", chgHandler);
    };
  },

  async cleanupExpiredOrders(uid, maxHours = 24) {
    if (!this.init() || !uid) return 0;
    const cutoff = Date.now() - Math.max(1, Number(maxHours) || 24) * 3600 * 1000;
    try {
      const snap = await this.db.ref(`shops/${uid}/orders`).once("value");
      const all = snap.val() || {};
      let removed = 0;
      const tasks = [];
      for (const [oid, ord] of Object.entries(all)) {
        if (ord && ord.createdAt && ord.createdAt < cutoff) {
          tasks.push(this.db.ref(`shops/${uid}/orders/${oid}`).remove());
          tasks.push(this.db.ref(`orderStatus/${uid}/${oid}`).remove());
          removed++;
        }
      }
      await Promise.all(tasks);
      return removed;
    } catch { return 0; }
  }
};

const APP_CONFIG = {
  brandName: "ScanSePrint",
  tagline: "100% Free QR Printing for Local Shops & Cyber Cafes",
  version: "10.0.0-PrivateFirebase-Pro",
  supportWhatsApp: "916377625255",
  supportPhoneDisplay: "6377625255",
  // Optional private Firebase Realtime Database URL (built-in Live Relay works without it!)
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
  ? new BroadcastChannel("scanseprint_realtime_v4")
  : null;

/* ---------- Audio Chime + Vibration (Auto-unlocked on first gesture) ---------- */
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

/* ==========================================================================
   ZERO-CONFIG CROSS-DEVICE LIVE RELAY (MQTT over Secure WebSockets)
   Works across Chrome <-> Samsung Internet & Customer Phone <-> Shop PC
   with zero signup, zero API keys, and automatic port-443 failover!
   ========================================================================== */
const LiveRelay = {
  // Unified EMQX Public WSS Broker (proven Live on Chrome, JioSphere, Samsung & Safari)
  brokerUrl: "wss://broker.emqx.io:8084/mqtt",
  ntfyBase: "https://ntfy.sh",
  client: null,
  connected: false,
  ntfyReady: false,
  shopId: "",
  role: "shop",
  onOrderCb: null,
  onPreviewCb: null,
  onStatusCb: null,
  onConnChangeCb: null,
  pendingPublishes: [],
  chunkBuffers: {},
  ntfyPollTimer: null,
  seenNtfyIds: new Set(),

  _ntfyTopic(shopId) {
    // Deterministic HTTPS Port-443 topic per shop
    const clean = String(shopId || "default").replace(/[^a-zA-Z0-9_-]/g, "");
    return `printdwar_v8_${clean}`;
  },

  connect(shopId, role = "shop", callbacks = {}) {
    if (!shopId) {
      this._notifyConn("offline");
      return;
    }
    this.shopId = shopId;
    this.role = role;
    this.onOrderCb = callbacks.onOrder || null;
    this.onPreviewCb = callbacks.onPreview || null;
    this.onStatusCb = callbacks.onStatus || null;
    this.onConnChangeCb = callbacks.onConnChange || null;

    this._notifyConn("connecting");

    // 1. Start HTTPS Port-443 ntfy.sh polling immediately (zero CORS preflight, works in EVERY browser!)
    this._startNtfySync();

    // 2. Connect Unified EMQX MQTT WSS for instant sub-second push & full HD preview chunks
    if (typeof mqtt !== "undefined") {
      this._connectMqtt();
    }
  },

  async pollNtfyOnce() {
    if (!this.shopId) return;
    try {
      const topic = this._ntfyTopic(this.shopId);
      // Simple GET with query cache-buster (NO custom headers / NO cache:"no-store" -> zero CORS preflight!)
      const res = await fetch(`${this.ntfyBase}/${topic}/json?poll=1&since=all&_t=${Date.now()}`);
      if (!res.ok) return;
      if (!this.ntfyReady) {
        this.ntfyReady = true;
        this._notifyConn("online");
      }
      const text = await res.text();
      if (!text.trim()) return;
      const lines = text.trim().split("\n");
      for (const line of lines) {
        try {
          const msg = JSON.parse(line);
          if (!msg || !msg.id || this.seenNtfyIds.has(msg.id)) continue;
          this.seenNtfyIds.add(msg.id);
          if (!msg.message || typeof msg.message !== "string") continue;
          if (!msg.message.startsWith("SSP|")) continue;
          const payload = JSON.parse(msg.message.slice(4));
          if (payload.kind === "order" && payload.order && this.role === "shop" && this.onOrderCb) {
            this.onOrderCb(payload.order);
          } else if (payload.kind === "status" && payload.id && this.onStatusCb) {
            this.onStatusCb(payload);
          }
        } catch { /* ignore non-SSP lines */ }
      }
    } catch { /* ignore transient network hiccups */ }
  },

  _startNtfySync() {
    if (this.ntfyPollTimer) clearInterval(this.ntfyPollTimer);
    this.pollNtfyOnce();
    this.ntfyPollTimer = setInterval(() => this.pollNtfyOnce(), 3000);
  },

  forceSync() {
    this.pollNtfyOnce();
    if (!this.connected && typeof mqtt !== "undefined" && this.shopId && !this.client) {
      this._connectMqtt();
    }
  },

  _connectMqtt() {
    if (this.client) {
      try { this.client.end(true); } catch { /* ignore */ }
      this.client = null;
    }
    const clientId = "ssp8_" + this.role + "_" + Math.random().toString(36).slice(2, 10);

    try {
      const client = mqtt.connect(this.brokerUrl, {
        clientId,
        clean: true,
        connectTimeout: 8000,
        reconnectPeriod: 3500,
        keepalive: 30
      });
      this.client = client;

      client.on("connect", () => {
        this.connected = true;
        this._notifyConn("online");

        const base = `printdwar/v8/${this.shopId}`;
        if (this.role === "shop") {
          client.subscribe(`${base}/meta/+`, { qos: 1 });
          client.subscribe(`${base}/chunk/+/+`, { qos: 1 });
          client.subscribe(`${base}/status/+`, { qos: 1 });
        } else {
          client.subscribe(`${base}/status/+`, { qos: 1 });
        }

        while (this.pendingPublishes.length > 0) {
          const item = this.pendingPublishes.shift();
          client.publish(item.topic, item.payload, { qos: 1, retain: item.retain });
        }
      });

      client.on("message", (topic, messageBuf) => {
        try {
          const raw = messageBuf.toString();
          if (!raw) return;
          const data = JSON.parse(raw);
          if (topic.includes("/meta/") && this.onOrderCb) {
            this.onOrderCb(data);
            const buf = this.chunkBuffers[data.id];
            if (buf && buf.done && buf.dataUrl && this.onPreviewCb) {
              this.onPreviewCb(data.id, buf.dataUrl);
            }
          } else if (topic.includes("/chunk/")) {
            const { id, idx: cIdx, total, data: part } = data;
            if (!id || total <= 0) return;
            if (!this.chunkBuffers[id]) {
              this.chunkBuffers[id] = { total, parts: new Array(total), received: 0, done: false, dataUrl: "" };
            }
            const buf = this.chunkBuffers[id];
            if (buf.parts[cIdx] === undefined) {
              buf.parts[cIdx] = part;
              buf.received++;
            }
            if (buf.received === buf.total && !buf.done) {
              buf.done = true;
              buf.dataUrl = buf.parts.join("");
              if (this.onPreviewCb) this.onPreviewCb(id, buf.dataUrl);
            }
          } else if (topic.includes("/status/") && this.onStatusCb) {
            this.onStatusCb(data);
          }
        } catch { /* ignore */ }
      });

      client.on("offline", () => {
        this.connected = false;
        this._notifyConn(this.ntfyReady ? "online" : "connecting");
      });
    } catch {
      this._notifyConn(this.ntfyReady ? "online" : "offline");
    }
  },

  _makeMiniThumb(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl || typeof document === "undefined") { resolve(""); return; }
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 160;
          const sc = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1);
          const c = document.createElement("canvas");
          c.width = Math.max(24, Math.round(img.naturalWidth * sc));
          c.height = Math.max(24, Math.round(img.naturalHeight * sc));
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.42));
        } catch { resolve(""); }
      };
      img.onerror = () => resolve("");
      img.src = dataUrl;
    });
  },

  _compressPreview(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl || dataUrl.length < 95000) { resolve(dataUrl || ""); return; }
      const img = new Image();
      img.onload = () => {
        const maxSide = 1100;
        const sc = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1);
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * sc);
        c.height = Math.round(img.naturalHeight * sc);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.80));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  },

  _publishRaw(topic, payload, retain = true) {
    if (this.client && this.connected) {
      this.client.publish(topic, payload, { qos: 1, retain });
      return true;
    }
    this.pendingPublishes.push({ topic, payload, retain });
    return false;
  },

  async publishOrder(shopId, order) {
    if (!shopId || !order) return false;
    const meta = { ...order, previewDataUrl: "" };

    // CHANNEL 1 (100% Universal HTTPS Port 443 — plain text SSP| prefix, zero CORS preflight!)
    try {
      const ntfyOrder = { ...meta };
      if (order.previewDataUrl) {
        const mini = await this._makeMiniThumb(order.previewDataUrl);
        if (mini) {
          const testBody = "SSP|" + JSON.stringify({ kind: "order", order: { ...meta, previewDataUrl: mini } });
          if (testBody.length < 3600) ntfyOrder.previewDataUrl = mini;
        }
      }
      await fetch(`${this.ntfyBase}/${this._ntfyTopic(shopId)}`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "SSP|" + JSON.stringify({ kind: "order", order: ntfyOrder })
      });
    } catch { /* fallback to EMQX MQTT */ }

    // CHANNEL 2 (Unified EMQX WSS — delivers instant order + full HD preview chunks!)
    if (!this.client && typeof mqtt !== "undefined") this.connect(shopId, "customer");
    if (!this.connected) {
      await new Promise((res) => {
        let w = 0;
        const iv = setInterval(() => {
          w += 200;
          if (this.connected || w >= 3500) { clearInterval(iv); res(); }
        }, 200);
      });
    }

    const base = `printdwar/v8/${shopId}`;
    this._publishRaw(`${base}/meta/${order.id}`, JSON.stringify(meta), true);

    if (order.previewDataUrl) {
      const compactUrl = await this._compressPreview(order.previewDataUrl);
      const chunkSize = 18000;
      const total = Math.ceil(compactUrl.length / chunkSize);
      for (let i = 0; i < total; i++) {
        const chunkPayload = JSON.stringify({
          id: order.id,
          idx: i,
          total,
          data: compactUrl.slice(i * chunkSize, (i + 1) * chunkSize)
        });
        this._publishRaw(`${base}/chunk/${order.id}/${i}`, chunkPayload, true);
      }
    }
    return true;
  },

  publishStatus(shopId, orderId, status, token) {
    if (!shopId || !orderId) return;
    const stObj = { kind: "status", id: orderId, status, token, updatedAt: Date.now() };
    fetch(`${this.ntfyBase}/${this._ntfyTopic(shopId)}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "SSP|" + JSON.stringify(stObj)
    }).catch(() => {});
    this._publishRaw(`printdwar/v8/${shopId}/status/${orderId}`, JSON.stringify(stObj), true);
  },

  _notifyConn(state) {
    if (this.onConnChangeCb) this.onConnChangeCb(state);
  }
};

/* ==========================================================================
   CROSS-BROWSER CLOUD ACCOUNT & SHOP PROFILE SYNC (v9.0)
   Syncs hashed credentials + shop settings across PC, Chrome & JioBrowser
   via ntfy.sh HTTPS + EMQX Retained MQTT + optional Firebase RTDB.
   ========================================================================== */
async function hashPassword(email, password) {
  const input = `${(email || "").trim().toLowerCase()}:${password || ""}:printdwar_v9_salt`;
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* fallback below */ }
  // Deterministic non-crypto fallback (only if non-HTTPS local file)
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i * 13); h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return "fb_" + h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

const CloudProfile = {
  _acctTopic(shopId) {
    const clean = String(shopId || "default").replace(/[^a-zA-Z0-9_-]/g, "");
    return `printdwar_v9_acct_${clean}`;
  },

  _compactShop(shop) {
    const s = { ...DEFAULT_EMPTY_SHOP, ...(shop || {}) };
    // Keep payload compact (<2.5 KB) by omitting large base64 logo from relay
    if (s.logoDataUrl && s.logoDataUrl.length > 1200) s.logoDataUrl = "";
    return s;
  },

  async push(shopId, accountRec, shopData) {
    if (!shopId || !accountRec) return false;
    const record = {
      kind: "profile",
      shopId,
      email: (accountRec.email || "").trim().toLowerCase(),
      name: accountRec.name || shopData?.name || "",
      phone: accountRec.phone || shopData?.phone || "",
      passwordHash: accountRec.passwordHash || "",
      shop: this._compactShop(shopData),
      updatedAt: Date.now()
    };
    const jsonStr = JSON.stringify(record);

    // 1. HTTPS Port-443 ntfy.sh (zero CORS preflight)
    const p1 = fetch(`${LiveRelay.ntfyBase}/${this._acctTopic(shopId)}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "SSP_ACCT|" + jsonStr
    }).catch(() => {});

    // 2. EMQX Retained MQTT Message (stays on broker for any new browser/PC!)
    const p2 = (async () => {
      try {
        const mqttTopic = `printdwar/v9/profile/${shopId}`;
        if (LiveRelay.client && LiveRelay.connected) {
          LiveRelay.client.publish(mqttTopic, jsonStr, { qos: 1, retain: true });
        } else if (typeof mqtt !== "undefined") {
          await new Promise((resolve) => {
            let done = false;
            const finish = () => { if (!done) { done = true; resolve(); } };
            const t = setTimeout(finish, 3200);
            const c = mqtt.connect(LiveRelay.brokerUrl, {
              clientId: "ssp9_pub_" + Math.random().toString(36).slice(2, 9),
              clean: true,
              connectTimeout: 3000,
              reconnectPeriod: 0
            });
            c.on("connect", () => {
              c.publish(mqttTopic, jsonStr, { qos: 1, retain: true }, () => {
                clearTimeout(t);
                try { c.end(true); } catch {}
                finish();
              });
            });
            c.on("error", () => { clearTimeout(t); try { c.end(true); } catch {}; finish(); });
          });
        }
      } catch { /* ignore */ }
    })();

    // 3. Optional Firebase RTDB (permanent lifetime storage)
    const dbUrl = Store.getCloudDbUrl(shopId);
    const p3 = dbUrl
      ? fetch(`${dbUrl}/shops/${encodeURIComponent(shopId)}/profile.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: jsonStr
        }).catch(() => {})
      : Promise.resolve();

    await Promise.all([p1, p2, p3]);
    return true;
  },

  async fetch(shopId) {
    if (!shopId) return null;
    const candidates = [];

    // 1. Optional Firebase RTDB
    const dbUrl = Store.getCloudDbUrl(shopId);
    const pFb = dbUrl
      ? fetch(`${dbUrl}/shops/${encodeURIComponent(shopId)}/profile.json`)
          .then(r => r.ok ? r.json() : null)
          .then(d => { if (d && d.kind === "profile") candidates.push(d); })
          .catch(() => {})
      : Promise.resolve();

    // 2. HTTPS ntfy.sh (since=all)
    const pNtfy = fetch(`${LiveRelay.ntfyBase}/${this._acctTopic(shopId)}/json?poll=1&since=all&_t=${Date.now()}`)
      .then(r => r.ok ? r.text() : "")
      .then(txt => {
        if (!txt.trim()) return;
        for (const line of txt.trim().split("\n")) {
          try {
            const msg = JSON.parse(line);
            if (msg && typeof msg.message === "string" && msg.message.startsWith("SSP_ACCT|")) {
              const rec = JSON.parse(msg.message.slice(9));
              if (rec && rec.kind === "profile") candidates.push(rec);
            }
          } catch { /* ignore */ }
        }
      })
      .catch(() => {});

    // 3. EMQX Retained MQTT (fast 2.4s read)
    const pMqtt = (async () => {
      if (typeof mqtt === "undefined") return;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const timer = setTimeout(() => { try { c.end(true); } catch {}; finish(); }, 2400);
        const mqttTopic = `printdwar/v9/profile/${shopId}`;
        const c = mqtt.connect(LiveRelay.brokerUrl, {
          clientId: "ssp9_get_" + Math.random().toString(36).slice(2, 9),
          clean: true,
          connectTimeout: 2200,
          reconnectPeriod: 0
        });
        c.on("connect", () => {
          c.subscribe(mqttTopic, { qos: 1 });
        });
        c.on("message", (t, buf) => {
          try {
            const rec = JSON.parse(buf.toString());
            if (rec && rec.kind === "profile") candidates.push(rec);
          } catch { /* ignore */ }
          clearTimeout(timer);
          try { c.end(true); } catch {}
          finish();
        });
        c.on("error", () => { clearTimeout(timer); try { c.end(true); } catch {}; finish(); });
      });
    })();

    await Promise.all([pFb, pNtfy, pMqtt]);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return candidates[0];
  }
};

/* ---------- Auth + Multi-Shop + Real-Time Store ---------- */
function deriveShopIdFromEmail(email) {
  const clean = (email || "").trim().toLowerCase();
  if (!clean) return "default_shop";
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    h1 ^= ch; h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (ch + i * 7); h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return "shop_" + h1.toString(36).slice(0, 5) + h2.toString(36).slice(0, 5);
}

const Store = {
  getAccounts() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || "[]"); }
    catch { return []; }
  },

  saveAccounts(list) {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(list));
  },

  getSession() {
    try {
      const sess = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || "null");
      if (sess && sess.email && !sess.firebaseUid && !FirebaseBackend.isConfigured()) {
        const unifiedId = deriveShopIdFromEmail(sess.email);
        if (sess.shopId !== unifiedId) {
          // Migrate old random shopId data to unified email-derived shopId!
          const oldId = sess.shopId;
          const oldShop = localStorage.getItem(STORAGE_KEYS.SHOP_PREFIX + oldId);
          if (oldShop && !localStorage.getItem(STORAGE_KEYS.SHOP_PREFIX + unifiedId)) {
            const parsed = JSON.parse(oldShop);
            parsed.id = unifiedId;
            localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + unifiedId, JSON.stringify(parsed));
          }
          const oldOrders = localStorage.getItem(STORAGE_KEYS.ORDERS_PREFIX + oldId);
          if (oldOrders && !localStorage.getItem(STORAGE_KEYS.ORDERS_PREFIX + unifiedId)) {
            localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + unifiedId, oldOrders);
          }
          sess.shopId = unifiedId;
          localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sess));
          localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, unifiedId);
        }
      }
      return sess;
    } catch { return null; }
  },

  registerAccount({ name, email, phone, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    const accounts = this.getAccounts();
    if (accounts.some(a => a.email === cleanEmail)) {
      return { ok: false, error: "Is email se account pehle se bana hua hai. Sign in karein." };
    }
    const shopId = deriveShopIdFromEmail(cleanEmail);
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
    const unifiedId = deriveShopIdFromEmail(found.email);
    found.shopId = unifiedId;
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId: unifiedId, email: found.email, name: found.name, loggedInAt: Date.now() }));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, unifiedId);
    return { ok: true, account: found };
  },

  logout() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    if (FirebaseBackend.isConfigured()) FirebaseBackend.logout();
  },

  async registerAccountAsync({ name, email, phone, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    // PRIVATE FIREBASE MODE (100% isolated per shopkeeper)
    if (FirebaseBackend.isConfigured()) {
      const fb = await FirebaseBackend.registerShop({ name, email: cleanEmail, phone, password });
      if (!fb.ok) return fb;
      localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + fb.uid, JSON.stringify(fb.shop));
      localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + fb.uid, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId: fb.uid, email: cleanEmail, name: fb.shop.name, firebaseUid: fb.uid, loggedInAt: Date.now() }));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, fb.uid);
      return { ok: true, account: { shopId: fb.uid, email: cleanEmail, name: fb.shop.name }, fromCloud: true };
    }
    const shopId = deriveShopIdFromEmail(cleanEmail);
    const accounts = this.getAccounts();

    if (accounts.some(a => a.email === cleanEmail)) {
      return { ok: false, error: "Is email se account pehle se bana hua hai. 'Sign in' karein." };
    }

    // Check cloud so the same email is NEVER registered twice on a new PC or browser!
    const remote = await CloudProfile.fetch(shopId);
    if (remote && remote.email === cleanEmail && remote.passwordHash) {
      return { ok: false, error: "Is email se account pehle se registered hai. 'Sign in' tab par jaakar login karein." };
    }

    const passwordHash = await hashPassword(cleanEmail, password);
    const acc = {
      shopId,
      name: (name || "").trim(),
      email: cleanEmail,
      phone: (phone || "").trim(),
      passwordHash,
      createdAt: Date.now()
    };
    accounts.push(acc);
    this.saveAccounts(accounts);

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

    // Push immediately to cloud so PC & other browsers can sign in with the same email/password!
    await CloudProfile.push(shopId, acc, freshShop);
    return { ok: true, account: acc };
  },

  async loginAccountAsync({ email, password }) {
    const cleanEmail = (email || "").trim().toLowerCase();
    // PRIVATE FIREBASE MODE (100% isolated per shopkeeper)
    if (FirebaseBackend.isConfigured()) {
      const fb = await FirebaseBackend.loginShop({ email: cleanEmail, password });
      if (!fb.ok) return fb;
      localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + fb.uid, JSON.stringify(fb.shop));
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId: fb.uid, email: cleanEmail, name: fb.shop.name || cleanEmail.split("@")[0], firebaseUid: fb.uid, loggedInAt: Date.now() }));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, fb.uid);
      return { ok: true, account: { shopId: fb.uid, email: cleanEmail, name: fb.shop.name }, fromCloud: true };
    }
    const shopId = deriveShopIdFromEmail(cleanEmail);
    const pwHash = await hashPassword(cleanEmail, password);
    const accounts = this.getAccounts();
    const localFound = accounts.find(a => a.email === cleanEmail);

    // Always check cloud so PC / JioBrowser / Chrome share the exact same account & shop profile
    const remote = await CloudProfile.fetch(shopId);

    if (remote && remote.email === cleanEmail && remote.passwordHash) {
      if (remote.passwordHash !== pwHash) {
        return { ok: false, error: "Galat password. Dobara check karein." };
      }
      // Restore account & shop profile onto this browser!
      const restoredAcc = {
        shopId,
        name: remote.name || remote.shop?.name || cleanEmail.split("@")[0],
        email: cleanEmail,
        phone: remote.phone || remote.shop?.phone || "",
        passwordHash: remote.passwordHash,
        createdAt: localFound?.createdAt || remote.updatedAt || Date.now()
      };
      const idx = accounts.findIndex(a => a.email === cleanEmail);
      if (idx !== -1) accounts[idx] = restoredAcc;
      else accounts.push(restoredAcc);
      this.saveAccounts(accounts);

      const existingShop = this.getShop(shopId);
      const mergedShop = { ...DEFAULT_EMPTY_SHOP, ...existingShop, ...(remote.shop || {}), id: shopId, email: cleanEmail };
      localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + shopId, JSON.stringify(mergedShop));
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId, email: cleanEmail, name: mergedShop.name || restoredAcc.name, loggedInAt: Date.now() }));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, shopId);
      return { ok: true, account: restoredAcc, fromCloud: true };
    }

    // Fallback to local account (and automatically backfill it to cloud for other browsers!)
    if (!localFound) {
      return { ok: false, error: "Ye email registered nahi hai. Pehle 'Create account' karein." };
    }
    const localMatches = (localFound.passwordHash && localFound.passwordHash === pwHash)
      || (localFound.password && localFound.password === password);
    if (!localMatches) {
      return { ok: false, error: "Galat password. Dobara check karein." };
    }

    localFound.shopId = shopId;
    localFound.passwordHash = pwHash;
    delete localFound.password;
    this.saveAccounts(accounts);

    const shopData = this.getShop(shopId);
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ shopId, email: cleanEmail, name: shopData.name || localFound.name, loggedInAt: Date.now() }));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SHOP_ID, shopId);

    // Backfill existing local account + shop settings to cloud!
    CloudProfile.push(shopId, localFound, shopData).catch(() => {});
    return { ok: true, account: localFound, fromCloud: false };
  },

  async syncCurrentAccountToCloud() {
    const sess = this.getSession();
    if (!sess || !sess.shopId || !sess.email) return;
    const accounts = this.getAccounts();
    const acc = accounts.find(a => a.email === sess.email.toLowerCase());
    if (!acc) return;
    // Upgrade legacy plaintext password to SHA-256 hash before pushing
    if (!acc.passwordHash && acc.password) {
      acc.passwordHash = await hashPassword(acc.email, acc.password);
      delete acc.password;
      this.saveAccounts(accounts);
    }
    if (!acc.passwordHash) return;
    const shopData = this.getShop(sess.shopId);
    await CloudProfile.push(sess.shopId, acc, shopData);
  },

  async pullCloudProfileIfNewer() {
    const sess = this.getSession();
    if (!sess || !sess.shopId) return false;
    const remote = await CloudProfile.fetch(sess.shopId);
    if (!remote || !remote.shop) return false;
    const local = this.getShop(sess.shopId);
    if ((remote.updatedAt || 0) > (local._cloudUpdatedAt || 0)) {
      const merged = { ...DEFAULT_EMPTY_SHOP, ...local, ...remote.shop, id: sess.shopId, _cloudUpdatedAt: remote.updatedAt };
      localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + sess.shopId, JSON.stringify(merged));
      this.broadcast("SHOP_UPDATED", merged);
      return true;
    }
    return false;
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
    const updated = { ...this.getShop(id), ...shopData, id, _cloudUpdatedAt: Date.now() };
    localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + id, JSON.stringify(updated));
    this.broadcast("SHOP_UPDATED", updated);
    // Sync updated shop settings to cloud so PC, Chrome & JioBrowser stay identical!
    const sess = this.getSession();
    if (sess && sess.shopId === id) {
      if (FirebaseBackend.isConfigured()) {
        FirebaseBackend.saveShopProfile(id, updated).catch(() => {});
      } else {
        this.syncCurrentAccountToCloud().catch(() => {});
      }
    }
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
    // Cap preview storage to avoid localStorage 5MB quota errors
    if (orders.length > 18) orders.slice(15).forEach(o => { o.previewDataUrl = ""; });
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + id, JSON.stringify(orders));
    } catch {
      // If quota hit, drop oldest previews and retry
      orders.slice(6).forEach(o => { o.previewDataUrl = ""; });
      try { localStorage.setItem(STORAGE_KEYS.ORDERS_PREFIX + id, JSON.stringify(orders)); } catch { /* ignore */ }
    }
    this.broadcast("ORDERS_UPDATED", { shopId: id, count: orders.length });
  },

  // Merge an incoming remote order (from LiveRelay MQTT) cleanly into local store
  upsertRemoteOrder(order, shopId = null) {
    if (!order || !order.id) return { isNew: false, order: null };
    const id = shopId || this.getActiveShopId();
    const orders = this.getOrders(id);
    const existingIdx = orders.findIndex(o => o.id === order.id);
    if (existingIdx !== -1) {
      // Preserve newer status if already updated locally
      const existing = orders[existingIdx];
      const bestPreview = (existing.previewDataUrl && existing.previewDataUrl.length >= (order.previewDataUrl || "").length)
        ? existing.previewDataUrl
        : (order.previewDataUrl || existing.previewDataUrl || "");
      const merged = {
        ...order,
        previewDataUrl: bestPreview,
        status: (existing.updatedAt || 0) > (order.updatedAt || 0) ? existing.status : order.status
      };
      orders[existingIdx] = merged;
      this.saveOrders(orders, id);
      return { isNew: false, order: merged };
    }
    // Re-number token cleanly if collision with existing local token
    const maxToken = orders.reduce((m, o) => Math.max(m, o.token || 0), 0);
    if (!order.token || orders.some(o => o.token === order.token)) {
      order.token = maxToken + 1;
    }
    orders.unshift(order);
    orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    this.saveOrders(orders, id);
    this.addNotification(`New print order #${order.token}: ${order.fileName}`, id);
    return { isNew: true, order };
  },

  attachOrderPreview(orderId, previewDataUrl, shopId = null) {
    const id = shopId || this.getActiveShopId();
    const orders = this.getOrders(id);
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1 && previewDataUrl) {
      orders[idx].previewDataUrl = previewDataUrl;
      this.saveOrders(orders, id);
      return orders[idx];
    }
    return null;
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
      this.saveOrders(arr, id);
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
    this.saveOrders(orders, id);
    this.addNotification(`New print order #${nextToken}: ${newOrder.fileName}`, id);
    this.broadcast("NEW_ORDER", { shopId: id, order: newOrder });

    // 1. PRIVATE FIREBASE MODE (Zero-leak direct write — skips public relay completely!)
    if (FirebaseBackend.isConfigured()) {
      try {
        await FirebaseBackend.submitCustomerOrder(id, newOrder);
        newOrder._relaySent = true;
        return newOrder;
      } catch (err) {
        console.error("Private Firebase order submit failed:", err);
        newOrder._relaySent = false;
        return newOrder;
      }
    }

    // 2. Fallback Zero-Config Live Relay (only when Firebase is not configured)
    const relaySent = await LiveRelay.publishOrder(id, newOrder);
    newOrder._relaySent = relaySent;

    // 2. Optional Private Firebase Realtime DB Sync
    const dbUrl = this.getCloudDbUrl(id);
    if (dbUrl) {
      try {
        await fetch(`${dbUrl}/shops/${encodeURIComponent(id)}/orders/${encodeURIComponent(newOrder.id)}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newOrder)
        });
      } catch (err) {
        console.warn("Firebase write failed:", err);
      }
    }
    return newOrder;
  },

  async updateOrderStatus(orderId, newStatus, shopId = null, fromRemote = false) {
    const id = shopId || this.getActiveShopId();
    const orders = this.getOrders(id);
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].status = newStatus;
      orders[idx].updatedAt = Date.now();
      this.saveOrders(orders, id);
      this.broadcast("ORDER_STATUS_CHANGED", { shopId: id, id: orderId, status: newStatus, token: orders[idx].token });

      if (!fromRemote) {
        if (FirebaseBackend.isConfigured()) {
          FirebaseBackend.updateOrderStatus(id, orderId, newStatus, orders[idx].token).catch(() => {});
          return orders[idx];
        }
        LiveRelay.publishStatus(id, orderId, newStatus, orders[idx].token);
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
      if (navigator.vibrate) navigator.vibrate([180, 90, 220]);
      unlockAudioContext();
      const ctx = _audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      _audioCtx = ctx;
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      [587.33, 783.99, 987.77, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.35, now + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.4);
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
   HD DOCUMENT & AADHAAR / PAN CARD SCANNER ENGINE (v4.0)
   1. Connected-Component Largest White-Card Blob Detector (ignores wood desk/cloth!)
   2. True 8-DOF Projective Homography + Bilinear Interpolation (Zero Blur!)
   3. Gentle Illumination Normalization + Unsharp Mask Sharpening (Razor-Sharp Text!)
   ========================================================================== */
const ImageUtils = {
  // Finds the exact 4 corners of an Aadhaar/PAN/ID card even on wooden desks or patterned surfaces
  detectCardCorners(srcImg) {
    const sw = srcImg.naturalWidth || srcImg.width;
    const sh = srcImg.naturalHeight || srcImg.height;
    const maxS = 240;
    const scale = Math.min(maxS / sw, maxS / sh, 1);
    const w = Math.max(48, Math.round(sw * scale));
    const h = Math.max(48, Math.round(sh * scale));

    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(srcImg, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;

    // Build luminance histogram to find adaptive white-card paper threshold
    const lumArr = new Uint8Array(w * h);
    const satArr = new Float32Array(w * h);
    const hist = new Int32Array(256);

    for (let i = 0, p = 0; p < w * h; p++, i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
      const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      lumArr[p] = lum;
      satArr[p] = maxC > 0 ? (maxC - minC) / maxC : 0;
      hist[lum]++;
    }

    // Find 72nd percentile brightness (card paper is typically in the brightest 25-35% of the photo)
    let cum = 0, p72 = 175;
    const target = w * h * 0.72;
    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= target) { p72 = v; break; }
    }
    const brightThresh = Math.max(145, Math.min(205, p72 - 14));

    // Pass 1: Bright low-saturation card paper mask (perfect for Aadhaar, Voter ID, paper docs)
    const rawMask = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) {
      if (lumArr[p] >= brightThresh && satArr[p] < 0.28) rawMask[p] = 1;
    }

    // Morphological closing (dilate 2px then erode 1px) so dark text/photo inside card merges into 1 solid blob!
    const dil = new Uint8Array(w * h);
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        let hit = 0;
        for (let dy = -2; dy <= 2 && !hit; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (rawMask[(y + dy) * w + (x + dx)]) { hit = 1; break; }
          }
        }
        dil[y * w + x] = hit;
      }
    }
    const closed = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        closed[y * w + x] = (
          dil[y * w + x] && dil[y * w + x - 1] && dil[y * w + x + 1] &&
          dil[(y - 1) * w + x] && dil[(y + 1) * w + x]
        ) ? 1 : 0;
      }
    }

    const extractBestQuad = (mask) => {
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let bestPts = null;
      let bestArea = 0;

      for (let p = 0; p < w * h; p++) {
        if (!mask[p] || visited[p]) continue;
        let head = 0, tail = 0;
        queue[tail++] = p;
        visited[p] = 1;
        const comp = [];

        while (head < tail) {
          const cur = queue[head++];
          comp.push(cur);
          const cx = cur % w;
          const cy = (cur - cx) / w;
          if (cx > 0 && mask[cur - 1] && !visited[cur - 1]) { visited[cur - 1] = 1; queue[tail++] = cur - 1; }
          if (cx + 1 < w && mask[cur + 1] && !visited[cur + 1]) { visited[cur + 1] = 1; queue[tail++] = cur + 1; }
          if (cy > 0 && mask[cur - w] && !visited[cur - w]) { visited[cur - w] = 1; queue[tail++] = cur - w; }
          if (cy + 1 < h && mask[cur + w] && !visited[cur + w]) { visited[cur + w] = 1; queue[tail++] = cur + w; }
        }

        const areaFrac = comp.length / (w * h);
        if (areaFrac > 0.05 && areaFrac < 0.88 && comp.length > bestArea) {
          bestArea = comp.length;
          bestPts = comp;
        }
      }

      if (!bestPts) return null;

      // Extreme-sum / extreme-diff 4 quadrilateral corners (works even for angled/tilted cards!)
      let tl = null, tr = null, br = null, bl = null;
      let minSum = 1e9, maxSum = -1e9, maxDiff = -1e9, minDiff = 1e9;
      let minX = w, maxX = 0, minY = h, maxY = 0;

      for (let i = 0; i < bestPts.length; i++) {
        const pos = bestPts[i];
        const x = pos % w;
        const y = (pos - x) / w;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        const s = x + y, df = x - y;
        if (s < minSum) { minSum = s; tl = { x, y }; }
        if (s > maxSum) { maxSum = s; br = { x, y }; }
        if (df > maxDiff) { maxDiff = df; tr = { x, y }; }
        if (df < minDiff) { minDiff = df; bl = { x, y }; }
      }

      const boxW = (maxX - minX) / w;
      const boxH = (maxY - minY) / h;
      if (boxW < 0.18 || boxH < 0.14) return null;

      // If blob is reasonably rectangular (fill ratio > 0.62), use crisp 4 corners; else tight box
      const fillRatio = bestPts.length / Math.max(1, (maxX - minX) * (maxY - minY));
      if (fillRatio > 0.58 && tl && tr && br && bl) {
        return [
          { x: Math.max(0.005, tl.x / w), y: Math.max(0.005, tl.y / h) },
          { x: Math.min(0.995, tr.x / w), y: Math.max(0.005, tr.y / h) },
          { x: Math.min(0.995, br.x / w), y: Math.min(0.995, br.y / h) },
          { x: Math.max(0.005, bl.x / w), y: Math.min(0.995, bl.y / h) }
        ];
      }
      return [
        { x: Math.max(0.01, minX / w), y: Math.max(0.01, minY / h) },
        { x: Math.min(0.99, maxX / w), y: Math.max(0.01, minY / h) },
        { x: Math.min(0.99, maxX / w), y: Math.min(0.99, maxY / h) },
        { x: Math.max(0.01, minX / w), y: Math.min(0.99, maxY / h) }
      ];
    };

    const quad1 = extractBestQuad(closed);
    if (quad1) return quad1;

    // Fallback: safe centered card crop frame so user can quickly adjust if needed
    return [{ x: 0.06, y: 0.12 }, { x: 0.94, y: 0.12 }, { x: 0.94, y: 0.88 }, { x: 0.06, y: 0.88 }];
  },

  // Solve 8x8 linear system (Gaussian elimination) for exact 2D Projective Homography
  _solveHomography(dstPts, srcPts) {
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const dx = dstPts[i].x, dy = dstPts[i].y;
      const sx = srcPts[i].x, sy = srcPts[i].y;
      A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]); B.push(sx);
      A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]); B.push(sy);
    }
    const n = 8;
    for (let i = 0; i < n; i++) {
      let maxRow = i;
      for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
      [A[i], A[maxRow]] = [A[maxRow], A[i]];
      [B[i], B[maxRow]] = [B[maxRow], B[i]];
      const piv = A[i][i] || 1e-10;
      for (let j = i; j < n; j++) A[i][j] /= piv;
      B[i] /= piv;
      for (let k = 0; k < n; k++) {
        if (k === i) continue;
        const f = A[k][i];
        for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
        B[k] -= f * B[i];
      }
    }
    return [...B, 1];
  },

  // HD Projective Perspective Warp with Bilinear Sub-Pixel Interpolation (Zero Jagged Blur!)
  perspectiveWarp(srcImg, corners, outWidth, outHeight) {
    const sw = srcImg.naturalWidth || srcImg.width;
    const sh = srcImg.naturalHeight || srcImg.height;
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = sw;
    srcCanvas.height = sh;
    const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
    sCtx.drawImage(srcImg, 0, 0);
    const sPix = sCtx.getImageData(0, 0, sw, sh).data;

    const dstCanvas = document.createElement("canvas");
    dstCanvas.width = outWidth;
    dstCanvas.height = outHeight;
    const dCtx = dstCanvas.getContext("2d");
    const dstData = dCtx.createImageData(outWidth, outHeight);
    const dPix = dstData.data;

    const dstPts = [
      { x: 0, y: 0 },
      { x: outWidth - 1, y: 0 },
      { x: outWidth - 1, y: outHeight - 1 },
      { x: 0, y: outHeight - 1 }
    ];
    const srcPts = corners.map(p => ({ x: p.x * (sw - 1), y: p.y * (sh - 1) }));
    const H = this._solveHomography(dstPts, srcPts);

    const maxX = sw - 2, maxY = sh - 2;
    for (let y = 0; y < outHeight; y++) {
      for (let x = 0; x < outWidth; x++) {
        const denom = H[6] * x + H[7] * y + 1;
        const sx = (H[0] * x + H[1] * y + H[2]) / denom;
        const sy = (H[3] * x + H[4] * y + H[5]) / denom;

        const dIdx = (y * outWidth + x) * 4;
        if (sx < 0 || sy < 0 || sx > sw - 1 || sy > sh - 1) {
          dPix[dIdx] = dPix[dIdx + 1] = dPix[dIdx + 2] = 255; dPix[dIdx + 3] = 255;
          continue;
        }
        const x0 = Math.min(maxX, Math.max(0, Math.floor(sx)));
        const y0 = Math.min(maxY, Math.max(0, Math.floor(sy)));
        const fx = sx - x0, fy = sy - y0;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;

        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;

        dPix[dIdx]     = sPix[i00] * w00 + sPix[i10] * w10 + sPix[i01] * w01 + sPix[i11] * w11;
        dPix[dIdx + 1] = sPix[i00 + 1] * w00 + sPix[i10 + 1] * w10 + sPix[i01 + 1] * w01 + sPix[i11 + 1] * w11;
        dPix[dIdx + 2] = sPix[i00 + 2] * w00 + sPix[i10 + 2] * w10 + sPix[i01 + 2] * w01 + sPix[i11 + 2] * w11;
        dPix[dIdx + 3] = 255;
      }
    }
    dCtx.putImageData(dstData, 0, 0);
    return dstCanvas;
  },

  // 3x3 Unsharp Mask Sharpening for razor-sharp Aadhaar / PAN text & QR readability
  sharpenCanvas(canvas, amount = 0.55) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const src = ctx.getImageData(0, 0, w, h);
    const out = ctx.createImageData(w, h);
    const s = src.data, o = out.data;
    const cWeight = 1 + 4 * amount;
    const nWeight = -amount;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          o[idx] = s[idx]; o[idx + 1] = s[idx + 1]; o[idx + 2] = s[idx + 2]; o[idx + 3] = 255;
          continue;
        }
        const up = idx - w * 4, dn = idx + w * 4, lt = idx - 4, rt = idx + 4;
        for (let ch = 0; ch < 3; ch++) {
          const v = s[idx + ch] * cWeight + (s[up + ch] + s[dn + ch] + s[lt + ch] + s[rt + ch]) * nWeight;
          o[idx + ch] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
        o[idx + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  },

  // Gentle Illumination Normalization + Crisp Text + Unsharp Mask ('original' | 'saaf' | 'colour' | 'bw' | 'grayscale' | 'sharp')
  applyScanFilter(canvas, filterType, fineTune = null) {
    if (filterType === "original" && !fineTune) return;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    let bgData = null;
    if (filterType === "saaf" || filterType === "colour" || filterType === "bw" || filterType === "sharp") {
      const bw = Math.max(18, Math.round(w / 22));
      const bh = Math.max(18, Math.round(h / 22));
      const small = document.createElement("canvas");
      small.width = bw; small.height = bh;
      const sCtx = small.getContext("2d");
      sCtx.filter = "blur(4px)";
      sCtx.drawImage(canvas, 0, 0, bw, bh);

      const up = document.createElement("canvas");
      up.width = w; up.height = h;
      const uCtx = up.getContext("2d");
      uCtx.drawImage(small, 0, 0, w, h);
      bgData = uCtx.getImageData(0, 0, w, h).data;
    }

    const brightness = fineTune ? (fineTune.brightness - 100) * 2.0 : 0;
    const contrastVal = fineTune ? fineTune.contrast / 100 : 1;
    const threshold = fineTune ? fineTune.threshold : 158;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];

      if ((filterType === "saaf" || filterType === "colour") && bgData) {
        const bgAvg = (bgData[i] + bgData[i + 1] + bgData[i + 2]) / 3;
        const gain = Math.min(1.48, 245 / Math.max(115, bgAvg));

        // Blend 72% illumination-corrected + 28% original so small text never washes out!
        r = Math.min(255, r * (0.28 + 0.72 * gain));
        g = Math.min(255, g * (0.28 + 0.72 * gain));
        b = Math.min(255, b * (0.28 + 0.72 * gain));

        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (lum > 222 && sat < 0.13) {
          r = g = b = 255; // Pure white paper background
        } else if (lum < 125) {
          // Deepen dark ink/text cleanly
          r = Math.max(0, r * 0.86);
          g = Math.max(0, g * 0.86);
          b = Math.max(0, b * 0.86);
        } else {
          r = Math.min(255, Math.max(0, (r - 128) * 1.12 + 131));
          g = Math.min(255, Math.max(0, (g - 128) * 1.12 + 131));
          b = Math.min(255, Math.max(0, (b - 128) * 1.12 + 131));
        }
      } else if (filterType === "bw" && bgData) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bgLum = Math.max(95, 0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]);
        const norm = (lum / bgLum) * 238;
        const val = norm > threshold ? 255 : (norm < threshold - 50 ? 10 : Math.min(255, Math.max(0, (norm - (threshold - 50)) * 5.0)));
        r = g = b = val;
      } else if (filterType === "grayscale") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = Math.min(255, Math.max(0, (lum - 128) * 1.15 + 134));
      } else if (filterType === "sharp" && bgData) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const bgLum = Math.max(95, 0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]);
        const norm = (lum / bgLum) * 240;
        r = g = b = norm > 182 ? 255 : norm * 0.68;
      }

      if (fineTune) {
        r = Math.min(255, Math.max(0, (r - 128) * contrastVal + 128 + brightness));
        g = Math.min(255, Math.max(0, (g - 128) * contrastVal + 128 + brightness));
        b = Math.min(255, Math.max(0, (b - 128) * contrastVal + 128 + brightness));
      }

      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    ctx.putImageData(imgData, 0, 0);

    // Apply crisp text sharpening on Saaf / Colour / B&W scans!
    if (filterType === "saaf" || filterType === "colour" || filterType === "sharp") {
      this.sharpenCanvas(canvas, 0.52);
    }
  },

  // Studio-Grade AI Background Remover v8:
  // Primary: @imgly/background-removal@1.7.0 (ISNet ONNX neural network — crisp hair & shoulders!)
  // Fallback: MediaPipe SelfieSegmentation + Joint Bilateral Edge Filter -> Smart Flood Fill
  _imglyRemoveBg: null,
  _mpSeg: null,
  _mpResolve: null,

  _refineAlphaMatte(rawCutout, tolerance = 48, feather = 12) {
    const w = rawCutout.width;
    const h = rawCutout.height;
    const outC = document.createElement("canvas");
    outC.width = w; outC.height = h;
    const ctx = outC.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(rawCutout, 0, 0);

    // Default neutral settings return the pure studio ISNet cutout untouched!
    const tolDelta = (tolerance ?? 48) - 48;
    const feath = feather ?? 12;
    if (Math.abs(tolDelta) < 4 && feath <= 14) return outC;

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const shift = (tolDelta / 100) * 90; // tighten or expand semi-transparent fringe
    for (let i = 0; i < d.length; i += 4) {
      let a = d[i + 3];
      if (a > 0 && a < 255) {
        a = Math.max(0, Math.min(255, Math.round(a - shift)));
        if (feath < 6) a = a > 128 ? 255 : 0;
        d[i + 3] = a;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return outC;
  },

  async removeBackgroundAI(srcImg, options = {}) {
    const mode = options.mode || "person";
    const onProgress = typeof options.onProgress === "function" ? options.onProgress : null;

    // Instant reuse if Studio AI cutout is already cached for this exact image!
    if (srcImg._aiStudioCutout && !options.forceRerun) {
      if (onProgress) onProgress(100, "Ready");
      return this._refineAlphaMatte(srcImg._aiStudioCutout, options.tolerance, options.feather);
    }

    // 1. PRIMARY ENGINE: @imgly/background-removal@1.7.0 (ISNet ONNX — studio quality for person & objects!)
    try {
      if (!this._imglyRemoveBg) {
        if (onProgress) onProgress(5, "Studio AI engine load ho raha hai...");
        const mod = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm");
        this._imglyRemoveBg = mod.removeBackground || mod.default;
      }

      if (typeof this._imglyRemoveBg === "function") {
        // Resize large camera photos to max 1024px for fast mobile ONNX inference
        const maxDim = 1024;
        let w = srcImg.naturalWidth || srcImg.width;
        let h = srcImg.naturalHeight || srcImg.height;
        if (w > maxDim || h > maxDim) {
          const sc = maxDim / Math.max(w, h);
          w = Math.round(w * sc);
          h = Math.round(h * sc);
        }
        const prepC = document.createElement("canvas");
        prepC.width = w; prepC.height = h;
        prepC.getContext("2d").drawImage(srcImg, 0, 0, w, h);

        const inputBlob = await new Promise((res) => prepC.toBlob(res, "image/jpeg", 0.92));
        if (onProgress) onProgress(15, "AI background analyze kar raha hai...");

        const outBlob = await this._imglyRemoveBg(inputBlob, {
          model: "isnet_quint8",
          output: { format: "image/png" },
          progress: (key, current, total) => {
            if (!onProgress || !total) return;
            const pct = Math.min(98, Math.max(15, Math.round((current / total) * 100)));
            const label = String(key || "").includes("fetch")
              ? `Studio AI model download (${pct}%) — sirf 1 baar...`
              : `Background saaf ho raha hai (${pct}%)...`;
            onProgress(pct, label);
          }
        });

        const cutImg = await new Promise((resolve, reject) => {
          const u = URL.createObjectURL(outBlob);
          const im = new Image();
          im.onload = () => { URL.revokeObjectURL(u); resolve(im); };
          im.onerror = (e) => { URL.revokeObjectURL(u); reject(e); };
          im.src = u;
        });

        const rawC = document.createElement("canvas");
        rawC.width = w; rawC.height = h;
        rawC.getContext("2d").drawImage(cutImg, 0, 0, w, h);
        srcImg._aiStudioCutout = rawC;
        if (onProgress) onProgress(100, "Done!");
        return this._refineAlphaMatte(rawC, options.tolerance, options.feather);
      }
    } catch (err) {
      console.warn("ISNet Studio AI fallback to MediaPipe:", err);
    }

    // 2. FALLBACK ENGINE: MediaPipe SelfieSegmentation + Joint Bilateral Edge Matting
    if (mode !== "person" || typeof SelfieSegmentation === "undefined") {
      return this.removeBackgroundSmart(srcImg, options);
    }

    try {
      if (onProgress) onProgress(45, "Fast AI fallback chal raha hai...");
      if (!this._mpSeg) {
        const seg = new SelfieSegmentation({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
        });
        seg.setOptions({ modelSelection: 0 });
        seg.onResults((results) => {
          if (this._mpResolve) {
            const r = this._mpResolve;
            this._mpResolve = null;
            r(results);
          }
        });
        this._mpSeg = seg;
      }

      const maxDim = 820;
      let w = srcImg.naturalWidth || srcImg.width;
      let h = srcImg.naturalHeight || srcImg.height;
      if (w > maxDim || h > maxDim) {
        const sc = maxDim / Math.max(w, h);
        w = Math.round(w * sc);
        h = Math.round(h * sc);
      }

      const srcC = document.createElement("canvas");
      srcC.width = w; srcC.height = h;
      const sCtx = srcC.getContext("2d", { willReadFrequently: true });
      sCtx.drawImage(srcImg, 0, 0, w, h);
      const imgData = sCtx.getImageData(0, 0, w, h);
      const d = imgData.data;

      const results = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this._mpResolve = null;
          reject(new Error("AI timeout"));
        }, 12000);
        this._mpResolve = (res) => { clearTimeout(timer); resolve(res); };
        this._mpSeg.send({ image: srcC }).catch((err) => { clearTimeout(timer); reject(err); });
      });

      const maskC = document.createElement("canvas");
      maskC.width = w; maskC.height = h;
      const mCtx = maskC.getContext("2d", { willReadFrequently: true });
      mCtx.imageSmoothingEnabled = true;
      mCtx.imageSmoothingQuality = "high";
      mCtx.filter = "blur(2.5px)";
      mCtx.drawImage(results.segmentationMask, 0, 0, w, h);
      const rawMask = mCtx.getImageData(0, 0, w, h).data;

      const prob = new Float32Array(w * h);
      for (let p = 0; p < w * h; p++) prob[p] = rawMask[p * 4] / 255;

      const tol = options.tolerance ?? 48;
      const shift = ((tol - 48) / 140) * 0.28;
      const lowCut = Math.max(0.18, Math.min(0.62, 0.36 + shift));
      const highCut = Math.min(0.95, lowCut + 0.28);
      const span = Math.max(0.08, highCut - lowCut);

      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        const v = prob[p];
        let a = 0;
        if (v >= highCut) a = 255;
        else if (v > lowCut) {
          const t = (v - lowCut) / span;
          a = Math.round(t * t * (3 - 2 * t) * 255);
        }
        d[i + 3] = a;
      }

      const outC = document.createElement("canvas");
      outC.width = w; outC.height = h;
      outC.getContext("2d").putImageData(imgData, 0, 0);
      return outC;
    } catch (err) {
      console.warn("MediaPipe AI BG fallback:", err);
      return this.removeBackgroundSmart(srcImg, options);
    }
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
