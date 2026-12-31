/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Customer Self-Service Portal (customer.js)
   v3.0 Upgrades:
   1. Real Automatic Aadhaar/PAN Card Edge Detection + Auto-Landscape Rotate
   2. Interactive Touch-Friendly 4-Corner Crop Adjustment ("Kone theek karein")
   3. Illumination-Normalized "Saaf Scan" & "B&W Scan" for crisp white cards
   4. Exact ISO/IEC 7810 ID-1 (85.6 × 54 mm) Side-by-Side A4 Placement
   5. Live Cross-Device Order Sync (Local + Firebase RTDB via QR URL ?db=...)
   ========================================================================== */

const CustomerApp = {
  state: {
    shopId: "",
    mode: "home",
    fileName: "",
    origImg: null,
    colorMode: "Colour",
    copies: 1,
    paperSize: "A4 portrait",
    sides: "Single-sided",
    scanFilter: "original",
    previewDataUrl: "",
    // ID Card Flow (Raw image + detected/adjusted 4 corners + clean warped canvases)
    idFrontRawImg: null,
    idBackRawImg: null,
    idFrontCorners: null,
    idBackCorners: null,
    idFrontRot: 0,
    idBackRot: 0,
    idFrontWarpedCanvas: null,
    idBackWarpedCanvas: null,
    idFrontCleanUrl: "",
    idBackCleanUrl: "",
    // Interactive Crop Modal state
    cropSide: "front",
    cropDraftCorners: null,
    cropDraggingIdx: -1,
    // Passport Flow
    ppOrigImg: null,
    ppCutoutCanvas: null,
    ppBgColor: "#FFFFFF",
    ppZoom: 1,
    ppSizeKey: "35x45",
    ppCount: 12,
    ppCutLines: true,
    ppSheets: 1,
    // Sent Order Tracking
    activeOrderId: null,
    statusPollTimer: null
  },

  init() {
    const params = new URLSearchParams(location.search);
    const urlShopId = params.get("shopId");
    const urlShopName = params.get("shop");
    this.state.shopId = urlShopId || Store.getActiveShopId();

    const shop = Store.getShop(this.state.shopId);
    document.getElementById("custShopName").textContent = urlShopName || shop.name || "Print Shop";

    // Live real-time sync with Shop Dashboard (same device)
    Store.onEvent((evt) => {
      if (this.state.mode === "sent" && this.state.activeOrderId) {
        if (evt.type === "ORDER_STATUS_CHANGED" || evt.type === "ORDERS_UPDATED") {
          this.render();
        }
      }
    });

    // PRIVATE FIREBASE MODE (Zero-leak customer submission + public storefront info)
    if (FirebaseBackend.isConfigured()) {
      const b = document.getElementById("custLiveBadge");
      if (b) { b.className = "badge badge-green"; b.textContent = "🔒 Private Live"; }
      FirebaseBackend.fetchPublicShopInfo(this.state.shopId).then((pub) => {
        if (pub) {
          if (pub.name) document.getElementById("custShopName").textContent = pub.name;
          const localShop = Store.getShop(this.state.shopId);
          localStorage.setItem(STORAGE_KEYS.SHOP_PREFIX + this.state.shopId, JSON.stringify({
            ...localShop,
            name: pub.name || localShop.name,
            freeMode: pub.freeMode !== undefined ? pub.freeMode : localShop.freeMode,
            rates: pub.rates || localShop.rates
          }));
        }
      });
    } else {
    // Zero-Config Built-In Live Relay so orders reach Shop Owner across any phone/browser!
    LiveRelay.connect(this.state.shopId, "customer", {
      onConnChange: (st) => {
        const b = document.getElementById("custLiveBadge");
        if (!b) return;
        if (st === "online") { b.className = "badge badge-green"; b.textContent = "🟢 Live"; }
        else if (st === "connecting") { b.className = "badge badge-orange"; b.textContent = "🟡 Sync..."; }
        else { b.className = "badge badge-gray"; b.textContent = "⚪ Local"; }
      },
      onStatus: (stObj) => {
        if (stObj && stObj.id && stObj.status) {
          Store.updateOrderStatus(stObj.id, stObj.status, this.state.shopId, true);
          if (this.state.mode === "sent" && this.state.activeOrderId === stObj.id) {
            this.render();
          }
        }
      }
    });
    }

    this.initCropCanvasListeners();
    this.render();
  },

  openFileSheet() { document.getElementById("fileSourceSheet").classList.remove("hidden"); },
  closeFileSheet() { document.getElementById("fileSourceSheet").classList.add("hidden"); },

  triggerInput(kind) {
    this.closeFileSheet();
    const map = { doc: "custDocInput", gallery: "custGalleryInput", camera: "custCameraInput" };
    document.getElementById(map[kind]).click();
  },

  setStepBadge(text) {
    const el = document.getElementById("custStepBadge");
    if (el) el.textContent = text;
  },

  render() {
    const el = document.getElementById("custView");
    const m = this.state.mode;
    if (m !== "sent" && this.state.statusPollTimer) {
      clearInterval(this.state.statusPollTimer);
      this.state.statusPollTimer = null;
    }
    if (m === "home") this.renderHome(el);
    else if (m === "general_settings") this.renderGeneralSettings(el);
    else if (m === "general_preview") this.renderPreviewScreen(el, "general");
    else if (m === "id_front") this.renderIdStep(el, "front");
    else if (m === "id_back") this.renderIdStep(el, "back");
    else if (m === "id_both") this.renderIdBoth(el);
    else if (m === "id_preview") this.renderPreviewScreen(el, "idcard");
    else if (m === "pp_photo") this.renderPpPhoto(el);
    else if (m === "pp_rang") this.renderPpRang(el);
    else if (m === "pp_size") this.renderPpSize(el);
    else if (m === "pp_preview") this.renderPreviewScreen(el, "passport");
    else if (m === "quick_bio") this.renderQuickBio(el);
    else if (m === "sent") this.renderSentTracker(el);
  },

  stepperHTML(steps, activeIdx) {
    return `
      <div class="stepper">
        ${steps.map((lbl, i) => `
          <div class="step-pill ${i < activeIdx ? 'done' : i === activeIdx ? 'active' : ''}">
            <span class="step-circle">${i < activeIdx ? '✓' : i + 1}</span>
            <span>${lbl}</span>
          </div>
        `).join("")}
      </div>
    `;
  },

  /* ---------- 1. HOME SCREEN ---------- */
  renderHome(el) {
    this.setStepBadge("Step 1 / 3");
    el.innerHTML = `
      ${this.stepperHTML(["File", "Settings", "Preview"], 0)}
      <div class="card card-pad">
        <h2 style="margin:0 0 14px;font-size:20px;font-weight:800;">Kya print karna hai?</h2>
        <div class="grid-2" style="gap:14px;">
          <div>
            <div class="upload-dropzone" onclick="CustomerApp.openFileSheet()">
              <div style="width:46px;height:46px;border-radius:12px;background:var(--primary);color:#fff;font-size:22px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;">⬆️</div>
              <div class="font-bold" style="font-size:16px;">PDF ya photo</div>
              <button type="button" class="btn btn-primary btn-sm mt-2">File chunein</button>
              <div class="text-xs text-muted mt-2">PDF · JPG · PNG</div>
            </div>
            <button class="btn btn-outline w-full mt-2 btn-sm" onclick="CustomerApp.triggerInput('camera')">📷 Camera se photo</button>
          </div>

          <div class="flex-col gap-2">
            <div class="text-xs font-bold text-muted" style="letter-spacing:0.05em;">YA YE BANWAYEIN</div>
            <button class="quick-flow-card" onclick="CustomerApp.startIdFlow()">
              <div class="flex items-center gap-2">
                <span style="font-size:22px;">🪪</span>
                <div><div class="font-bold text-sm">Aadhaar / PAN card</div><div class="text-xs text-muted">Auto-crop + Saaf A4</div></div>
              </div>
              <span class="text-muted">›</span>
            </button>
            <button class="quick-flow-card" onclick="CustomerApp.startPassportFlow()">
              <div class="flex items-center gap-2">
                <span style="font-size:22px;">📸</span>
                <div><div class="font-bold text-sm">Passport photo</div><div class="text-xs text-muted">BG remove + 6–36 sheet</div></div>
              </div>
              <span class="text-muted">›</span>
            </button>
            <button class="quick-flow-card" onclick="CustomerApp.state.mode='quick_bio';CustomerApp.render();">
              <div class="flex items-center gap-2">
                <span style="font-size:22px;">📝</span>
                <div><div class="font-bold text-sm">Resume / Biodata</div><div class="text-xs text-muted">Form bharein, A4 bhejein</div></div>
              </div>
              <span class="text-muted">›</span>
            </button>
          </div>
        </div>

        <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:10px 12px;font-size:12px;color:#166534;margin-top:16px;">
          🔒 Aapki file surakshit tarike se sirf print counter par jaati hai aur 24 ghante mein delete ho jaati hai.
        </div>
      </div>
    `;
  },

  /* ---------- GENERAL FILE UPLOAD ---------- */
  onGeneralFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    this.state.fileName = file.name;
    this.state.scanFilter = "original";
    this.state.copies = 1;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (file.type.startsWith("image/")) {
        const img = new Image();
        img.onload = () => {
          this.state.origImg = img;
          this.state.mode = "general_settings";
          this.render();
        };
        img.src = ev.target.result;
      } else {
        const c = document.createElement("canvas");
        c.width = 595; c.height = 842;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, 595, 842);
        ctx.strokeStyle = "#E85D26"; ctx.lineWidth = 6; ctx.strokeRect(30, 30, 535, 782);
        ctx.fillStyle = "#18181B"; ctx.font = "bold 28px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("PDF DOCUMENT READY", 297, 360);
        ctx.font = "18px sans-serif"; ctx.fillStyle = "#52525B";
        ctx.fillText(file.name, 297, 410);
        const img = new Image();
        img.onload = () => { this.state.origImg = img; this.state.mode = "general_settings"; this.render(); };
        img.src = c.toDataURL("image/png");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  },

  renderGeneralSettings(el) {
    this.setStepBadge("Step 2 / 3");
    const s = this.state;
    el.innerHTML = `
      ${this.stepperHTML(["File", "Settings", "Preview"], 1)}
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-3" style="padding:10px 12px;background:var(--bg);border-radius:10px;">
          <div class="text-sm font-bold" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📄 ${s.fileName}</div>
          <button class="btn btn-ghost btn-xs" onclick="CustomerApp.state.mode='home';CustomerApp.render();">Badlein</button>
        </div>

        <h3 style="margin:0 0 12px;font-size:18px;">Print kaisa chahiye?</h3>
        <div class="form-group">
          <label class="form-label">Print ka colour</label>
          <div class="grid-2" style="gap:10px;">
            <button class="option-chip ${s.colorMode==='Black & white'?'active':''}" onclick="CustomerApp.state.colorMode='Black & white';CustomerApp.render();">Black &amp; white</button>
            <button class="option-chip ${s.colorMode==='Colour'?'active':''}" onclick="CustomerApp.state.colorMode='Colour';CustomerApp.render();">Colour</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Kitni copies?</label>
          <div class="flex items-center gap-3">
            <button class="btn btn-outline btn-sm" onclick="CustomerApp.state.copies=Math.max(1,CustomerApp.state.copies-1);CustomerApp.render();">−</button>
            <strong style="font-size:18px;min-width:28px;text-align:center;">${s.copies}</strong>
            <button class="btn btn-outline btn-sm" onclick="CustomerApp.state.copies=Math.min(50,CustomerApp.state.copies+1);CustomerApp.render();">+</button>
          </div>
        </div>

        <details class="mb-3" style="font-size:13px;">
          <summary class="font-semibold" style="cursor:pointer;color:var(--primary);">▸ Pages, paper aur direction</summary>
          <div class="grid-2 mt-2">
            <div class="form-group"><label class="form-label">Paper</label>
              <select class="form-control" onchange="CustomerApp.state.paperSize=this.value">
                <option value="A4 portrait">A4 portrait</option>
                <option value="A4 landscape">A4 landscape</option>
                <option value="Legal">Legal</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Sides</label>
              <select class="form-control" onchange="CustomerApp.state.sides=this.value">
                <option value="Single-sided">Single-sided</option>
                <option value="Double-sided">Double-sided</option>
              </select>
            </div>
          </div>
        </details>

        <div class="flex gap-2 mt-3">
          <button class="btn btn-outline" onclick="CustomerApp.state.mode='home';CustomerApp.render();">← Peeche</button>
          <button class="btn btn-primary" style="flex:1;" onclick="CustomerApp.goToGeneralPreview()">Preview dekhein →</button>
        </div>
      </div>
    `;
  },

  goToGeneralPreview() {
    this.buildGeneralA4Canvas();
    this.state.mode = "general_preview";
    this.render();
  },

  buildGeneralA4Canvas() {
    const img = this.state.origImg;
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = 794; c.height = 1123;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);

    const pad = 36;
    const scale = Math.min((c.width - pad * 2) / img.naturalWidth, (c.height - pad * 2) / img.naturalHeight);
    const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
    const tmp = document.createElement("canvas");
    tmp.width = Math.round(dw); tmp.height = Math.round(dh);
    tmp.getContext("2d").drawImage(img, 0, 0, tmp.width, tmp.height);

    const effectiveFilter = this.state.colorMode === "Black & white" && this.state.scanFilter === "original"
      ? "grayscale" : this.state.scanFilter;
    if (effectiveFilter !== "original") ImageUtils.applyScanFilter(tmp, effectiveFilter);

    ctx.drawImage(tmp, (c.width - dw) / 2, (c.height - dh) / 2);
    this.state.previewDataUrl = c.toDataURL("image/jpeg", 0.9);
  },

  /* ==========================================================================
     2. UPGRADED AADHAAR / PAN CARD FLOW (Auto-Crop + Auto-Rotate + Saaf Scan)
     ========================================================================== */
  startIdFlow() {
    this.state.idFrontRawImg = null;
    this.state.idBackRawImg = null;
    this.state.idFrontCorners = null;
    this.state.idBackCorners = null;
    this.state.idFrontRot = 0;
    this.state.idBackRot = 0;
    this.state.idFrontWarpedCanvas = null;
    this.state.idBackWarpedCanvas = null;
    this.state.idFrontCleanUrl = "";
    this.state.idBackCleanUrl = "";
    this.state.fileName = "aadhaar-pan-a4.pdf";
    this.state.scanFilter = "saaf";
    this.state.colorMode = "Colour";
    this.state.copies = 1;
    this.state.mode = "id_front";
    this.render();
  },

  onIdUpload(e, side) {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast("✨ Card auto-crop aur saaf ho raha hai...");
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const autoCorners = ImageUtils.detectCardCorners(img);
        if (side === "front") {
          this.state.idFrontRawImg = img;
          this.state.idFrontCorners = autoCorners;
          this.state.idFrontRot = 0;
          this.processIdCard("front");
        } else {
          this.state.idBackRawImg = img;
          this.state.idBackCorners = autoCorners;
          this.state.idBackRot = 0;
          this.processIdCard("back");
        }
        this.render();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  },

  // Warps 4 corners, auto-rotates vertical card photos to landscape, applies user rotation, & creates crisp Saaf preview
  processIdCard(side) {
    const isFront = side === "front";
    const rawImg = isFront ? this.state.idFrontRawImg : this.state.idBackRawImg;
    const corners = isFront ? this.state.idFrontCorners : this.state.idBackCorners;
    const extraRot = isFront ? this.state.idFrontRot : this.state.idBackRot;
    if (!rawImg || !corners) return;

    const sw = rawImg.naturalWidth || rawImg.width;
    const sh = rawImg.naturalHeight || rawImg.height;
    const topW = Math.hypot((corners[1].x - corners[0].x) * sw, (corners[1].y - corners[0].y) * sh);
    const leftH = Math.hypot((corners[3].x - corners[0].x) * sw, (corners[3].y - corners[0].y) * sh);

    // If card photo was taken vertically (portrait), warp tall then auto-rotate 90° to landscape!
    const isPortraitCard = leftH > topW * 1.12;
    const warpW = isPortraitCard ? 808 : 1280;
    const warpH = isPortraitCard ? 1280 : 808;
    const warped = ImageUtils.perspectiveWarp(rawImg, corners, warpW, warpH);

    // Normalize to landscape 856 x 540 + apply user's manual rotation
    const totalRot = ((isPortraitCard ? 90 : 0) + extraRot) % 360;
    const finalC = document.createElement("canvas");
    finalC.width = 1280;
    finalC.height = 808;
    const fCtx = finalC.getContext("2d");
    fCtx.fillStyle = "#FFFFFF";
    fCtx.fillRect(0, 0, finalC.width, finalC.height);
    fCtx.save();
    fCtx.translate(finalC.width / 2, finalC.height / 2);
    fCtx.rotate((totalRot * Math.PI) / 180);
    if (totalRot === 90 || totalRot === 270) {
      fCtx.drawImage(warped, -finalC.height / 2, -finalC.width / 2, finalC.height, finalC.width);
    } else {
      fCtx.drawImage(warped, -finalC.width / 2, -finalC.height / 2, finalC.width, finalC.height);
    }
    fCtx.restore();

    // Generate clean Saaf-scanned preview image for the step card
    const cleanC = document.createElement("canvas");
    cleanC.width = finalC.width;
    cleanC.height = finalC.height;
    cleanC.getContext("2d").drawImage(finalC, 0, 0);
    ImageUtils.applyScanFilter(cleanC, "saaf");
    const cleanUrl = cleanC.toDataURL("image/jpeg", 0.92);

    if (isFront) {
      this.state.idFrontWarpedCanvas = finalC;
      this.state.idFrontCleanUrl = cleanUrl;
    } else {
      this.state.idBackWarpedCanvas = finalC;
      this.state.idBackCleanUrl = cleanUrl;
    }
  },

  rotateId(side) {
    if (side === "front") this.state.idFrontRot = (this.state.idFrontRot + 90) % 360;
    else this.state.idBackRot = (this.state.idBackRot + 90) % 360;
    this.processIdCard(side);
    this.render();
  },

  renderIdStep(el, side) {
    this.setStepBadge("Step 1 / 3");
    const isFront = side === "front";
    const cleanUrl = isFront ? this.state.idFrontCleanUrl : this.state.idBackCleanUrl;

    el.innerHTML = `
      ${this.stepperHTML(["Front", "Back", "A4"], isFront ? 0 : 1)}
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-2">
          <h3 style="margin:0;font-size:17px;">${isFront ? "Card ke aage (Front) ki photo lein" : "Ab card palat kar peeche (Back) ki photo lein"}</h3>
          <button class="btn btn-ghost btn-xs" onclick="CustomerApp.state.mode='home';CustomerApp.render();">✕</button>
        </div>
        <p class="text-xs text-muted mb-3">Card apne aap crop aur saaf ho jayega. Zaroorat ho to "Kone theek karein" se adjust kar sakte hain.</p>

        ${cleanUrl ? `
          <div style="background:#F4F4F5;border:1px solid var(--border);border-radius:10px;padding:12px;text-align:center;margin-bottom:12px;">
            <img src="${cleanUrl}" style="max-height:195px;margin:0 auto;border-radius:6px;box-shadow:var(--shadow-sm);background:#fff;" alt="Cropped card" />
            <div class="mt-2"><span class="badge badge-green">✓ ${isFront ? 'Front' : 'Back'} Auto-Cropped &amp; Saaf Ready</span></div>
          </div>
          <div class="grid-3 mb-3" style="gap:6px;">
            <button class="btn btn-outline btn-xs" onclick="CustomerApp.openCropModal('${side}')">✂️ Kone theek karein</button>
            <button class="btn btn-outline btn-xs" onclick="CustomerApp.rotateId('${side}')">↻ Ghumayein</button>
            <button class="btn btn-outline btn-xs" onclick="document.getElementById('idFileInput').click()">🔄 Dobara lein</button>
          </div>
          ${isFront ? `
            <button class="btn btn-primary w-full" onclick="CustomerApp.state.mode='id_back';CustomerApp.render();">Haan, Back ki photo lein →</button>
            <button class="btn btn-outline w-full mt-2 btn-sm" onclick="CustomerApp.buildIdA4Canvas();CustomerApp.state.mode='id_preview';CustomerApp.render();">Nahi, sirf Front print karein</button>
          ` : `
            <button class="btn btn-primary w-full" onclick="CustomerApp.state.mode='id_both';CustomerApp.render();">Dono taraf dekhein →</button>
          `}
        ` : `
          <div class="flex gap-2">
            <button class="btn btn-primary" style="flex:1;" onclick="document.getElementById('idCamInput').click()">📷 Camera se photo</button>
            <button class="btn btn-outline" style="flex:1;" onclick="document.getElementById('idFileInput').click()">🖼️ Gallery se chunein</button>
          </div>
          ${!isFront ? `<button class="btn btn-ghost btn-xs w-full mt-3" onclick="CustomerApp.buildIdA4Canvas();CustomerApp.state.mode='id_preview';CustomerApp.render();">← Back rehne dein (sirf front)</button>` : ""}
        `}
      </div>
      <input type="file" id="idFileInput" accept="image/*" class="hidden" onchange="CustomerApp.onIdUpload(event,'${side}')" />
      <input type="file" id="idCamInput" accept="image/*" capture="environment" class="hidden" onchange="CustomerApp.onIdUpload(event,'${side}')" />
    `;
  },

  renderIdBoth(el) {
    this.setStepBadge("Step 1 / 3");
    el.innerHTML = `
      ${this.stepperHTML(["Front", "Back", "A4"], 2)}
      <div class="card card-pad">
        <h3 style="margin:0 0 12px;font-size:18px;">Dono taraf Auto-Cropped &amp; Saaf Ready ✓</h3>
        <div class="grid-2 mb-3">
          <div class="card" style="padding:10px;text-align:center;">
            <img src="${this.state.idFrontCleanUrl}" style="height:105px;margin:0 auto;object-fit:contain;border-radius:4px;" />
            <div class="text-xs font-bold mt-2" style="color:var(--success);">✓ Front ready</div>
            <button class="btn btn-ghost btn-xs mt-1" onclick="CustomerApp.openCropModal('front')">✂️ Crop badlein</button>
          </div>
          <div class="card" style="padding:10px;text-align:center;">
            <img src="${this.state.idBackCleanUrl}" style="height:105px;margin:0 auto;object-fit:contain;border-radius:4px;" />
            <div class="text-xs font-bold mt-2" style="color:var(--success);">✓ Back ready</div>
            <button class="btn btn-ghost btn-xs mt-1" onclick="CustomerApp.openCropModal('back')">✂️ Crop badlein</button>
          </div>
        </div>
        <button class="btn btn-primary w-full btn-lg" onclick="CustomerApp.buildIdA4Canvas();CustomerApp.state.mode='id_preview';CustomerApp.render();">A4 par dono taraf dekhein →</button>
      </div>
    `;
  },

  /* ---------- Interactive 4-Corner Touch/Mouse Cropper ---------- */
  openCropModal(side) {
    const rawImg = side === "front" ? this.state.idFrontRawImg : this.state.idBackRawImg;
    const corners = side === "front" ? this.state.idFrontCorners : this.state.idBackCorners;
    if (!rawImg || !corners) return;

    this.state.cropSide = side;
    this.state.cropDraftCorners = corners.map(p => ({ x: p.x, y: p.y }));
    document.getElementById("custCropModal").classList.remove("hidden");
    setTimeout(() => this.drawCropOverlay(), 30);
  },

  closeCropModal() {
    document.getElementById("custCropModal").classList.add("hidden");
  },

  resetAutoCorners() {
    const rawImg = this.state.cropSide === "front" ? this.state.idFrontRawImg : this.state.idBackRawImg;
    if (!rawImg) return;
    this.state.cropDraftCorners = ImageUtils.detectCardCorners(rawImg);
    this.drawCropOverlay();
  },

  applyManualCrop() {
    const side = this.state.cropSide;
    if (side === "front") this.state.idFrontCorners = this.state.cropDraftCorners.map(p => ({ ...p }));
    else this.state.idBackCorners = this.state.cropDraftCorners.map(p => ({ ...p }));
    this.processIdCard(side);
    this.closeCropModal();
    this.render();
    showToast("✓ Card crop & saaf update ho gaya!", "success");
  },

  drawCropOverlay() {
    const c = document.getElementById("custCropCanvas");
    const rawImg = this.state.cropSide === "front" ? this.state.idFrontRawImg : this.state.idBackRawImg;
    const pts = this.state.cropDraftCorners;
    if (!c || !rawImg || !pts) return;

    const maxW = 460, maxH = 420;
    const scale = Math.min(maxW / rawImg.naturalWidth, maxH / rawImg.naturalHeight, 1);
    c.width = Math.round(rawImg.naturalWidth * scale);
    c.height = Math.round(rawImg.naturalHeight * scale);

    const ctx = c.getContext("2d");
    ctx.drawImage(rawImg, 0, 0, c.width, c.height);

    // Dim outside area slightly
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(0, 0, c.width, c.height);

    // Highlight selected card polygon
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = p.x * c.width, py = p.y * c.height;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(rawImg, 0, 0, c.width, c.height);
    ctx.restore();

    // Draw bright orange polygon border
    ctx.strokeStyle = "#E85D26";
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = p.x * c.width, py = p.y * c.height;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw 4 draggable corner handles
    pts.forEach((p, i) => {
      const px = p.x * c.width, py = p.y * c.height;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fillStyle = "#E85D26";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), px, py);
    });

    // 2.2x Magnifier Loupe while dragging a corner so finger never hides exact Aadhaar edge!
    if (this.state.cropDraggingIdx !== -1) {
      const p = pts[this.state.cropDraggingIdx];
      const lx = p.x < 0.5 ? c.width - 66 : 66;
      const ly = 66;
      const r = 52;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#000";
      ctx.fillRect(lx - r, ly - r, r * 2, r * 2);
      const srcX = p.x * rawImg.naturalWidth;
      const srcY = p.y * rawImg.naturalHeight;
      const cropSpan = Math.min(rawImg.naturalWidth, rawImg.naturalHeight) * 0.22;
      ctx.drawImage(rawImg, srcX - cropSpan / 2, srcY - cropSpan / 2, cropSpan, cropSpan, lx - r, ly - r, r * 2, r * 2);
      // Crosshair inside loupe
      ctx.strokeStyle = "#E85D26";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx - 14, ly); ctx.lineTo(lx + 14, ly);
      ctx.moveTo(lx, ly - 14); ctx.lineTo(lx, ly + 14);
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  },

  initCropCanvasListeners() {
    const c = document.getElementById("custCropCanvas");
    if (!c) return;
    const getPos = (e) => {
      const rect = c.getBoundingClientRect();
      return {
        x: Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width)),
        y: Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height))
      };
    };
    c.addEventListener("pointerdown", (e) => {
      if (!this.state.cropDraftCorners) return;
      const pos = getPos(e);
      let best = -1, bestDist = 0.12;
      this.state.cropDraftCorners.forEach((p, idx) => {
        const d = Math.hypot(p.x - pos.x, p.y - pos.y);
        if (d < bestDist) { bestDist = d; best = idx; }
      });
      if (best !== -1) {
        this.state.cropDraggingIdx = best;
        c.setPointerCapture(e.pointerId);
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (this.state.cropDraggingIdx === -1) return;
      const pos = getPos(e);
      this.state.cropDraftCorners[this.state.cropDraggingIdx] = pos;
      this.drawCropOverlay();
    });
    const endDrag = () => { if (this.state.cropDraggingIdx !== -1) { this.state.cropDraggingIdx = -1; this.drawCropOverlay(); } };
    c.addEventListener("pointerup", endDrag);
    c.addEventListener("pointercancel", endDrag);
  },

  buildIdA4Canvas() {
    // Exact ISO/IEC 7810 ID-1 real size: 85.6 × 54 mm side-by-side on A4 (210 × 297 mm)
    const pxPerMm = 6.0;
    const c = document.createElement("canvas");
    c.width = Math.round(210 * pxPerMm);
    c.height = Math.round(297 * pxPerMm);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);

    const cardW = Math.round(85.6 * pxPerMm);
    const cardH = Math.round(54 * pxPerMm);
    const drawCard = (warpedCanvas, x, y) => {
      if (!warpedCanvas) return;
      const tmp = document.createElement("canvas");
      tmp.width = cardW;
      tmp.height = cardH;
      const tCtx = tmp.getContext("2d");
      tCtx.fillStyle = "#FFFFFF";
      tCtx.fillRect(0, 0, cardW, cardH);
      tCtx.drawImage(warpedCanvas, 0, 0, cardW, cardH);

      const effFilter = this.state.colorMode === "Black & white" && this.state.scanFilter === "original"
        ? "grayscale" : this.state.scanFilter;
      if (effFilter !== "original") ImageUtils.applyScanFilter(tmp, effFilter);

      ctx.drawImage(tmp, x, y);
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, cardW, cardH);
    };

    const startX = Math.round(14 * pxPerMm);
    const startY = Math.round(18 * pxPerMm);
    drawCard(this.state.idFrontWarpedCanvas, startX, startY);
    if (this.state.idBackWarpedCanvas) {
      drawCard(this.state.idBackWarpedCanvas, startX + cardW + Math.round(10 * pxPerMm), startY);
    }
    this.state.previewDataUrl = c.toDataURL("image/jpeg", 0.88);
  },

  /* ---------- 3. PASSPORT PHOTO FLOW ---------- */
  startPassportFlow() {
    this.state.ppOrigImg = null;
    this.state.ppCutoutCanvas = null;
    this.state.ppBgColor = "#FFFFFF";
    this.state.ppZoom = 1;
    this.state.ppSizeKey = "35x45";
    this.state.ppCount = 12;
    this.state.ppCutLines = true;
    this.state.ppSheets = 1;
    this.state.colorMode = "Colour";
    this.state.mode = "pp_photo";
    this.render();
  },

  renderPpPhoto(el) {
    this.setStepBadge("Step 1 / 4");
    el.innerHTML = `
      ${this.stepperHTML(["Photo", "Rang", "Size", "Check"], 0)}
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-2">
          <h3 style="margin:0;font-size:18px;">Apni photo dein</h3>
          <button class="btn btn-ghost btn-xs" onclick="CustomerApp.state.mode='home';CustomerApp.render();">✕</button>
        </div>
        <p class="text-xs text-muted mb-4">Photo mein sirf ek insaan ho, chehra saamne aur saaf ho. Aage aap background colour badal sakte hain.</p>
        <div class="flex gap-2">
          <button class="btn btn-primary" style="flex:1;" onclick="document.getElementById('ppCamInput').click()">📷 Photo lein</button>
          <button class="btn btn-outline" style="flex:1;" onclick="document.getElementById('ppFileInput').click()">🖼️ Gallery se chunein</button>
        </div>
      </div>
      <input type="file" id="ppFileInput" accept="image/*" class="hidden" onchange="CustomerApp.onPpUpload(event)" />
      <input type="file" id="ppCamInput" accept="image/*" capture="user" class="hidden" onchange="CustomerApp.onPpUpload(event)" />
    `;
  },

  onPpUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const viewEl = document.getElementById("custView");
    if (viewEl) {
      viewEl.innerHTML = `
        <div class="card card-pad text-center" style="padding:36px 20px;">
          <div style="font-size:40px;margin-bottom:10px;">✨</div>
          <h3 style="margin:0 0 6px;font-size:18px;">Studio AI Background Remove</h3>
          <p id="ppAiProgressText" class="text-xs text-muted mb-3">AI model taiyaar ho raha hai...</p>
          <div style="height:8px;background:#E4E4E7;border-radius:99px;overflow:hidden;max-width:300px;margin:0 auto;">
            <div id="ppAiProgressBar" style="height:100%;width:12%;background:var(--primary);transition:width 0.25s;"></div>
          </div>
          <p class="text-xs text-muted mt-3">Pehli baar ~10 sec lag sakte hain, baad mein 2 sec mein hoga.</p>
        </div>
      `;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        this.state.ppOrigImg = img;
        this.state.ppCutoutCanvas = await ImageUtils.removeBackgroundAI(img, {
          mode: "person",
          tolerance: 48,
          feather: 12,
          onProgress: (pct, msg) => {
            const t = document.getElementById("ppAiProgressText");
            const b = document.getElementById("ppAiProgressBar");
            if (t && msg) t.textContent = msg;
            if (b) b.style.width = `${pct}%`;
          }
        });
        this.state.mode = "pp_rang";
        this.render();
        showToast("✓ Studio quality background remove ho gaya!", "success");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  },

  renderPpRang(el) {
    this.setStepBadge("Step 2 / 4");
    const bgColors = [
      { val: "#FFFFFF", label: "Safed" },
      { val: "#BAE6FD", label: "Halka neela" },
      { val: "#38BDF8", label: "Aasmani" },
      { val: "#1D4ED8", label: "Gehra neela" },
      { val: "#DC2626", label: "Lal" },
      { val: "#CBD5E1", label: "Grey" }
    ];
    el.innerHTML = `
      ${this.stepperHTML(["Photo", "Rang", "Size", "Check"], 1)}
      <div class="card card-pad">
        <div class="text-center mb-3">
          <canvas id="ppSingleCanvas" width="210" height="270" style="border-radius:10px;border:2px solid var(--border);margin:0 auto;box-shadow:var(--shadow-sm);"></canvas>
        </div>
        <div class="form-group">
          <label class="form-label flex justify-between"><span>Chhota</span><span>Zoom</span><span>Bada</span></label>
          <input type="range" class="w-full" min="0.85" max="1.6" step="0.05" value="${this.state.ppZoom}" oninput="CustomerApp.state.ppZoom=Number(this.value);CustomerApp.drawPpSingle();" />
        </div>
        <label class="form-label">Background ka rang</label>
        <div class="grid-3 mb-4" style="gap:8px;">
          ${bgColors.map(c => `
            <button class="option-chip ${this.state.ppBgColor===c.val?'active':''}" style="padding:8px;font-size:12px;display:flex;align-items:center;gap:7px;" onclick="CustomerApp.state.ppBgColor='${c.val}';CustomerApp.render();">
              <span style="width:18px;height:18px;border-radius:50%;background:${c.val};border:1px solid #94A3B8;flex-shrink:0;"></span>
              <span>${c.label}</span>
            </button>
          `).join("")}
        </div>
        <div class="flex gap-2">
          <button class="btn btn-outline" onclick="CustomerApp.state.mode='pp_photo';CustomerApp.render();">Photo badlein</button>
          <button class="btn btn-primary" style="flex:1;" onclick="CustomerApp.state.mode='pp_size';CustomerApp.render();">Aage badhein →</button>
        </div>
      </div>
    `;
    this.drawPpSingle();
  },

  drawPpSingle() {
    const c = document.getElementById("ppSingleCanvas");
    if (!c || !this.state.ppCutoutCanvas) return;
    const ctx = c.getContext("2d");
    ctx.fillStyle = this.state.ppBgColor;
    ctx.fillRect(0, 0, c.width, c.height);
    const src = this.state.ppCutoutCanvas;
    const scale = Math.max(c.width / src.width, c.height / src.height) * this.state.ppZoom;
    const dw = src.width * scale, dh = src.height * scale;
    ctx.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  },

  renderPpSize(el) {
    this.setStepBadge("Step 3 / 4");
    const sizes = [
      { key: "35x45", label: "35 × 45 mm", sub: "Passport size, sabse aam" },
      { key: "30x38", label: "30 × 38 mm", sub: "Chhota size — school, admit card" },
      { key: "4x6", label: "4 × 6 in · 8 photos", sub: "Standard photo sheet" }
    ];
    const qtys = [6, 12, 15, 18, 24, 30];
    el.innerHTML = `
      ${this.stepperHTML(["Photo", "Rang", "Size", "Check"], 2)}
      <div class="card card-pad">
        <label class="form-label">Photo ka size chunein</label>
        <div class="flex-col gap-2 mb-3">
          ${sizes.map(sz => `
            <button class="quick-flow-card ${this.state.ppSizeKey===sz.key?'active':''}" style="${this.state.ppSizeKey===sz.key?'border-color:var(--primary);background:var(--primary-light);':''}" onclick="CustomerApp.state.ppSizeKey='${sz.key}';CustomerApp.render();">
              <div><div class="font-bold text-sm">${sz.label}</div><div class="text-xs text-muted">${sz.sub}</div></div>
              <span>${this.state.ppSizeKey===sz.key?'●':'○'}</span>
            </button>
          `).join("")}
        </div>
        <label class="form-label">Kitni photo chahiye?</label>
        <div class="option-chip-group mb-3">
          ${qtys.map(q => `<button class="option-chip ${this.state.ppCount===q?'active':''}" onclick="CustomerApp.state.ppCount=${q};CustomerApp.render();">${q}</button>`).join("")}
        </div>
        <label class="flex items-center gap-2 text-xs font-semibold mb-4" style="cursor:pointer;">
          <input type="checkbox" ${this.state.ppCutLines?'checked':''} onchange="CustomerApp.state.ppCutLines=this.checked" />
          <span>Kaatne ke liye har photo ke chaaron taraf line</span>
        </label>
        <div class="flex gap-2">
          <button class="btn btn-outline" onclick="CustomerApp.state.mode='pp_rang';CustomerApp.render();">← Peeche</button>
          <button class="btn btn-primary" style="flex:1;" onclick="CustomerApp.buildPassportSheetCanvas();CustomerApp.state.mode='pp_preview';CustomerApp.render();">${this.state.ppCount} photo · Aage badhein →</button>
        </div>
      </div>
    `;
  },

  buildPassportSheetCanvas() {
    const pxPerMm = 3.8;
    const c = document.createElement("canvas");
    c.width = Math.round(210 * pxPerMm);
    c.height = Math.round(297 * pxPerMm);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);

    const dims = this.state.ppSizeKey === "30x38" ? { w: 30, h: 38 } : { w: 35, h: 45 };
    const pw = Math.round(dims.w * pxPerMm), ph = Math.round(dims.h * pxPerMm);
    const gap = Math.round(4 * pxPerMm), margin = Math.round(10 * pxPerMm);

    const single = document.createElement("canvas");
    single.width = pw; single.height = ph;
    const sCtx = single.getContext("2d");
    sCtx.fillStyle = this.state.ppBgColor;
    sCtx.fillRect(0, 0, pw, ph);
    const src = this.state.ppCutoutCanvas;
    const scale = Math.max(pw / src.width, ph / src.height) * this.state.ppZoom;
    const dw = src.width * scale, dh = src.height * scale;
    sCtx.drawImage(src, (pw - dw) / 2, (ph - dh) / 2, dw, dh);

    const cols = Math.floor((c.width - margin * 2 + gap) / (pw + gap));
    for (let i = 0; i < this.state.ppCount; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = margin + col * (pw + gap), y = margin + row * (ph + gap);
      if (y + ph > c.height - margin) break;
      ctx.drawImage(single, x, y);
      if (this.state.ppCutLines) {
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, pw, ph);
      }
    }
    this.state.fileName = `passport-photo-${dims.w}x${dims.h}-${this.state.ppCount}.pdf`;
    this.state.previewDataUrl = c.toDataURL("image/jpeg", 0.92);
  },

  /* ---------- 4. QUICK RESUME / BIODATA ---------- */
  renderQuickBio(el) {
    this.setStepBadge("Step 1 / 3");
    el.innerHTML = `
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-3">
          <h3 style="margin:0;font-size:18px;">Quick Biodata / Resume Bhejein</h3>
          <button class="btn btn-ghost btn-xs" onclick="CustomerApp.state.mode='home';CustomerApp.render();">✕</button>
        </div>
        <form onsubmit="CustomerApp.submitQuickBio(event)">
          <div class="form-group"><label class="form-label">Document Type</label>
            <select id="qb_type" class="form-control"><option value="MARRIAGE BIODATA">Marriage Biodata</option><option value="RESUME / CV">Resume / CV</option></select>
          </div>
          <div class="form-group"><label class="form-label">Full Name</label><input id="qb_name" class="form-control" required placeholder="Apna poora naam likhein" /></div>
          <div class="form-group"><label class="form-label">Father's Name / Qualification</label><input id="qb_sub" class="form-control" required placeholder="Qualification ya pita ka naam" /></div>
          <div class="form-group"><label class="form-label">Mobile &amp; Address</label><input id="qb_addr" class="form-control" required placeholder="Mobile number aur pata" /></div>
          <div class="form-group"><label class="form-label">Other Details (DOB, Experience, Skills)</label><textarea id="qb_more" class="form-control" placeholder="Baaki details likhein..."></textarea></div>
          <button type="submit" class="btn btn-primary w-full">Preview dekhein →</button>
        </form>
      </div>
    `;
  },

  submitQuickBio(e) {
    e.preventDefault();
    const type = document.getElementById("qb_type").value;
    const name = document.getElementById("qb_name").value;
    const sub = document.getElementById("qb_sub").value;
    const addr = document.getElementById("qb_addr").value;
    const more = document.getElementById("qb_more").value;

    const c = document.createElement("canvas");
    c.width = 794; c.height = 1123;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, 794, 1123);
    ctx.strokeStyle = "#E85D26"; ctx.lineWidth = 8; ctx.strokeRect(36, 36, 722, 1051);
    ctx.fillStyle = "#E85D26"; ctx.font = "bold 32px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(type, 397, 110);
    ctx.fillStyle = "#18181B"; ctx.textAlign = "left"; ctx.font = "bold 24px sans-serif";
    ctx.fillText("Name: " + name, 80, 200);
    ctx.font = "20px sans-serif";
    ctx.fillText("Details: " + sub, 80, 250);
    ctx.fillText("Contact: " + addr, 80, 300);
    more.split("\n").forEach((line, i) => ctx.fillText(line, 80, 360 + i * 34));

    this.state.fileName = `${name.toLowerCase().replace(/\s+/g,"-")}-${type.toLowerCase().includes("bio")?"biodata":"resume"}.pdf`;
    this.state.previewDataUrl = c.toDataURL("image/jpeg", 0.92);
    this.state.mode = "general_preview";
    this.render();
  },

  /* ---------- UNIFIED LIVE A4 PREVIEW SCREEN ---------- */
  renderPreviewScreen(el, flowType) {
    this.setStepBadge(flowType === "passport" ? "Step 4 / 4" : "Step 3 / 3");
    const shop = Store.getShop(this.state.shopId);
    const s = this.state;
    const price = this.calculatePrice(flowType);

    el.innerHTML = `
      ${flowType === "passport" ? this.stepperHTML(["Photo", "Rang", "Size", "Check"], 3) : this.stepperHTML(["File", "Settings", "Preview"], 2)}
      <div class="card card-pad">
        <div class="flex justify-between items-center mb-2">
          <div>
            <h3 style="margin:0;font-size:18px;font-weight:800;">Print check karein</h3>
            <div class="text-xs text-muted">${s.fileName} · ${s.colorMode} · ${flowType==='passport'?s.ppSheets+' sheet':s.copies+' copy'}</div>
          </div>
          <span class="badge badge-gray">A4 · 210 × 297 mm</span>
        </div>

        <div style="background:#EAE7E1;border-radius:12px;padding:14px;text-align:center;margin-bottom:12px;">
          <img src="${s.previewDataUrl}" style="max-height:360px;margin:0 auto;background:#fff;box-shadow:var(--shadow-md);border-radius:4px;cursor:zoom-in;" onclick="CustomerApp.openZoom()" alt="A4 Preview" />
          <div class="mt-2">
            <button class="btn btn-dark btn-xs" onclick="CustomerApp.openZoom()">🔍 Zoom</button>
          </div>
        </div>

        <div class="flex justify-between items-center mb-3" style="padding:10px 12px;background:var(--bg);border-radius:10px;">
          <span class="text-xs font-bold">${flowType === "passport" ? "Kitni sheets?" : "Kitni copies?"}</span>
          <div class="flex items-center gap-2">
            <button class="btn btn-outline btn-xs" onclick="CustomerApp.changeCount('${flowType}',-1)">−</button>
            <strong class="text-sm">${flowType === "passport" ? s.ppSheets : s.copies}</strong>
            <button class="btn btn-outline btn-xs" onclick="CustomerApp.changeCount('${flowType}',1)">+</button>
          </div>
        </div>

        ${flowType !== "passport" ? `
          <div class="grid-3 mb-2" style="gap:8px;">
            <button class="option-chip ${s.scanFilter==='original'?'active':''}" style="padding:7px;font-size:12px;" onclick="CustomerApp.setPreviewFilter('${flowType}','original')">Original</button>
            <button class="option-chip ${s.scanFilter==='saaf'?'active':''}" style="padding:7px;font-size:12px;" onclick="CustomerApp.setPreviewFilter('${flowType}','saaf')">Saaf scan</button>
            <button class="option-chip ${s.scanFilter==='bw'?'active':''}" style="padding:7px;font-size:12px;" onclick="CustomerApp.setPreviewFilter('${flowType}','bw')">B&amp;W scan</button>
          </div>
          <div class="grid-2 mb-3" style="gap:8px;">
            <button class="option-chip ${s.colorMode==='Black & white'?'active':''}" style="padding:7px;font-size:12px;" onclick="CustomerApp.setPreviewColor('${flowType}','Black & white')">B&amp;W print</button>
            <button class="option-chip ${s.colorMode==='Colour'?'active':''}" style="padding:7px;font-size:12px;" onclick="CustomerApp.setPreviewColor('${flowType}','Colour')">Colour print</button>
          </div>
        ` : ""}

        <div class="card" style="padding:12px 14px;background:${shop.freeMode?'#F8FAFC':'var(--primary-light)'};margin-bottom:14px;">
          <div class="flex justify-between items-center">
            <div>
              <div class="font-bold text-sm">${shop.freeMode ? "Koi online payment nahi (Pay at counter)" : "Total Print Amount"}</div>
              <div class="text-xs text-muted">Bhejne ke baad aapko pickup token milega.</div>
            </div>
            <strong style="font-size:20px;color:var(--primary);">${shop.freeMode ? "Counter" : "₹" + price}</strong>
          </div>
        </div>

        <div class="flex gap-2">
          <button class="btn btn-outline" onclick="CustomerApp.goBackFromPreview('${flowType}')">← Peeche</button>
          <button id="sendPrintBtn" class="btn btn-primary btn-lg" style="flex:1;" onclick="CustomerApp.submitOrder('${flowType}')">Print ke liye bhejein →</button>
        </div>
      </div>
    `;
  },

  calculatePrice(flowType) {
    const r = Store.getShop(this.state.shopId).rates;
    if (flowType === "passport") return r.passportSheet * this.state.ppSheets;
    if (flowType === "idcard") return (this.state.colorMode === "Colour" ? r.idCardColor : r.idCardBw) * this.state.copies;
    return (this.state.colorMode === "Colour" ? r.colorPerPage : r.bwPerPage) * this.state.copies;
  },

  changeCount(flowType, delta) {
    if (flowType === "passport") this.state.ppSheets = Math.max(1, Math.min(20, this.state.ppSheets + delta));
    else this.state.copies = Math.max(1, Math.min(50, this.state.copies + delta));
    this.render();
  },

  setPreviewFilter(flowType, f) {
    this.state.scanFilter = f;
    if (flowType === "idcard") this.buildIdA4Canvas();
    else this.buildGeneralA4Canvas();
    this.render();
  },

  setPreviewColor(flowType, c) {
    this.state.colorMode = c;
    if (flowType === "idcard") this.buildIdA4Canvas();
    else this.buildGeneralA4Canvas();
    this.render();
  },

  goBackFromPreview(flowType) {
    if (flowType === "passport") this.state.mode = "pp_size";
    else if (flowType === "idcard") this.state.mode = this.state.idBackWarpedCanvas ? "id_both" : "id_front";
    else this.state.mode = "general_settings";
    this.render();
  },

  openZoom() {
    document.getElementById("custZoomImg").src = this.state.previewDataUrl;
    document.getElementById("custZoomModal").classList.remove("hidden");
  },

  /* ---------- SUBMIT ORDER (Local + Cloud Sync) ---------- */
  async submitOrder(flowType) {
    const btn = document.getElementById("sendPrintBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Bheja ja raha hai..."; }

    const shop = Store.getShop(this.state.shopId);
    const s = this.state;
    const price = shop.freeMode ? 0 : this.calculatePrice(flowType);
    const summary = flowType === "passport"
      ? `${s.ppCount} passport photos, ${s.ppSheets} sheet`
      : `1 page, ${s.copies} copy`;
    const tag = flowType === "idcard" ? "Customer · Auto-cropped"
      : flowType === "passport" ? "Customer · Passport Studio"
      : "Customer · QR Upload";

    const order = await Store.addOrder({
      fileName: s.fileName,
      summary,
      pages: 1,
      copies: flowType === "passport" ? s.ppSheets : s.copies,
      colorMode: s.colorMode,
      paperSize: s.paperSize,
      sides: s.sides,
      amount: price,
      isFree: shop.freeMode,
      tag,
      type: flowType,
      filterUsed: s.scanFilter,
      previewDataUrl: s.previewDataUrl
    }, this.state.shopId);

    this.state.activeOrderId = order.id;
    this.state.mode = "sent";
    this.render();
    showToast(`Order #${order.token} shop counter par bhej diya gaya!`, "success");

    if (FirebaseBackend.isConfigured()) {
      if (this._fbStatusUnsub) { try { this._fbStatusUnsub(); } catch {} }
      this._fbStatusUnsub = FirebaseBackend.listenOrderStatus(this.state.shopId, order.id, (stObj) => {
        if (stObj && stObj.status) {
          Store.updateOrderStatus(order.id, stObj.status, this.state.shopId, true);
          if (this.state.mode === "sent" && this.state.activeOrderId === order.id) this.render();
        }
      });
    }

    // Start live cloud status polling if cloud DB is configured
    if (Store.getCloudDbUrl(this.state.shopId) && !this.state.statusPollTimer) {
      this.state.statusPollTimer = setInterval(async () => {
        if (this.state.mode !== "sent") return;
        await Store.syncCloudOrders(this.state.shopId);
        this.render();
      }, 3000);
    }
  },

  /* ---------- 5. LIVE TOKEN & STATUS TRACKER ---------- */
  renderSentTracker(el) {
    this.setStepBadge("Order Sent ✓");
    const o = Store.getOrderById(this.state.activeOrderId, this.state.shopId);
    if (!o) { this.state.mode = "home"; this.render(); return; }

    const stIdx = o.status === "completed" ? 2 : o.status === "ready" ? 1 : 0;
    el.innerHTML = `
      <div class="card card-pad text-center mb-3" style="border-top:4px solid var(--primary);">
        <div class="text-xs font-bold text-muted" style="letter-spacing:0.06em;">AAPKA TOKEN</div>
        <div style="font-size:64px;font-weight:800;line-height:1.05;color:var(--text);margin:4px 0;">${o.token}</div>
        <div class="text-xs text-muted">Order code: <strong style="color:var(--text);font-size:14px;">${o.pickupCode}</strong></div>
        <p class="text-xs text-muted mt-2">Counter par ye token number batayein. Status apne aap live update hoga.</p>

        <div class="grid-3 mt-4" style="gap:8px;padding-top:14px;border-top:1px solid var(--border);">
          <div style="color:${stIdx>=0?'var(--primary)':'var(--text-muted)'};font-weight:700;font-size:12px;">
            <div style="font-size:18px;">${stIdx>=0?'🟠':'⚪'}</div>
            <div>Order mila</div>
          </div>
          <div style="color:${stIdx>=1?'#2563EB':'var(--text-muted)'};font-weight:700;font-size:12px;">
            <div style="font-size:18px;">${stIdx>=1?'🔵':'⚪'}</div>
            <div>Print ready</div>
          </div>
          <div style="color:${stIdx>=2?'var(--success)':'var(--text-muted)'};font-weight:700;font-size:12px;">
            <div style="font-size:18px;">${stIdx>=2?'🟢':'⚪'}</div>
            <div>Le liya</div>
          </div>
        </div>
      </div>

      <div class="card card-pad mb-3">
        <div class="text-xs font-bold text-muted mb-2">AAPKI FILES</div>
        <div class="flex justify-between items-center">
          <div>
            <div class="font-bold text-sm">📄 ${o.fileName}</div>
            <div class="text-xs text-muted">${o.summary} · ${o.colorMode} · ${o.paperSize}</div>
          </div>
          <span class="badge badge-green">${o.isFree ? "Pay at counter" : "₹" + o.amount}</span>
        </div>
      </div>

      <button class="btn btn-primary w-full btn-lg" onclick="CustomerApp.state.mode='home';CustomerApp.render();">+ Aur file bhejein</button>
    `;
  }
};

document.addEventListener("DOMContentLoaded", () => CustomerApp.init());
