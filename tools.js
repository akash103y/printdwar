/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Editing Tools Hub, Auto Crop & Scan,
   and Smart Background Remover (js/tools.js)
   ========================================================================== */

const EditingTools = {
  /* ---------- EDITING TOOLS HUB (Matches Video 1 04:14) ---------- */
  renderHub(el) {
    el.innerHTML = `
      <div class="mb-3">
        <h2 style="margin:0 0 4px;font-size:22px;font-weight:800;">What would you like to do?</h2>
        <p class="text-xs text-muted" style="margin:0;">All processing happens privately on your device — fast, zero upload wait.</p>
      </div>

      <div class="grid-2 mb-4">
        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="height:110px;border-radius:10px;background:#FFF5F0;display:flex;align-items:center;justify-content:center;font-size:44px;margin-bottom:14px;">✂️📄</div>
            <h3 style="margin:0 0 6px;font-size:17px;">Auto Crop &amp; Scan</h3>
            <p class="text-xs text-muted">Crop and straighten a document photo for a clean scan (Perspective warp, B&amp;W / Saaf scan, Highlight, Whiteout, Signature &amp; Fine-tune).</p>
          </div>
          <button class="btn btn-dark w-full mt-3" onclick="navigateTo('tools','autocrop')">Open tool →</button>
        </div>

        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="height:110px;border-radius:10px;background:#EFF6FF;display:flex;align-items:center;justify-content:center;font-size:44px;margin-bottom:14px;">🪪📸</div>
            <h3 style="margin:0 0 6px;font-size:17px;">Print Studio</h3>
            <p class="text-xs text-muted">Fit passport photos (6–36 copies) or both sides of an ID card on one A4 sheet with cutting lines.</p>
          </div>
          <button class="btn btn-dark w-full mt-3" onclick="navigateTo('studio')">Open studio →</button>
        </div>

        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="height:110px;border-radius:10px;background:#F0FDF4;display:flex;align-items:center;justify-content:center;font-size:44px;margin-bottom:14px;">🧑‍💼✨</div>
            <h3 style="margin:0 0 6px;font-size:17px;">Background Remover</h3>
            <p class="text-xs text-muted">Remove photo background, swap to White / Blue / Red / Custom colour, touch-up brush &amp; make passport sheet in 1 click.</p>
          </div>
          <button class="btn btn-dark w-full mt-3" onclick="navigateTo('tools','bgremove')">Remove background →</button>
        </div>

        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="height:110px;border-radius:10px;background:#FDF2F8;display:flex;align-items:center;justify-content:center;font-size:44px;margin-bottom:14px;">📝💍</div>
            <h3 style="margin:0 0 6px;font-size:17px;">Ready Templates</h3>
            <p class="text-xs text-muted">Create Marriage Biodata (6 themes), Resume / CV (3 themes), Application Letters, Shaadi &amp; Invitation Cards in Hindi &amp; English.</p>
          </div>
          <button class="btn btn-dark w-full mt-3" onclick="navigateTo('tools','templates')">See templates →</button>
        </div>
      </div>

      <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;">More shop tools</h3>
      <div class="grid-2">
        <div class="card card-pad flex justify-between items-center" style="cursor:pointer;" onclick="ReadyTemplates.openRateListModal()">
          <div>
            <div class="font-bold text-sm">📋 Rate list maker</div>
            <div class="text-xs text-muted">Make a printable shop rate card for printing, photocopy, CSC &amp; lamination.</div>
          </div>
          <span class="btn btn-outline btn-xs">Open</span>
        </div>
        <div class="card card-pad flex justify-between items-center" style="cursor:pointer;" onclick="ReadyTemplates.openPriceCalcModal()">
          <div>
            <div class="font-bold text-sm">🧮 Print price calculator</div>
            <div class="text-xs text-muted">Work out a customer's total from pages, copies, colour &amp; binding.</div>
          </div>
          <span class="btn btn-outline btn-xs">Open</span>
        </div>
      </div>
    `;
  },

  /* ========================================================================
     AUTO CROP & SCAN WORKSPACE (Matches Video 1 04:28 - 05:32)
     ======================================================================== */
  scan: {
    origImg: null,
    workingCanvas: null,
    filter: "saaf", // 'original' | 'bw' | 'colour' | 'grayscale' | 'sharp'
    activeTool: "view", // 'view' | 'highlight' | 'whiteout' | 'signature'
    fineTune: { brightness: 100, contrast: 100, threshold: 155 },
    rotation: 0,
    zoom: 1,
    corners: [{ x: 0.08, y: 0.08 }, { x: 0.92, y: 0.08 }, { x: 0.92, y: 0.92 }, { x: 0.08, y: 0.92 }],
    annotations: []
  },

  renderAutoCrop(el) {
    const bridged = localStorage.getItem(STORAGE_KEYS.SCAN_BRIDGE);
    if (bridged && !this.scan.origImg) {
      localStorage.removeItem(STORAGE_KEYS.SCAN_BRIDGE);
      this.loadScanImage(bridged);
    }

    if (!this.scan.origImg) {
      el.innerHTML = `
        <div class="mb-3"><button class="btn btn-outline btn-xs" onclick="navigateTo('tools')">← Back to Tools</button></div>
        <div class="card card-pad text-center" style="max-width:620px;margin:24px auto;padding:38px 24px;">
          <div style="font-size:40px;">✂️</div>
          <h2 style="margin:10px 0 6px;font-size:22px;font-weight:800;">Scan, clean &amp; print any document</h2>
          <p class="text-sm text-muted mb-4">Open a customer's photo. We straighten the corners, clean shadows, and make a crisp A4 scan for printing.</p>

          <div class="upload-dropzone mb-3" onclick="document.getElementById('scanFileInput').click()">
            <div class="font-bold">Choose a photo</div>
            <div class="text-xs text-muted mt-1">or drag &amp; drop here · JPG, PNG, WebP</div>
          </div>

          <div class="flex justify-center gap-2" style="flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="document.getElementById('scanFileInput').click()">📁 Upload Document</button>
            <button class="btn btn-outline" onclick="document.getElementById('scanCamInput').click()">📷 Use Camera</button>
          </div>
          <div class="text-xs text-muted mt-4">🔒 Your documents are processed directly on your device.</div>
        </div>
        <input type="file" id="scanFileInput" accept="image/*" class="hidden" onchange="EditingTools.handleScanUpload(event)" />
        <input type="file" id="scanCamInput" accept="image/*" capture="environment" class="hidden" onchange="EditingTools.handleScanUpload(event)" />
      `;
      return;
    }

    el.innerHTML = `
      <div class="flex justify-between items-center mb-2" style="flex-wrap:wrap;gap:8px;">
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <button class="btn btn-outline btn-xs" onclick="EditingTools.scan.origImg=null;navigateTo('tools')">← Tools</button>
          <button class="btn btn-soft btn-xs" onclick="EditingTools.openCropStraightenModal()">✂️ Crop edges</button>
          <button class="btn ${this.scan.filter==='original'?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.setScanFilter('original')">Original</button>
          <button class="btn ${this.scan.filter==='bw'?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.setScanFilter('bw')">B&amp;W scan</button>
          <button class="btn ${this.scan.filter==='colour'?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.setScanFilter('colour')">Colour scan</button>
          <button class="btn ${this.scan.filter==='sharp'?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.setScanFilter('sharp')">Sharp text</button>
        </div>
        <div class="flex items-center gap-2">
          <button class="btn btn-outline btn-xs" onclick="EditingTools.downloadScanPDF()">📥 Download PDF</button>
          <button class="btn btn-primary btn-xs" onclick="EditingTools.printScan()">🖨️ Print</button>
        </div>
      </div>

      <div class="scan-editor-grid">
        <!-- Left Vertical Tools -->
        <div class="scan-tool-strip">
          <button class="scan-tool-btn" onclick="EditingTools.openCropStraightenModal()"><span>✂️</span><span>Crop</span></button>
          <button class="scan-tool-btn ${this.scan.activeTool==='highlight'?'active':''}" onclick="EditingTools.setScanTool('highlight')"><span>🖍️</span><span>Highlight</span></button>
          <button class="scan-tool-btn ${this.scan.activeTool==='whiteout'?'active':''}" onclick="EditingTools.setScanTool('whiteout')"><span>⬜</span><span>Whiteout</span></button>
          <button class="scan-tool-btn ${this.scan.activeTool==='signature'?'active':''}" onclick="EditingTools.setScanTool('signature')"><span>✍️</span><span>Sign</span></button>
          <button class="scan-tool-btn" onclick="EditingTools.scan.annotations=[];EditingTools.redrawScanCanvas();"><span>🧹</span><span>Clear</span></button>
        </div>

        <!-- Center Document Canvas -->
        <div class="studio-canvas-area" style="align-items:center;justify-content:center;padding:18px;overflow:auto;">
          <canvas id="scanMainCanvas" style="max-width:100%;max-height:68vh;background:#fff;box-shadow:var(--shadow-md);cursor:${this.scan.activeTool==='view'?'default':'crosshair'};"></canvas>
        </div>

        <!-- Right Fine-Tune Controls -->
        <div class="card card-pad" style="overflow-y:auto;">
          <div class="font-bold text-sm mb-2">Scan &amp; Fine-tune</div>
          <div class="flex gap-2 mb-3">
            <button class="btn btn-outline btn-xs" style="flex:1;" onclick="EditingTools.rotateScan(-90)">↺ Rotate left</button>
            <button class="btn btn-outline btn-xs" style="flex:1;" onclick="EditingTools.rotateScan(90)">↻ Rotate right</button>
          </div>

          <div class="form-group">
            <label class="form-label">Scan Type</label>
            <div class="option-chip-group">
              ${[['original','Original'],['bw','B&W scan'],['colour','Colour scan'],['grayscale','Grayscale'],['sharp','Sharp text']].map(([k,l]) => `
                <button class="btn ${this.scan.filter===k?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.setScanFilter('${k}')">${l}</button>
              `).join("")}
            </div>
          </div>

          <div class="form-group mt-3">
            <label class="form-label flex justify-between"><span>Brightness</span><span>${this.scan.fineTune.brightness}%</span></label>
            <input type="range" class="w-full" min="50" max="150" value="${this.scan.fineTune.brightness}" oninput="EditingTools.scan.fineTune.brightness=Number(this.value);EditingTools.redrawScanCanvas();" />
          </div>
          <div class="form-group">
            <label class="form-label flex justify-between"><span>Contrast</span><span>${this.scan.fineTune.contrast}%</span></label>
            <input type="range" class="w-full" min="50" max="180" value="${this.scan.fineTune.contrast}" oninput="EditingTools.scan.fineTune.contrast=Number(this.value);EditingTools.redrawScanCanvas();" />
          </div>
          <div class="form-group">
            <label class="form-label flex justify-between"><span>B&amp;W Threshold</span><span>${this.scan.fineTune.threshold}</span></label>
            <input type="range" class="w-full" min="80" max="220" value="${this.scan.fineTune.threshold}" oninput="EditingTools.scan.fineTune.threshold=Number(this.value);EditingTools.redrawScanCanvas();" />
          </div>
          <button class="btn btn-outline btn-xs w-full" onclick="EditingTools.scan.fineTune={brightness:100,contrast:100,threshold:155};EditingTools.renderAutoCrop(document.getElementById('mainContent'));">Reset Fine-tune</button>
          <button class="btn btn-soft btn-sm w-full mt-3" onclick="EditingTools.sendScanToStudio()">🎨 Send to Print Studio</button>
        </div>
      </div>
    `;

    this.redrawScanCanvas();
    this.attachScanDrawEvents();
  },

  handleScanUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => this.loadScanImage(ev.target.result, true);
    reader.readAsDataURL(file);
  },

  loadScanImage(dataUrl, openCrop = false) {
    const img = new Image();
    img.onload = () => {
      this.scan.origImg = img;
      this.scan.rotation = 0;
      this.scan.annotations = [];
      this.scan.corners = [{ x: 0.06, y: 0.06 }, { x: 0.94, y: 0.06 }, { x: 0.94, y: 0.94 }, { x: 0.06, y: 0.94 }];
      this.scan.workingCanvas = ImageUtils.perspectiveWarp(img, this.scan.corners, Math.min(1100, img.naturalWidth), Math.min(1400, img.naturalHeight));
      this.renderAutoCrop(document.getElementById("mainContent"));
      if (openCrop) this.openCropStraightenModal();
    };
    img.src = dataUrl;
  },

  openCropStraightenModal() {
    if (!this.scan.origImg) return;
    openModal(`
      <div class="flex justify-between items-center mb-2">
        <div>
          <h3 style="margin:0;font-size:18px;font-weight:800;">Crop &amp; Straighten</h3>
          <div class="text-xs text-muted">Drag the 4 orange corner handles to straighten any tilted document.</div>
        </div>
        <button class="btn btn-ghost btn-icon" onclick="closeModal()">✕</button>
      </div>
      <div style="position:relative;background:#18181B;border-radius:10px;padding:12px;text-align:center;">
        <canvas id="cropModalCanvas" style="max-width:100%;max-height:56vh;touch-action:none;cursor:crosshair;"></canvas>
      </div>
      <div class="flex justify-between items-center mt-3" style="flex-wrap:wrap;gap:8px;">
        <button class="btn btn-outline btn-sm" onclick="EditingTools.scan.corners=[{x:0.05,y:0.05},{x:0.95,y:0.05},{x:0.95,y:0.95},{x:0.05,y:0.95}];EditingTools.drawCropOverlay();">Reset corners</button>
        <div class="flex gap-2">
          <button class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary btn-sm" onclick="EditingTools.applyPerspectiveCrop()">✓ Apply Crop</button>
        </div>
      </div>
    `, true);

    setTimeout(() => this.initCropModalCanvas(), 50);
  },

  initCropModalCanvas() {
    const c = document.getElementById("cropModalCanvas");
    if (!c || !this.scan.origImg) return;
    const img = this.scan.origImg;
    const maxW = 720, maxH = 440;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    this.drawCropOverlay();

    let draggingIdx = -1;
    const getPos = (e) => {
      const r = c.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: (pt.clientX - r.left) / r.width, y: (pt.clientY - r.top) / r.height };
    };
    const start = (e) => {
      const p = getPos(e);
      draggingIdx = this.scan.corners.findIndex(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 0.08);
    };
    const move = (e) => {
      if (draggingIdx === -1) return;
      e.preventDefault();
      const p = getPos(e);
      this.scan.corners[draggingIdx] = { x: Math.min(0.99, Math.max(0.01, p.x)), y: Math.min(0.99, Math.max(0.01, p.y)) };
      this.drawCropOverlay();
    };
    const end = () => { draggingIdx = -1; };

    c.onmousedown = start; c.onmousemove = move; window.addEventListener("mouseup", end);
    c.ontouchstart = start; c.ontouchmove = move; c.ontouchend = end;
  },

  drawCropOverlay() {
    const c = document.getElementById("cropModalCanvas");
    if (!c || !this.scan.origImg) return;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(this.scan.origImg, 0, 0, c.width, c.height);

    const pts = this.scan.corners.map(p => ({ x: p.x * c.width, y: p.y * c.height }));
    ctx.strokeStyle = "#E85D26";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.stroke();

    pts.forEach(p => {
      ctx.fillStyle = "#E85D26";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  },

  applyPerspectiveCrop() {
    const img = this.scan.origImg;
    const outW = Math.min(1100, img.naturalWidth);
    const outH = Math.round(outW * 1.414); // A4 ratio or natural
    this.scan.workingCanvas = ImageUtils.perspectiveWarp(img, this.scan.corners, outW, Math.min(1400, outH));
    closeModal();
    this.redrawScanCanvas();
    showToast("Perspective crop applied!", "success");
  },

  setScanFilter(f) { this.scan.filter = f; this.renderAutoCrop(document.getElementById("mainContent")); },
  setScanTool(t) { this.scan.activeTool = this.scan.activeTool === t ? "view" : t; this.renderAutoCrop(document.getElementById("mainContent")); },
  rotateScan(deg) { this.scan.rotation = (this.scan.rotation + deg + 360) % 360; this.redrawScanCanvas(); },

  redrawScanCanvas() {
    const dst = document.getElementById("scanMainCanvas");
    if (!dst || !this.scan.workingCanvas) return;
    const src = this.scan.workingCanvas;
    const rot90 = this.scan.rotation % 180 !== 0;
    dst.width = rot90 ? src.height : src.width;
    dst.height = rot90 ? src.width : src.height;
    const ctx = dst.getContext("2d");
    ctx.save();
    ctx.translate(dst.width / 2, dst.height / 2);
    ctx.rotate((this.scan.rotation * Math.PI) / 180);
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    ctx.restore();

    ImageUtils.applyScanFilter(dst, this.scan.filter, this.scan.fineTune);

    // Draw annotations (Highlight / Whiteout / Signature)
    this.scan.annotations.forEach(a => {
      ctx.save();
      ctx.strokeStyle = a.color;
      ctx.lineWidth = a.size;
      ctx.lineCap = "round";
      ctx.globalAlpha = a.alpha;
      ctx.beginPath();
      a.points.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x * dst.width, pt.y * dst.height) : ctx.lineTo(pt.x * dst.width, pt.y * dst.height));
      ctx.stroke();
      ctx.restore();
    });
  },

  attachScanDrawEvents() {
    const c = document.getElementById("scanMainCanvas");
    if (!c) return;
    let drawing = false;
    c.onmousedown = (e) => {
      if (this.scan.activeTool === "view") return;
      drawing = true;
      const r = c.getBoundingClientRect();
      const pt = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      const styles = {
        highlight: { color: "#FACC15", size: 22, alpha: 0.4 },
        whiteout: { color: "#FFFFFF", size: 26, alpha: 1 },
        signature: { color: "#1E3A8A", size: 5, alpha: 1 }
      };
      this.scan.annotations.push({ ...styles[this.scan.activeTool], points: [pt] });
    };
    c.onmousemove = (e) => {
      if (!drawing) return;
      const r = c.getBoundingClientRect();
      const cur = this.scan.annotations[this.scan.annotations.length - 1];
      cur.points.push({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
      this.redrawScanCanvas();
    };
    window.addEventListener("mouseup", () => { drawing = false; });
  },

  downloadScanPDF() {
    const c = document.getElementById("scanMainCanvas");
    if (!c) return;
    if (typeof window.jspdf !== "undefined") {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: c.width > c.height ? "landscape" : "portrait", unit: "mm", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
      pdf.addImage(c.toDataURL("image/jpeg", 0.94), "JPEG", 5, 5, pw - 10, ph - 10);
      pdf.save("scanned-document.pdf");
    } else {
      const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "scanned-document.png"; a.click();
    }
    showToast("Scanned PDF downloaded!", "success");
  },

  printScan() {
    const c = document.getElementById("scanMainCanvas");
    if (!c) return;
    const surf = document.getElementById("printSurface");
    surf.className = "print-target";
    surf.innerHTML = `<img src="${c.toDataURL("image/png")}" style="width:100%;height:auto;display:block;" />`;
    setTimeout(() => { window.print(); surf.className = "hidden"; }, 150);
  },

  sendScanToStudio() {
    const c = document.getElementById("scanMainCanvas");
    if (!c) return;
    localStorage.setItem(STORAGE_KEYS.STUDIO_BRIDGE, c.toDataURL("image/png"));
    navigateTo("studio");
  },

  /* ========================================================================
     SMART BACKGROUND REMOVER (Matches Video 1 05:42 - 06:54)
     ======================================================================== */
  bg: {
    origImg: null,
    cutoutCanvas: null,
    mode: "person", // 'person' | 'other'
    bgColor: "#FFFFFF", // 'transparent' | hex
    tolerance: 48,
    feather: 14,
    brushMode: "none", // 'none' | 'erase' | 'restore'
    brushSize: 28,
    doneStep: false
  },

  renderBgRemover(el) {
    const bridged = localStorage.getItem(STORAGE_KEYS.SCAN_BRIDGE);
    if (bridged && !this.bg.origImg) {
      localStorage.removeItem(STORAGE_KEYS.SCAN_BRIDGE);
      this.loadBgImage(bridged);
    }

    if (!this.bg.origImg) {
      el.innerHTML = `
        <div class="mb-3"><button class="btn btn-outline btn-xs" onclick="navigateTo('tools')">← Back to Tools</button></div>
        <div class="card card-pad text-center" style="max-width:600px;margin:24px auto;padding:38px 24px;">
          <div style="font-size:40px;">✨</div>
          <h2 style="margin:10px 0 6px;font-size:22px;font-weight:800;">Background Remover</h2>
          <p class="text-sm text-muted mb-4">Remove or change the background from a person's photo, a logo, or a product. Put it on white, blue, red, or any colour.</p>
          <div class="upload-dropzone mb-3" onclick="document.getElementById('bgFileInput').click()">
            <div class="font-bold">Choose a photo</div>
            <div class="text-xs text-muted mt-1">Drop it here or click to pick JPG, PNG, WebP</div>
          </div>
          <button class="btn btn-primary" onclick="document.getElementById('bgFileInput').click()">📁 Choose photo</button>
        </div>
        <input type="file" id="bgFileInput" accept="image/*" class="hidden" onchange="EditingTools.handleBgUpload(event)" />
      `;
      return;
    }

    el.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <button class="btn btn-outline btn-xs" onclick="EditingTools.bg.origImg=null;EditingTools.bg.doneStep=false;navigateTo('tools')">← Tools</button>
        <button class="btn btn-outline btn-xs" onclick="document.getElementById('bgFileInput2').click()">Another photo</button>
      </div>

      <div class="template-builder">
        <!-- Left Canvas Preview -->
        <div class="card card-pad checkerboard flex justify-center items-center" style="min-height:420px;position:relative;">
          <canvas id="bgPreviewCanvas" style="max-width:100%;max-height:460px;border-radius:8px;box-shadow:var(--shadow-sm);cursor:${this.bg.brushMode==='none'?'default':'crosshair'};"></canvas>
        </div>

        <!-- Right Controls -->
        <div class="card card-pad">
          ${this.bg.doneStep ? `
            <span class="badge badge-green mb-2">Ready ✓</span>
            <h3 style="margin:0 0 14px;">Your photo is ready!</h3>
            <div class="flex-col gap-2">
              <button class="btn btn-primary btn-lg w-full" onclick="EditingTools.sendBgToPassportStudio()">🪪 Make passport sheet →</button>
              <button class="btn btn-outline w-full" onclick="EditingTools.downloadBgResult('png')">📥 Download PNG (keeps transparency)</button>
              <button class="btn btn-outline w-full" onclick="EditingTools.downloadBgResult('jpg')">📥 Download JPG</button>
              <button class="btn btn-ghost w-full mt-2" onclick="EditingTools.bg.doneStep=false;EditingTools.renderBgRemover(document.getElementById('mainContent'));">← Edit again</button>
            </div>
          ` : `
            <div class="form-group">
              <label class="form-label">WHAT IS IN THE PHOTO?</label>
              <div class="grid-2" style="gap:8px;">
                <button class="option-chip ${this.bg.mode==='person'?'active':''}" onclick="EditingTools.bg.mode='person';EditingTools.reprocessBg();">👤 Person (Passport)</button>
                <button class="option-chip ${this.bg.mode==='other'?'active':''}" onclick="EditingTools.bg.mode='other';EditingTools.reprocessBg();">📦 Other (Logo / Obj)</button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">BACKGROUND COLOUR</label>
              <div class="option-chip-group">
                ${[['transparent','None'],['#FFFFFF','White'],['#2563EB','Blue'],['#DC2626','Red'],['#94A3B8','Grey']].map(([val,lbl]) => `
                  <button class="btn ${this.bg.bgColor===val?'btn-primary':'btn-outline'} btn-xs" onclick="EditingTools.bg.bgColor='${val}';EditingTools.drawBgComposite();EditingTools.renderBgRemover(document.getElementById('mainContent'));">${lbl}</button>
                `).join("")}
                <button class="btn btn-outline btn-xs" onclick="EditingTools.openBgColorPickerModal()">🎨 Other</button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">TOUCH-UP BRUSH</label>
              <div class="flex gap-2">
                <button class="btn ${this.bg.brushMode==='erase'?'btn-primary':'btn-outline'} btn-xs" style="flex:1;" onclick="EditingTools.bg.brushMode=EditingTools.bg.brushMode==='erase'?'none':'erase';EditingTools.renderBgRemover(document.getElementById('mainContent'));">🧽 Erase</button>
                <button class="btn ${this.bg.brushMode==='restore'?'btn-primary':'btn-outline'} btn-xs" style="flex:1;" onclick="EditingTools.bg.brushMode=EditingTools.bg.brushMode==='restore'?'none':'restore';EditingTools.renderBgRemover(document.getElementById('mainContent'));">🖌️ Restore</button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label flex justify-between"><span>Sensitivity (Tolerance)</span><span>${this.bg.tolerance}</span></label>
              <input type="range" class="w-full" min="15" max="95" value="${this.bg.tolerance}" onchange="EditingTools.bg.tolerance=Number(this.value);EditingTools.reprocessBg();" />
            </div>
            <div class="form-group">
              <label class="form-label flex justify-between"><span>Edge Softness</span><span>${this.bg.feather}</span></label>
              <input type="range" class="w-full" min="0" max="30" value="${this.bg.feather}" onchange="EditingTools.bg.feather=Number(this.value);EditingTools.reprocessBg();" />
            </div>
            <div class="form-group">
              <label class="form-label flex justify-between"><span>Brush Size</span><span>${this.bg.brushSize}px</span></label>
              <input type="range" class="w-full" min="8" max="70" value="${this.bg.brushSize}" oninput="EditingTools.bg.brushSize=Number(this.value)" />
            </div>

            <div class="flex gap-2 mt-3">
              <button class="btn btn-outline btn-sm" style="flex:1;" onmousedown="EditingTools.showOriginalBg(true)" onmouseup="EditingTools.showOriginalBg(false)" ontouchstart="EditingTools.showOriginalBg(true)" ontouchend="EditingTools.showOriginalBg(false)">👁️ Hold to see original</button>
              <button class="btn btn-outline btn-sm" onclick="EditingTools.reprocessBg()">Reset</button>
            </div>
            <button class="btn btn-primary w-full btn-lg mt-3" onclick="EditingTools.bg.doneStep=true;EditingTools.renderBgRemover(document.getElementById('mainContent'));">Done ✓</button>
          `}
        </div>
      </div>
      <input type="file" id="bgFileInput2" accept="image/*" class="hidden" onchange="EditingTools.handleBgUpload(event)" />
    `;

    this.drawBgComposite();
    this.attachBgBrushEvents();
  },

  handleBgUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => this.loadBgImage(ev.target.result);
    reader.readAsDataURL(file);
  },

  loadBgImage(dataUrl) {
    const main = document.getElementById("mainContent");
    if (main) {
      main.innerHTML = `
        <div class="card card-pad text-center" style="max-width:520px;margin:32px auto;padding:38px 24px;">
          <div style="font-size:44px;margin-bottom:10px;">✨</div>
          <h3 style="margin:0 0 8px;font-size:20px;font-weight:800;">Studio AI Background Remover</h3>
          <p id="shopBgAiText" class="text-sm text-muted mb-3">Studio AI neural network load ho raha hai...</p>
          <div style="height:10px;background:#E4E4E7;border-radius:99px;overflow:hidden;max-width:340px;margin:0 auto;">
            <div id="shopBgAiBar" style="height:100%;width:10%;background:var(--primary);transition:width 0.25s;"></div>
          </div>
          <p class="text-xs text-muted mt-3">Pehli baar model browser mein save hota hai (~10 sec). Agli photos 2–3 sec mein clear hongi!</p>
        </div>
      `;
    }
    const img = new Image();
    img.onload = async () => {
      this.bg.origImg = img;
      this.bg.doneStep = false;
      this.bg.cutoutCanvas = await ImageUtils.removeBackgroundAI(img, {
        mode: this.bg.mode,
        tolerance: this.bg.tolerance,
        feather: this.bg.feather,
        onProgress: (pct, msg) => {
          const t = document.getElementById("shopBgAiText");
          const b = document.getElementById("shopBgAiBar");
          if (t && msg) t.textContent = msg;
          if (b) b.style.width = `${pct}%`;
        }
      });
      this.renderBgRemover(document.getElementById("mainContent"));
      showToast("✓ Studio quality background removed!", "success");
    };
    img.src = dataUrl;
  },

  async reprocessBg() {
    if (!this.bg.origImg) return;
    showToast("✨ Updating cutout...");
    this.bg.cutoutCanvas = await ImageUtils.removeBackgroundAI(this.bg.origImg, { mode: this.bg.mode, tolerance: this.bg.tolerance, feather: this.bg.feather });
    this.drawBgComposite();
  },

  drawBgComposite() {
    const c = document.getElementById("bgPreviewCanvas");
    if (!c || !this.bg.cutoutCanvas) return;
    c.width = this.bg.cutoutCanvas.width;
    c.height = this.bg.cutoutCanvas.height;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (this.bg.bgColor !== "transparent") {
      ctx.fillStyle = this.bg.bgColor;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(this.bg.cutoutCanvas, 0, 0);
  },

  showOriginalBg(show) {
    const c = document.getElementById("bgPreviewCanvas");
    if (!c || !this.bg.origImg) return;
    if (show) {
      const ctx = c.getContext("2d");
      ctx.drawImage(this.bg.origImg, 0, 0, c.width, c.height);
    } else {
      this.drawBgComposite();
    }
  },

  attachBgBrushEvents() {
    const c = document.getElementById("bgPreviewCanvas");
    if (!c || !this.bg.cutoutCanvas) return;
    let painting = false;
    const paint = (e) => {
      if (this.bg.brushMode === "none") return;
      const r = c.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * c.width;
      const y = ((e.clientY - r.top) / r.height) * c.height;
      const cutCtx = this.bg.cutoutCanvas.getContext("2d");
      cutCtx.save();
      cutCtx.beginPath();
      cutCtx.arc(x, y, this.bg.brushSize, 0, Math.PI * 2);
      if (this.bg.brushMode === "erase") {
        cutCtx.globalCompositeOperation = "destination-out";
        cutCtx.fill();
      } else {
        cutCtx.clip();
        cutCtx.drawImage(this.bg.origImg, 0, 0, c.width, c.height);
      }
      cutCtx.restore();
      this.drawBgComposite();
    };
    c.style.touchAction = this.bg.brushMode === "none" ? "auto" : "none";
    c.onpointerdown = (e) => { if (this.bg.brushMode === "none") return; painting = true; c.setPointerCapture(e.pointerId); paint(e); };
    c.onpointermove = (e) => { if (painting) paint(e); };
    c.onpointerup = () => { painting = false; };
    c.onpointercancel = () => { painting = false; };
  },

  openBgColorPickerModal() {
    const colors = ["#000000","#00FFFF","#0000FF","#00FF00","#FF00FF","#FF0000","#FFFFFF","#FFFF00","#87CEEB","#1E3A8A"];
    openModal(`
      <h3 style="margin:0 0 12px;">Select background colour</h3>
      <div class="swatch-row mb-3">
        ${colors.map(col => `<button class="swatch-btn" style="width:42px;height:42px;background:${col};" onclick="EditingTools.bg.bgColor='${col}';closeModal();EditingTools.renderBgRemover(document.getElementById('mainContent'));"></button>`).join("")}
      </div>
      <div class="form-group">
        <label class="form-label">Custom colour</label>
        <input type="color" class="form-control" style="height:44px;padding:4px;" value="${this.bg.bgColor==='transparent'?'#ffffff':this.bg.bgColor}" onchange="EditingTools.bg.bgColor=this.value;closeModal();EditingTools.renderBgRemover(document.getElementById('mainContent'));" />
      </div>
      <button class="btn btn-outline w-full" onclick="closeModal()">Cancel</button>
    `);
  },

  downloadBgResult(fmt) {
    const c = document.getElementById("bgPreviewCanvas");
    if (!c) return;
    const a = document.createElement("a");
    if (fmt === "jpg") {
      const tmp = document.createElement("canvas");
      tmp.width = c.width; tmp.height = c.height;
      const tCtx = tmp.getContext("2d");
      tCtx.fillStyle = this.bg.bgColor === "transparent" ? "#FFFFFF" : this.bg.bgColor;
      tCtx.fillRect(0, 0, tmp.width, tmp.height);
      tCtx.drawImage(this.bg.cutoutCanvas, 0, 0);
      a.href = tmp.toDataURL("image/jpeg", 0.95);
      a.download = "photo-bg-changed.jpg";
    } else {
      a.href = c.toDataURL("image/png");
      a.download = "photo-bg-removed.png";
    }
    a.click();
    showToast("Downloaded!", "success");
  },

  sendBgToPassportStudio() {
    const c = document.getElementById("bgPreviewCanvas");
    if (!c) return;
    localStorage.setItem(STORAGE_KEYS.STUDIO_BRIDGE, c.toDataURL("image/png"));
    navigateTo("studio");
  }
};
