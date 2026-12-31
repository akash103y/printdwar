/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Print Studio Engine (js/studio.js)
   Interactive A4 / Custom Paper Layout Canvas, Passport Photo Sheet Maker,
   ID Card Layouts, Drag/Resize/Rotate, Cutting Lines, Brightness, 300 DPI PDF.
   ========================================================================== */

const PAPER_SIZES = {
  A4: { w: 210, h: 297, label: "A4" },
  A3: { w: 297, h: 420, label: "A3" },
  A5: { w: 148, h: 210, label: "A5" },
  Letter: { w: 216, h: 279, label: "Letter" },
  Legal: { w: 216, h: 356, label: "Legal" },
  "4x6": { w: 101.6, h: 152.4, label: "4 × 6 in" },
  "5x7": { w: 127, h: 177.8, label: "5 × 7 in" }
};

const PASSPORT_PRESETS = {
  "35x45": { w: 35, h: 45, label: "Passport · 35 × 45 mm" },
  "30x38": { w: 30, h: 38, label: "Stamp · 30 × 38 mm" },
  "51x51": { w: 50.8, h: 50.8, label: "US Visa · 2 × 2 in" },
  "25x30": { w: 25, h: 30, label: "Mini Stamp · 25 × 30 mm" }
};

const PrintStudio = {
  state: {
    paper: "A4",
    orientation: "portrait",
    zoom: 1,
    activeTab: "passport", // 'layouts' | 'photos' | 'passport' | 'text'
    cuttingLines: true,
    pages: [{ id: 1, items: [] }],
    currentPageIdx: 0,
    selectedId: null,
    sourcePhoto: "",
    passportPreset: "35x45",
    passportCopies: 15,
    passportW: 35,
    passportH: 45,
    gapX: 4,
    gapY: 4,
    unit: "mm",
    exportName: "print-studio-sheet",
    exportFormat: "pdf",
    exportDpi: 300
  },

  // Pixels per mm on screen canvas (at 100% zoom, A4 210mm -> 525px wide)
  PX_PER_MM: 2.5,

  checkBridge() {
    const bridged = localStorage.getItem(STORAGE_KEYS.STUDIO_BRIDGE);
    if (bridged) {
      localStorage.removeItem(STORAGE_KEYS.STUDIO_BRIDGE);
      this.state.sourcePhoto = bridged;
      this.state.activeTab = "passport";
      this.makePassportSheet();
    }
  },

  getPaperDims() {
    const base = PAPER_SIZES[this.state.paper] || PAPER_SIZES.A4;
    return this.state.orientation === "landscape"
      ? { w: base.h, h: base.w }
      : { w: base.w, h: base.h };
  },

  getCurrentPage() {
    return this.state.pages[this.state.currentPageIdx] || this.state.pages[0];
  },

  render(container) {
    this.checkBridge();
    const dims = this.getPaperDims();
    const page = this.getCurrentPage();
    const sel = page.items.find(i => i.id === this.state.selectedId) || null;
    const colsFit = Math.max(1, Math.floor((dims.w - 12 + this.state.gapX) / (this.state.passportW + this.state.gapX)));
    const rowsFit = Math.max(1, Math.floor((dims.h - 12 + this.state.gapY) / (this.state.passportH + this.state.gapY)));

    container.innerHTML = `
      <div class="studio-layout">
        <!-- Left Sidebar Controls -->
        <div class="studio-left">
          <div class="studio-tabs">
            <button class="studio-tab ${this.state.activeTab==='layouts'?'active':''}" onclick="PrintStudio.setTab('layouts')"><span>📐</span><span>Layouts</span></button>
            <button class="studio-tab ${this.state.activeTab==='photos'?'active':''}" onclick="PrintStudio.setTab('photos')"><span>🖼️</span><span>Photos</span></button>
            <button class="studio-tab ${this.state.activeTab==='passport'?'active':''}" onclick="PrintStudio.setTab('passport')"><span>🪪</span><span>Passport</span></button>
            <button class="studio-tab ${this.state.activeTab==='text'?'active':''}" onclick="PrintStudio.setTab('text')"><span>🔤</span><span>Text</span></button>
          </div>
          <div class="studio-panel-body">
            ${this.renderLeftTab(colsFit, rowsFit)}
          </div>
        </div>

        <!-- Right Interactive Canvas Area -->
        <div class="studio-canvas-area">
          <!-- Top Studio Toolbar -->
          <div class="studio-toolbar">
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <select class="form-control" style="width:auto;padding:5px 10px;font-size:12.5px;" onchange="PrintStudio.setPaper(this.value)">
                ${Object.entries(PAPER_SIZES).map(([k, v]) => `<option value="${k}" ${this.state.paper===k?'selected':''}>${v.label}</option>`).join("")}
              </select>
              <select class="form-control" style="width:auto;padding:5px 10px;font-size:12.5px;" onchange="PrintStudio.setOrientation(this.value)">
                <option value="portrait" ${this.state.orientation==='portrait'?'selected':''}>Portrait</option>
                <option value="landscape" ${this.state.orientation==='landscape'?'selected':''}>Landscape</option>
              </select>
              <button class="btn btn-outline btn-xs" onclick="PrintStudio.confirmNewProject()">+ New</button>
              <div class="flex items-center gap-1" style="margin-left:6px;">
                <button class="btn btn-outline btn-xs" onclick="PrintStudio.setZoom(PrintStudio.state.zoom - 0.15)">−</button>
                <span class="text-xs font-bold" style="min-width:42px;text-align:center;">${Math.round(this.state.zoom * 100)}%</span>
                <button class="btn btn-outline btn-xs" onclick="PrintStudio.setZoom(PrintStudio.state.zoom + 0.15)">+</button>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <div class="dropdown">
                <button class="btn btn-outline btn-sm" onclick="toggleDropdown('studioDownloadMenu')">📥 Download ▾</button>
                <div id="studioDownloadMenu" class="dropdown-menu hidden" style="min-width:250px;padding:12px;">
                  <div class="form-group">
                    <label class="form-label">File name</label>
                    <input class="form-control" style="padding:6px 9px;font-size:12.5px;" value="${this.state.exportName}" oninput="PrintStudio.state.exportName=this.value" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Format</label>
                    <select class="form-control" style="padding:6px 9px;font-size:12.5px;" onchange="PrintStudio.state.exportFormat=this.value">
                      <option value="pdf" ${this.state.exportFormat==='pdf'?'selected':''}>PDF · recommended</option>
                      <option value="png" ${this.state.exportFormat==='png'?'selected':''}>PNG (lossless)</option>
                      <option value="jpeg" ${this.state.exportFormat==='jpeg'?'selected':''}>JPEG (smaller)</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Quality</label>
                    <select class="form-control" style="padding:6px 9px;font-size:12.5px;" onchange="PrintStudio.state.exportDpi=Number(this.value)">
                      <option value="300" ${this.state.exportDpi===300?'selected':''}>High · 300 DPI</option>
                      <option value="150" ${this.state.exportDpi===150?'selected':''}>Small file · 150 DPI</option>
                    </select>
                  </div>
                  <button class="btn btn-primary btn-sm w-full" onclick="PrintStudio.exportSheet();closeAllDropdowns();">Download File</button>
                </div>
              </div>
              <button class="btn btn-primary btn-sm" onclick="PrintStudio.printSheet()">🖨️ Print this page</button>
            </div>
          </div>

          <!-- Selected Item Action Bar -->
          ${sel ? this.renderSelectedBar(sel) : ""}

          <!-- Interactive A4 Paper Stage -->
          <div class="canvas-stage" onclick="if(event.target===this){PrintStudio.selectItem(null);}">
            <div id="studioPaper" class="a4-paper" style="width:${dims.w * this.PX_PER_MM}px;height:${dims.h * this.PX_PER_MM}px;transform:scale(${this.state.zoom});">
              ${page.items.length === 0 ? `
                <div style="position:absolute;inset:24px;border:2px dashed var(--border-strong);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text-muted);cursor:pointer;" onclick="document.getElementById('studioFileInput').click()">
                  <div style="font-size:34px;">➕</div>
                  <div class="font-bold text-sm mt-2">Add photo or PDF</div>
                  <div class="text-xs mt-1">Click to upload or choose a Passport / ID layout on the left</div>
                </div>
              ` : page.items.map(item => this.renderCanvasItem(item)).join("")}
            </div>
          </div>

          <!-- Bottom Page Bar -->
          <div class="studio-toolbar" style="border-top:1px solid var(--border);border-bottom:none;">
            <div class="flex items-center gap-3" style="flex-wrap:wrap;">
              <label class="flex items-center gap-1 text-xs font-semibold" style="cursor:pointer;">
                <input type="checkbox" ${this.state.cuttingLines?'checked':''} onchange="PrintStudio.state.cuttingLines=this.checked;PrintStudio.render(document.getElementById('mainContent'));" />
                <span>Print cutting lines</span>
              </label>
              <span class="text-xs text-muted">Page ${this.state.currentPageIdx + 1} / ${this.state.pages.length}</span>
              <button class="btn btn-outline btn-xs" onclick="PrintStudio.addPage()">+ Add page</button>
              <button class="btn btn-outline btn-xs" onclick="PrintStudio.duplicatePage()">Duplicate page</button>
            </div>
            <div class="text-xs font-semibold" style="color:var(--success);">
              Photo quality: sharp · ${this.state.paper} · ${dims.w} × ${dims.h} mm
            </div>
          </div>
        </div>
      </div>
      <input type="file" id="studioFileInput" accept="image/*" multiple class="hidden" onchange="PrintStudio.handleFileUpload(event)" />
    `;

    this.attachDragHandlers();
  },

  renderLeftTab(colsFit, rowsFit) {
    const s = this.state;
    if (s.activeTab === "passport") {
      return `
        <div class="font-bold text-sm mb-1">Passport photo sheet</div>
        <div class="text-xs text-muted mb-3">${colsFit} × ${rowsFit} = ${colsFit * rowsFit} max · ${s.passportW} × ${s.passportH} mm</div>

        <div class="form-group">
          <label class="form-label">Photo size</label>
          <select class="form-control" style="padding:7px 10px;font-size:13px;" onchange="PrintStudio.applyPassportPreset(this.value)">
            ${Object.entries(PASSPORT_PRESETS).map(([k, v]) => `<option value="${k}" ${s.passportPreset===k?'selected':''}>${v.label}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Copies</label>
          <div class="flex items-center gap-2">
            <button class="btn btn-outline btn-sm" onclick="PrintStudio.setCopies(PrintStudio.state.passportCopies - 1)">−</button>
            <input type="number" class="form-control text-center" style="padding:6px;" value="${s.passportCopies}" min="1" max="48" onchange="PrintStudio.setCopies(Number(this.value))" />
            <button class="btn btn-outline btn-sm" onclick="PrintStudio.setCopies(PrintStudio.state.passportCopies + 1)">+</button>
          </div>
        </div>

        <div class="grid-2" style="gap:8px;">
          <div class="form-group"><label class="form-label">Width (mm)</label><input type="number" class="form-control" style="padding:6px;" value="${s.passportW}" onchange="PrintStudio.state.passportW=Number(this.value)||35" /></div>
          <div class="form-group"><label class="form-label">Height (mm)</label><input type="number" class="form-control" style="padding:6px;" value="${s.passportH}" onchange="PrintStudio.state.passportH=Number(this.value)||45" /></div>
          <div class="form-group"><label class="form-label">Gap X (mm)</label><input type="number" class="form-control" style="padding:6px;" value="${s.gapX}" onchange="PrintStudio.state.gapX=Number(this.value)||0" /></div>
          <div class="form-group"><label class="form-label">Gap Y (mm)</label><input type="number" class="form-control" style="padding:6px;" value="${s.gapY}" onchange="PrintStudio.state.gapY=Number(this.value)||0" /></div>
        </div>

        <div class="flex-col gap-2 mt-2">
          <button class="btn btn-outline btn-sm w-full" onclick="document.getElementById('studioFileInput').click()">📷 ${s.sourcePhoto ? 'Change photo' : 'Choose passport photo'}</button>
          ${s.sourcePhoto ? `<button class="btn btn-soft btn-sm w-full" onclick="PrintStudio.sendPhotoToBgRemover()">✨ Remove background</button>` : ""}
          <button class="btn btn-primary w-full" onclick="PrintStudio.makePassportSheet()">Make sheet · ${s.passportCopies} copies</button>
        </div>
      `;
    }

    if (s.activeTab === "layouts") {
      return `
        <div class="font-bold text-xs text-muted mb-2">ID CARDS (REAL 85.6 × 54 MM)</div>
        <div class="grid-2 mb-3" style="gap:8px;">
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyLayout('id_front_back')">
            <div class="font-bold text-xs">🪪 ID Front &amp; Back</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Side-by-side on A4</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyLayout('id_stacked')">
            <div class="font-bold text-xs">🪪 ID Stacked</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Top &amp; bottom</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyLayout('id_8')">
            <div class="font-bold text-xs">🪪 ID · 8 Copies</div>
            <div style="font-size:10.5px;color:var(--text-muted);">2 × 4 grid on A4</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyLayout('doc_2')">
            <div class="font-bold text-xs">📄 2 Documents</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Half-page each</div>
          </button>
        </div>

        <div class="font-bold text-xs text-muted mb-2">PHOTO GRIDS</div>
        <div class="grid-2" style="gap:8px;">
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyPassportPreset('35x45');PrintStudio.makePassportSheet()">
            <div class="font-bold text-xs">📸 Passport 35×45</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Standard Indian size</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyPassportPreset('51x51');PrintStudio.makePassportSheet()">
            <div class="font-bold text-xs">📸 Photo 2 × 2 in</div>
            <div style="font-size:10.5px;color:var(--text-muted);">US / PAN / Visa</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyPassportPreset('30x38');PrintStudio.makePassportSheet()">
            <div class="font-bold text-xs">📸 Stamp 30×38</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Stamp size sheet</div>
          </button>
          <button class="card" style="padding:10px;text-align:left;cursor:pointer;" onclick="PrintStudio.applyLayout('doc_4')">
            <div class="font-bold text-xs">📄 4 Documents</div>
            <div style="font-size:10.5px;color:var(--text-muted);">2 × 2 grid</div>
          </button>
        </div>
      `;
    }

    if (s.activeTab === "photos") {
      return `
        <div class="font-bold text-sm mb-2">Add photos to sheet</div>
        <p class="text-xs text-muted mb-3">Upload one or multiple photos — drag to move, resize from corner, or rotate 90°.</p>
        <button class="btn btn-primary w-full" onclick="document.getElementById('studioFileInput').click()">📁 Choose photos</button>
        <div class="text-xs text-muted mt-3">Tip: Upload Aadhaar Front &amp; Back separately, then click <strong>Layouts → ID Front &amp; Back</strong>.</div>
      `;
    }

    // Text & layers tab
    const page = this.getCurrentPage();
    return `
      <div class="font-bold text-sm mb-2">Text &amp; Shapes</div>
      <div class="flex gap-2 mb-3">
        <button class="btn btn-outline btn-sm" style="flex:1;" onclick="PrintStudio.addTextLayer()">+ Add text</button>
        <button class="btn btn-outline btn-sm" style="flex:1;" onclick="PrintStudio.addBoxLayer()">+ Add box</button>
      </div>
      <div class="font-bold text-xs text-muted mb-2">ON THIS PAGE (${page.items.length})</div>
      <div class="flex-col gap-1" style="max-height:320px;overflow-y:auto;">
        ${page.items.length === 0 ? `<div class="text-xs text-muted">Nothing yet.</div>` : page.items.map((it, idx) => `
          <div class="flex justify-between items-center" style="padding:6px 8px;border:1px solid var(--border);border-radius:7px;background:${s.selectedId===it.id?'var(--primary-light)':'#fff'};cursor:pointer;" onclick="PrintStudio.selectItem('${it.id}')">
            <span class="text-xs font-semibold" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${it.label || it.type}</span>
            <button class="btn btn-ghost btn-xs" onclick="event.stopPropagation();PrintStudio.toggleItemVisibility('${it.id}')">${it.hidden ? 'Show' : 'Hide'}</button>
          </div>
        `).join("")}
      </div>
    `;
  },

  renderSelectedBar(sel) {
    return `
      <div style="background:#FFFBF7;border-bottom:1px solid #FED7C3;padding:8px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <span class="badge badge-orange">${sel.label || sel.type}</span>
          ${sel.type === "image" ? `
            <button class="btn btn-outline btn-xs" onclick="PrintStudio.rotateSelected(90)">↻ 90°</button>
            <button class="btn btn-outline btn-xs" onclick="PrintStudio.toggleBW()">${sel.bw ? 'Colour' : 'Black & white'}</button>
            <div class="flex items-center gap-1">
              <span class="text-xs text-muted">BG:</span>
              ${['transparent','#FFFFFF','#DBEAFE','#DC2626','#E2E8F0'].map(c => `
                <button class="swatch-btn" style="width:18px;height:18px;background:${c==='transparent'?'#fff':c};" onclick="PrintStudio.setSelectedBg('${c}')" title="${c}"></button>
              `).join("")}
            </div>
            <div class="flex items-center gap-1">
              <span class="text-xs text-muted">Brightness</span>
              <input type="range" min="50" max="160" value="${sel.brightness || 100}" style="width:75px;" oninput="PrintStudio.setSelectedBrightness(Number(this.value))" />
            </div>
          ` : `
            <input class="form-control" style="width:160px;padding:4px 8px;font-size:12px;" value="${sel.text || ''}" oninput="PrintStudio.updateSelectedText(this.value)" placeholder="Edit text..." />
          `}
        </div>
        <div class="flex items-center gap-1">
          <button class="btn btn-outline btn-xs" onclick="PrintStudio.duplicateSelected()">Duplicate</button>
          <button class="btn btn-outline btn-xs" style="color:var(--danger);" onclick="PrintStudio.deleteSelected()">Delete</button>
        </div>
      </div>
    `;
  },

  renderCanvasItem(item) {
    if (item.hidden) return "";
    const px = this.PX_PER_MM;
    const isSel = this.state.selectedId === item.id;
    const filterCss = `brightness(${item.brightness || 100}%) ${item.bw ? 'grayscale(100%)' : ''}`;
    const style = `left:${item.x * px}px;top:${item.y * px}px;width:${item.w * px}px;height:${item.h * px}px;transform:rotate(${item.rot || 0}deg);background:${item.bg || 'transparent'};`;

    let inner = "";
    if (item.type === "image") {
      inner = `<img src="${item.src}" style="width:100%;height:100%;object-fit:cover;pointer-events:none;filter:${filterCss};" />`;
    } else if (item.type === "text") {
      inner = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:#18181B;padding:4px;">${item.text}</div>`;
    } else if (item.type === "box") {
      inner = `<div style="width:100%;height:100%;border:2px solid #18181B;"></div>`;
    }

    return `
      <div class="studio-item ${isSel?'selected':''} ${this.state.cuttingLines && item.type==='image'?'cut-line':''}"
           data-item-id="${item.id}" style="${style}">
        ${inner}
        <div class="resize-handle" data-resize-id="${item.id}"></div>
      </div>
    `;
  },

  attachDragHandlers() {
    const paper = document.getElementById("studioPaper");
    if (!paper) return;
    let mode = null, targetId = null, startX = 0, startY = 0, origX = 0, origY = 0, origW = 0, origH = 0;

    paper.onmousedown = (e) => {
      const resizeEl = e.target.closest("[data-resize-id]");
      const itemEl = e.target.closest("[data-item-id]");
      if (!itemEl) return;
      targetId = itemEl.dataset.itemId;
      if (this.state.selectedId !== targetId) {
        this.state.selectedId = targetId;
        this.render(document.getElementById("mainContent"));
        return;
      }
      const item = this.getCurrentPage().items.find(i => i.id === targetId);
      if (!item) return;
      mode = resizeEl ? "resize" : "drag";
      startX = e.clientX; startY = e.clientY;
      origX = item.x; origY = item.y; origW = item.w; origH = item.h;
      e.preventDefault();
    };

    window.onmousemove = (e) => {
      if (!mode || !targetId) return;
      const item = this.getCurrentPage().items.find(i => i.id === targetId);
      if (!item) return;
      const dxMm = (e.clientX - startX) / (this.PX_PER_MM * this.state.zoom);
      const dyMm = (e.clientY - startY) / (this.PX_PER_MM * this.state.zoom);
      const el = document.querySelector(`[data-item-id="${targetId}"]`);
      if (mode === "drag") {
        item.x = Math.max(0, origX + dxMm);
        item.y = Math.max(0, origY + dyMm);
        if (el) { el.style.left = item.x * this.PX_PER_MM + "px"; el.style.top = item.y * this.PX_PER_MM + "px"; }
      } else {
        item.w = Math.max(10, origW + dxMm);
        item.h = Math.max(10, origH + dyMm);
        if (el) { el.style.width = item.w * this.PX_PER_MM + "px"; el.style.height = item.h * this.PX_PER_MM + "px"; }
      }
    };

    window.onmouseup = () => { mode = null; targetId = null; };
  },

  setTab(t) { this.state.activeTab = t; this.render(document.getElementById("mainContent")); },
  setPaper(p) { this.state.paper = p; this.render(document.getElementById("mainContent")); },
  setOrientation(o) { this.state.orientation = o; this.render(document.getElementById("mainContent")); },
  setZoom(z) { this.state.zoom = Math.min(1.6, Math.max(0.45, z)); this.render(document.getElementById("mainContent")); },
  setCopies(n) { this.state.passportCopies = Math.min(48, Math.max(1, n)); this.render(document.getElementById("mainContent")); },
  selectItem(id) { this.state.selectedId = id; this.render(document.getElementById("mainContent")); },

  applyPassportPreset(key) {
    const p = PASSPORT_PRESETS[key];
    if (!p) return;
    this.state.passportPreset = key;
    this.state.passportW = p.w;
    this.state.passportH = p.h;
    this.render(document.getElementById("mainContent"));
  },

  handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target.result;
        if (!this.state.sourcePhoto) this.state.sourcePhoto = dataUrl;
        if (this.state.activeTab === "passport" && idx === 0) {
          this.state.sourcePhoto = dataUrl;
          this.makePassportSheet();
        } else {
          const page = this.getCurrentPage();
          page.items.push({
            id: "it_" + Date.now() + "_" + idx,
            type: "image",
            label: file.name,
            src: dataUrl,
            x: 15 + idx * 12,
            y: 15 + idx * 12,
            w: 85.6,
            h: 54,
            rot: 0,
            brightness: 100,
            bw: false,
            bg: "#FFFFFF"
          });
          this.render(document.getElementById("mainContent"));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  },

  makePassportSheet() {
    if (!this.state.sourcePhoto) {
      document.getElementById("studioFileInput").click();
      return;
    }
    const dims = this.getPaperDims();
    const w = this.state.passportW, h = this.state.passportH;
    const gx = this.state.gapX, gy = this.state.gapY;
    const margin = 8;
    const cols = Math.max(1, Math.floor((dims.w - margin * 2 + gx) / (w + gx)));
    const items = [];
    for (let i = 0; i < this.state.passportCopies; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = margin + c * (w + gx);
      const y = margin + r * (h + gy);
      if (y + h > dims.h - 4) break;
      items.push({
        id: "pp_" + i + "_" + Date.now(),
        type: "image",
        label: `passport-${w}x${h}`,
        src: this.state.sourcePhoto,
        x, y, w, h, rot: 0, brightness: 100, bw: false, bg: "#FFFFFF"
      });
    }
    this.getCurrentPage().items = items;
    this.state.selectedId = items[0]?.id || null;
    this.render(document.getElementById("mainContent"));
    showToast(`Created sheet with ${items.length} passport photos!`, "success");
  },

  applyLayout(layoutType) {
    const page = this.getCurrentPage();
    const imgs = page.items.filter(i => i.type === "image");
    const first = imgs[0]?.src || this.state.sourcePhoto;
    const second = imgs[1]?.src || first;
    if (!first) {
      showToast("Upload a photo first to apply this layout!", "warning");
      document.getElementById("studioFileInput").click();
      return;
    }
    const items = [];
    if (layoutType === "id_front_back") {
      items.push({ id: "id1", type: "image", label: "ID Front", src: first, x: 14, y: 18, w: 85.6, h: 54, rot: 0, brightness: 100, bw: false });
      items.push({ id: "id2", type: "image", label: "ID Back", src: second, x: 110, y: 18, w: 85.6, h: 54, rot: 0, brightness: 100, bw: false });
    } else if (layoutType === "id_stacked") {
      items.push({ id: "id1", type: "image", label: "ID Front", src: first, x: 62, y: 20, w: 85.6, h: 54, rot: 0, brightness: 100, bw: false });
      items.push({ id: "id2", type: "image", label: "ID Back", src: second, x: 62, y: 84, w: 85.6, h: 54, rot: 0, brightness: 100, bw: false });
    } else if (layoutType === "id_8") {
      for (let i = 0; i < 8; i++) {
        items.push({ id: "id_" + i, type: "image", label: `ID #${i+1}`, src: first, x: 14 + (i % 2) * 94, y: 14 + Math.floor(i / 2) * 66, w: 85.6, h: 54, rot: 0, brightness: 100, bw: false });
      }
    } else if (layoutType === "doc_2") {
      items.push({ id: "d1", type: "image", label: "Doc 1", src: first, x: 12, y: 10, w: 186, h: 134, rot: 0, brightness: 100, bw: false });
      items.push({ id: "d2", type: "image", label: "Doc 2", src: second, x: 12, y: 152, w: 186, h: 134, rot: 0, brightness: 100, bw: false });
    } else if (layoutType === "doc_4") {
      for (let i = 0; i < 4; i++) {
        items.push({ id: "d_" + i, type: "image", label: `Doc ${i+1}`, src: first, x: 10 + (i % 2) * 96, y: 10 + Math.floor(i / 2) * 140, w: 92, h: 132, rot: 0, brightness: 100, bw: false });
      }
    }
    page.items = items;
    this.state.selectedId = items[0]?.id || null;
    this.render(document.getElementById("mainContent"));
  },

  addTextLayer() {
    const page = this.getCurrentPage();
    const id = "txt_" + Date.now();
    page.items.push({ id, type: "text", label: "Text", text: "Double click or edit above", x: 50, y: 120, w: 100, h: 16, rot: 0 });
    this.state.selectedId = id;
    this.render(document.getElementById("mainContent"));
  },

  addBoxLayer() {
    const page = this.getCurrentPage();
    const id = "box_" + Date.now();
    page.items.push({ id, type: "box", label: "Box", x: 40, y: 40, w: 80, h: 50, rot: 0 });
    this.state.selectedId = id;
    this.render(document.getElementById("mainContent"));
  },

  rotateSelected(deg) {
    const it = this.getCurrentPage().items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    it.rot = ((it.rot || 0) + deg) % 360;
    this.render(document.getElementById("mainContent"));
  },

  toggleBW() {
    const it = this.getCurrentPage().items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    it.bw = !it.bw;
    this.render(document.getElementById("mainContent"));
  },

  setSelectedBg(c) {
    const it = this.getCurrentPage().items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    it.bg = c;
    this.render(document.getElementById("mainContent"));
  },

  setSelectedBrightness(v) {
    const it = this.getCurrentPage().items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    it.brightness = v;
    const el = document.querySelector(`[data-item-id="${it.id}"] img`);
    if (el) el.style.filter = `brightness(${v}%) ${it.bw ? 'grayscale(100%)' : ''}`;
  },

  updateSelectedText(txt) {
    const it = this.getCurrentPage().items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    it.text = txt;
    const el = document.querySelector(`[data-item-id="${it.id}"] div`);
    if (el) el.textContent = txt;
  },

  duplicateSelected() {
    const page = this.getCurrentPage();
    const it = page.items.find(i => i.id === this.state.selectedId);
    if (!it) return;
    const copy = { ...it, id: "cp_" + Date.now(), x: it.x + 8, y: it.y + 8 };
    page.items.push(copy);
    this.state.selectedId = copy.id;
    this.render(document.getElementById("mainContent"));
  },

  deleteSelected() {
    const page = this.getCurrentPage();
    page.items = page.items.filter(i => i.id !== this.state.selectedId);
    this.state.selectedId = null;
    this.render(document.getElementById("mainContent"));
  },

  toggleItemVisibility(id) {
    const it = this.getCurrentPage().items.find(i => i.id === id);
    if (it) { it.hidden = !it.hidden; this.render(document.getElementById("mainContent")); }
  },

  addPage() {
    this.state.pages.push({ id: Date.now(), items: [] });
    this.state.currentPageIdx = this.state.pages.length - 1;
    this.render(document.getElementById("mainContent"));
  },

  duplicatePage() {
    const cur = this.getCurrentPage();
    this.state.pages.push({ id: Date.now(), items: cur.items.map(i => ({ ...i, id: i.id + "_d" + Date.now() })) });
    this.state.currentPageIdx = this.state.pages.length - 1;
    this.render(document.getElementById("mainContent"));
  },

  confirmNewProject() {
    openModal(`
      <h3 style="margin:0 0 8px;">Start a new project?</h3>
      <p class="text-xs text-muted">Download your current page first if you want to keep it.</p>
      <div class="flex gap-2 mt-4">
        <button class="btn btn-outline" style="flex:1;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="flex:1;" onclick="PrintStudio.state.pages=[{id:1,items:[]}];PrintStudio.state.currentPageIdx=0;PrintStudio.state.selectedId=null;PrintStudio.state.sourcePhoto='';closeModal();PrintStudio.render(document.getElementById('mainContent'));">Start new</button>
      </div>
    `);
  },

  sendPhotoToBgRemover() {
    if (this.state.sourcePhoto) {
      localStorage.setItem(STORAGE_KEYS.SCAN_BRIDGE, this.state.sourcePhoto);
      navigateTo("tools", "bgremove");
    }
  },

  async renderSheetToCanvas(dpi = 300) {
    const dims = this.getPaperDims();
    const pxPerMm = dpi / 25.4;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(dims.w * pxPerMm);
    canvas.height = Math.round(dims.h * pxPerMm);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const page = this.getCurrentPage();
    for (const item of page.items) {
      if (item.hidden) continue;
      const x = item.x * pxPerMm, y = item.y * pxPerMm, w = item.w * pxPerMm, h = item.h * pxPerMm;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(((item.rot || 0) * Math.PI) / 180);
      if (item.bg && item.bg !== "transparent") {
        ctx.fillStyle = item.bg;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      if (item.type === "image") {
        const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = item.src; });
        ctx.filter = `brightness(${item.brightness || 100}%) ${item.bw ? 'grayscale(100%)' : ''}`;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.filter = "none";
        if (this.state.cuttingLines) {
          ctx.strokeStyle = "#94A3B8";
          ctx.lineWidth = Math.max(1, pxPerMm * 0.2);
          ctx.setLineDash([pxPerMm * 1.5, pxPerMm * 1.5]);
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          ctx.setLineDash([]);
        }
      } else if (item.type === "text") {
        ctx.fillStyle = "#18181B";
        ctx.font = `bold ${Math.round(5 * pxPerMm)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(item.text || "", 0, 0);
      } else if (item.type === "box") {
        ctx.strokeStyle = "#18181B";
        ctx.lineWidth = pxPerMm * 0.5;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
    return canvas;
  },

  async exportSheet() {
    showToast(`Rendering ${this.state.exportDpi} DPI ${this.state.exportFormat.toUpperCase()}...`);
    const canvas = await this.renderSheetToCanvas(this.state.exportDpi);
    const name = this.state.exportName || "print-studio-sheet";
    if (this.state.exportFormat === "pdf" && typeof window.jspdf !== "undefined") {
      const dims = this.getPaperDims();
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: this.state.orientation, unit: "mm", format: [dims.w, dims.h] });
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, dims.w, dims.h);
      pdf.save(name + ".pdf");
    } else {
      const mime = this.state.exportFormat === "jpeg" ? "image/jpeg" : "image/png";
      const a = document.createElement("a");
      a.href = canvas.toDataURL(mime, 0.95);
      a.download = `${name}.${this.state.exportFormat === "jpeg" ? "jpg" : "png"}`;
      a.click();
    }
    showToast("Downloaded successfully!", "success");
  },

  async printSheet() {
    const canvas = await this.renderSheetToCanvas(200);
    const surf = document.getElementById("printSurface");
    surf.className = "print-target";
    surf.innerHTML = `<img src="${canvas.toDataURL("image/png")}" style="width:100%;height:auto;display:block;" />`;
    setTimeout(() => { window.print(); surf.className = "hidden"; }, 150);
  }
};
