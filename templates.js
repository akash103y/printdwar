/* ==========================================================================
   ScanSePrint / PrintDwar Pro — Ready Templates Engine (templates.js)
   v3.0 Free Pro: Blank default fields for new shopkeepers (with optional
   "Fill example" button) — Marriage Biodata, Resume/CV, Application Letters,
   Invitation Cards, Notices, Rate List & Print Price Calculator.
   ========================================================================== */

const BIODATA_THEMES = [
  { id: "classic", name: "Classic", sub: "Maroon & gold", border: "#991B1B", bg: "#FFFBF5", accent: "#B45309", header: "#7F1D1D" },
  { id: "royal", name: "Royal", sub: "Deep navy & gold", border: "#1E3A8A", bg: "#F8FAFC", accent: "#CA8A04", header: "#1E3A8A" },
  { id: "shahi", name: "Shahi", sub: "Saffron banner", border: "#EA580C", bg: "#FFF7ED", accent: "#EA580C", header: "#C2410C" },
  { id: "swastik", name: "Swastik", sub: "Red & warm cream", border: "#DC2626", bg: "#FEF2F2", accent: "#B91C1C", header: "#991B1B" },
  { id: "sushil", name: "Sushil", sub: "Clean minimal", border: "#52525B", bg: "#FFFFFF", accent: "#18181B", header: "#27272A" },
  { id: "modern", name: "Modern", sub: "Teal side panel", border: "#0F766E", bg: "#F0FDFA", accent: "#0F766E", header: "#115E59" }
];

const RESUME_THEMES = [
  { id: "classic", name: "Classic", sub: "Black, clean", accent: "#18181B", bg: "#FFFFFF" },
  { id: "blue", name: "Blue", sub: "Blue headings", accent: "#1D4ED8", bg: "#FFFFFF" },
  { id: "modern", name: "Modern", sub: "Side panel", accent: "#0F766E", bg: "#F8FAFC" }
];

const ReadyTemplates = {
  renderHub(el) {
    const cards = [
      { id: "biodata", icon: "💍", title: "Marriage Biodata", desc: "6 designs, with photo. Hindi or English.", meta: "A4 · Hindi · English" },
      { id: "resume", icon: "📄", title: "Resume / CV", desc: "Clean one-page resume for jobs, in English or Hindi. Education as a table, photo optional.", meta: "A4 · Hindi · English" },
      { id: "letters", icon: "✉️", title: "Application Letters", desc: "Ready formats: school/college leave, bank, TC, electricity & complaints.", meta: "A4 · Hindi · English" },
      { id: "card", icon: "💌", title: "Shaadi / Invitation / Condolence Card", desc: "Wedding, engagement, birthday, griha pravesh or Shraddhanjali card.", meta: "A4 / A5 · Hindi · English" },
      { id: "notice", icon: "🏫", title: "Project Front Page & Shop Notice", desc: "Cover page for school/college projects or big bold counter notice poster.", meta: "A4 · Hindi · English" }
    ];
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <div>
          <button class="btn btn-outline btn-xs mb-2" onclick="navigateTo('tools')">← Back to Tools</button>
          <h2 style="margin:0;font-size:22px;font-weight:800;">Ready Templates</h2>
          <p class="text-xs text-muted" style="margin:2px 0 0;">Customer details in minutes — pick a design, fill the blank form, and print or save A4 PDF.</p>
        </div>
      </div>
      <div class="grid-3">
        ${cards.map(c => `
          <div class="card card-pad flex-col justify-between" style="cursor:pointer;" onclick="navigateTo('tools','${c.id}')">
            <div>
              <div style="font-size:28px;margin-bottom:8px;">${c.icon}</div>
              <h3 style="margin:0 0 6px;font-size:16px;">${c.title}</h3>
              <p class="text-xs text-muted">${c.desc}</p>
            </div>
            <div class="flex justify-between items-center mt-3" style="padding-top:10px;border-top:1px solid var(--bg-subtle);">
              <span class="text-xs text-muted">${c.meta}</span>
              <span class="font-bold text-xs" style="color:var(--primary);">Open →</span>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  },

  /* ========================================================================
     1. MARRIAGE BIODATA MAKER (Blank by default)
     ======================================================================== */
  biodata: {
    theme: "classic",
    lang: "en",
    topLine: "॥ श्री गणेशाय नमः ॥",
    heading: "Biodata",
    photo: "",
    name: "",
    dob: "",
    tob: "",
    pob: "",
    height: "",
    complexion: "",
    education: "",
    occupation: "",
    income: "",
    caste: "",
    gotra: "",
    father: "",
    mother: "",
    siblings: "",
    address: "",
    mobile: ""
  },

  renderBiodata(el) {
    const b = this.biodata;
    const t = BIODATA_THEMES.find(x => x.id === b.theme) || BIODATA_THEMES[0];
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3" style="flex-wrap:wrap;gap:8px;">
        <div class="flex items-center gap-2">
          <button class="btn btn-outline btn-xs" onclick="navigateTo('tools','templates')">← Templates</button>
          <h2 style="margin:0;font-size:19px;font-weight:800;">Marriage Biodata Maker</h2>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.fillBiodataExample()">Fill example</button>
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.clearBiodata()">Clear all</button>
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.downloadDoc('biodataPaper','marriage-biodata','jpg')">Download JPG</button>
          <button class="btn btn-primary btn-xs" onclick="printElement('biodataPaper')">🖨️ Print / Save PDF</button>
        </div>
      </div>

      <div class="template-builder">
        <div class="card card-pad">
          <label class="form-label">DESIGN (6 THEMES)</label>
          <div class="grid-3 mb-3" style="gap:8px;">
            ${BIODATA_THEMES.map(th => `
              <button class="poster-theme-btn ${b.theme===th.id?'active':''}" onclick="ReadyTemplates.biodata.theme='${th.id}';ReadyTemplates.renderBiodata(document.getElementById('mainContent'));">
                <div style="height:18px;border-radius:4px;background:${th.header};margin-bottom:4px;"></div>
                <div class="font-bold">${th.name}</div>
                <div style="font-size:9.5px;color:var(--text-muted);">${th.sub}</div>
              </button>
            `).join("")}
          </div>

          <div class="flex gap-2 mb-3">
            <button class="option-chip ${b.lang==='hi'?'active':''}" style="flex:1;" onclick="ReadyTemplates.biodata.lang='hi';ReadyTemplates.renderBiodata(document.getElementById('mainContent'));">हिंदी</button>
            <button class="option-chip ${b.lang==='en'?'active':''}" style="flex:1;" onclick="ReadyTemplates.biodata.lang='en';ReadyTemplates.renderBiodata(document.getElementById('mainContent'));">English</button>
          </div>

          <div class="grid-2">
            <div class="form-group"><label class="form-label">Top line</label><input class="form-control" value="${b.topLine}" oninput="ReadyTemplates.updateBio('topLine',this.value)" /></div>
            <div class="form-group"><label class="form-label">Heading</label><input class="form-control" value="${b.heading}" oninput="ReadyTemplates.updateBio('heading',this.value)" /></div>
          </div>

          <div class="form-group">
            <label class="form-label">Photo (optional)</label>
            <input type="file" accept="image/*" class="form-control" onchange="ReadyTemplates.uploadBioPhoto(event)" />
          </div>

          <div class="font-bold text-xs text-muted mb-2 mt-2">PERSONAL DETAILS</div>
          <div class="grid-2">
            <div class="form-group"><label class="form-label">Name</label><input class="form-control" placeholder="Full Name" value="${b.name}" oninput="ReadyTemplates.updateBio('name',this.value)" /></div>
            <div class="form-group"><label class="form-label">Date of Birth</label><input class="form-control" placeholder="DD Month YYYY" value="${b.dob}" oninput="ReadyTemplates.updateBio('dob',this.value)" /></div>
            <div class="form-group"><label class="form-label">Time of Birth</label><input class="form-control" placeholder="e.g. 7:30 AM" value="${b.tob}" oninput="ReadyTemplates.updateBio('tob',this.value)" /></div>
            <div class="form-group"><label class="form-label">Place of Birth</label><input class="form-control" placeholder="City, State" value="${b.pob}" oninput="ReadyTemplates.updateBio('pob',this.value)" /></div>
            <div class="form-group"><label class="form-label">Height</label><input class="form-control" placeholder="e.g. 5' 8&quot;" value="${b.height}" oninput="ReadyTemplates.updateBio('height',this.value)" /></div>
            <div class="form-group"><label class="form-label">Complexion</label><input class="form-control" placeholder="Fair / Wheatish" value="${b.complexion}" oninput="ReadyTemplates.updateBio('complexion',this.value)" /></div>
            <div class="form-group"><label class="form-label">Caste / Religion</label><input class="form-control" placeholder="Caste / Religion" value="${b.caste}" oninput="ReadyTemplates.updateBio('caste',this.value)" /></div>
            <div class="form-group"><label class="form-label">Gotra</label><input class="form-control" placeholder="Gotra" value="${b.gotra}" oninput="ReadyTemplates.updateBio('gotra',this.value)" /></div>
          </div>
          <div class="form-group"><label class="form-label">Education</label><input class="form-control" placeholder="Degree, College/University" value="${b.education}" oninput="ReadyTemplates.updateBio('education',this.value)" /></div>
          <div class="grid-2">
            <div class="form-group"><label class="form-label">Occupation</label><input class="form-control" placeholder="Job / Business" value="${b.occupation}" oninput="ReadyTemplates.updateBio('occupation',this.value)" /></div>
            <div class="form-group"><label class="form-label">Income</label><input class="form-control" placeholder="Annual Income" value="${b.income}" oninput="ReadyTemplates.updateBio('income',this.value)" /></div>
          </div>

          <div class="font-bold text-xs text-muted mb-2 mt-2">FAMILY &amp; CONTACT</div>
          <div class="form-group"><label class="form-label">Father's Name &amp; Occupation</label><input class="form-control" placeholder="Father's Name" value="${b.father}" oninput="ReadyTemplates.updateBio('father',this.value)" /></div>
          <div class="form-group"><label class="form-label">Mother's Name &amp; Occupation</label><input class="form-control" placeholder="Mother's Name" value="${b.mother}" oninput="ReadyTemplates.updateBio('mother',this.value)" /></div>
          <div class="form-group"><label class="form-label">Siblings</label><input class="form-control" placeholder="Brothers / Sisters" value="${b.siblings}" oninput="ReadyTemplates.updateBio('siblings',this.value)" /></div>
          <div class="grid-2">
            <div class="form-group"><label class="form-label">Address</label><input class="form-control" placeholder="Full Address" value="${b.address}" oninput="ReadyTemplates.updateBio('address',this.value)" /></div>
            <div class="form-group"><label class="form-label">Mobile</label><input class="form-control" placeholder="Contact Number" value="${b.mobile}" oninput="ReadyTemplates.updateBio('mobile',this.value)" /></div>
          </div>
        </div>

        <div class="template-preview-wrap">
          <div id="biodataPaper" class="doc-a4-preview" style="background:${t.bg};border:6px double ${t.border};padding:24px;">
            ${this.buildBiodataHTML()}
          </div>
        </div>
      </div>
    `;
  },

  buildBiodataHTML() {
    const b = this.biodata;
    const t = BIODATA_THEMES.find(x => x.id === b.theme) || BIODATA_THEMES[0];
    const hi = b.lang === "hi";
    const row = (lbl, val) => val ? `<tr><td style="padding:3px 8px 3px 0;font-weight:700;color:#52525B;width:36%;vertical-align:top;">${lbl}</td><td style="padding:3px 0;">: ${val}</td></tr>` : "";
    return `
      <div style="text-align:center;color:${t.header};font-weight:700;font-size:12px;">${b.topLine}</div>
      <div style="text-align:center;font-size:20px;font-weight:800;color:${t.header};margin:2px 0 12px;letter-spacing:0.06em;border-bottom:2px solid ${t.accent};padding-bottom:6px;">${(b.heading || "BIODATA").toUpperCase()}</div>
      <div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;">
        <div style="flex:1;">
          <div style="font-weight:800;color:${t.accent};font-size:12px;margin-bottom:4px;text-transform:uppercase;">${hi ? "व्यक्तिगत विवरण" : "Personal Details"}</div>
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            ${row(hi ? "नाम" : "Name", b.name)}
            ${row(hi ? "जन्म तिथि" : "Date of Birth", b.dob)}
            ${row(hi ? "जन्म समय" : "Time of Birth", b.tob)}
            ${row(hi ? "जन्म स्थान" : "Place of Birth", b.pob)}
            ${row(hi ? "कद" : "Height", b.height)}
            ${row(hi ? "रंग" : "Complexion", b.complexion)}
            ${row(hi ? "जाति" : "Caste", b.caste)}
            ${row(hi ? "गोत्र" : "Gotra", b.gotra)}
            ${row(hi ? "शिक्षा" : "Education", b.education)}
            ${row(hi ? "व्यवसाय" : "Occupation", b.occupation)}
            ${row(hi ? "आय" : "Income", b.income)}
          </table>
        </div>
        ${b.photo ? `<img src="${b.photo}" style="width:92px;height:118px;object-fit:cover;border:3px solid ${t.border};border-radius:6px;" />` : ""}
      </div>
      <div style="font-weight:800;color:${t.accent};font-size:12px;margin:12px 0 4px;text-transform:uppercase;border-top:1px solid #E5E7EB;padding-top:8px;">${hi ? "पारिवारिक विवरण" : "Family Details"}</div>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        ${row(hi ? "पिता का नाम" : "Father's Name", b.father)}
        ${row(hi ? "माता का नाम" : "Mother's Name", b.mother)}
        ${row(hi ? "भाई / बहन" : "Siblings", b.siblings)}
      </table>
      <div style="font-weight:800;color:${t.accent};font-size:12px;margin:12px 0 4px;text-transform:uppercase;border-top:1px solid #E5E7EB;padding-top:8px;">${hi ? "संपर्क विवरण" : "Contact Details"}</div>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        ${row(hi ? "पता" : "Address", b.address)}
        ${row(hi ? "मोबाइल" : "Mobile", b.mobile)}
      </table>
    `;
  },

  updateBio(k, v) {
    this.biodata[k] = v;
    const p = document.getElementById("biodataPaper");
    if (p) p.innerHTML = this.buildBiodataHTML();
  },
  uploadBioPhoto(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => { this.biodata.photo = ev.target.result; this.updateBio("photo", ev.target.result); };
    r.readAsDataURL(f);
  },
  fillBiodataExample() {
    Object.assign(this.biodata, { name: "Sample Name", dob: "12 March 1998", tob: "7:30 AM", pob: "Jaipur, Rajasthan", height: "5' 9\"", complexion: "Fair", education: "B.Tech (CS)", occupation: "Software Engineer", income: "₹10 LPA", caste: "General", gotra: "Bharadwaj", father: "Father Name (Govt. Service)", mother: "Mother Name (Homemaker)", siblings: "1 Younger Sister", address: "Jaipur, Rajasthan", mobile: "98XXXXXXXX" });
    this.renderBiodata(document.getElementById("mainContent"));
  },
  clearBiodata() {
    ["name","dob","tob","pob","height","complexion","education","occupation","income","caste","gotra","father","mother","siblings","address","mobile"].forEach(k => this.biodata[k] = "");
    this.biodata.photo = "";
    this.renderBiodata(document.getElementById("mainContent"));
  },

  /* ========================================================================
     2. RESUME / CV MAKER (Blank by default)
     ======================================================================== */
  resume: {
    theme: "classic",
    lang: "en",
    photo: "",
    name: "",
    title: "",
    mobile: "",
    email: "",
    address: "",
    objective: "",
    education: "",
    experience: "",
    skills: "",
    languages: "",
    personal: "",
    declaration: "I hereby declare that the information given above is true to the best of my knowledge and belief."
  },

  renderResume(el) {
    const r = this.resume;
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3" style="flex-wrap:wrap;gap:8px;">
        <div class="flex items-center gap-2">
          <button class="btn btn-outline btn-xs" onclick="navigateTo('tools','templates')">← Templates</button>
          <h2 style="margin:0;font-size:19px;font-weight:800;">Resume / CV Maker</h2>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.fillResumeExample()">Fill example</button>
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.clearResume()">Clear all</button>
          <button class="btn btn-outline btn-xs" onclick="ReadyTemplates.downloadDoc('resumePaper','resume-cv','jpg')">Download JPG</button>
          <button class="btn btn-primary btn-xs" onclick="printElement('resumePaper')">🖨️ Print / Save PDF</button>
        </div>
      </div>

      <div class="template-builder">
        <div class="card card-pad">
          <label class="form-label">DESIGN</label>
          <div class="grid-3 mb-3" style="gap:8px;">
            ${RESUME_THEMES.map(th => `
              <button class="poster-theme-btn ${r.theme===th.id?'active':''}" onclick="ReadyTemplates.resume.theme='${th.id}';ReadyTemplates.renderResume(document.getElementById('mainContent'));">
                <div style="height:16px;border-radius:4px;background:${th.accent};margin-bottom:4px;"></div>
                <div class="font-bold">${th.name}</div>
                <div style="font-size:9.5px;color:var(--text-muted);">${th.sub}</div>
              </button>
            `).join("")}
          </div>

          <div class="form-group"><label class="form-label">Photo (optional)</label><input type="file" accept="image/*" class="form-control" onchange="ReadyTemplates.uploadResumePhoto(event)" /></div>
          <div class="grid-2">
            <div class="form-group"><label class="form-label">Full name</label><input class="form-control" placeholder="Candidate Full Name" value="${r.name}" oninput="ReadyTemplates.updateRes('name',this.value)" /></div>
            <div class="form-group"><label class="form-label">Post applied for / Title</label><input class="form-control" placeholder="e.g. Computer Operator" value="${r.title}" oninput="ReadyTemplates.updateRes('title',this.value)" /></div>
            <div class="form-group"><label class="form-label">Mobile</label><input class="form-control" placeholder="10-digit mobile" value="${r.mobile}" oninput="ReadyTemplates.updateRes('mobile',this.value)" /></div>
            <div class="form-group"><label class="form-label">Email</label><input class="form-control" placeholder="email@example.com" value="${r.email}" oninput="ReadyTemplates.updateRes('email',this.value)" /></div>
          </div>
          <div class="form-group"><label class="form-label">Address</label><input class="form-control" placeholder="City, District, State" value="${r.address}" oninput="ReadyTemplates.updateRes('address',this.value)" /></div>
          <div class="form-group"><label class="form-label">Career Objective</label><textarea class="form-control" placeholder="Short career goal..." oninput="ReadyTemplates.updateRes('objective',this.value)">${r.objective}</textarea></div>
          <div class="form-group"><label class="form-label">Education (one per line, columns with |)</label><textarea class="form-control" placeholder="10th | RBSE | 2018 | 72%&#10;12th | RBSE | 2020 | 75%" oninput="ReadyTemplates.updateRes('education',this.value)">${r.education}</textarea></div>
          <div class="form-group"><label class="form-label">Experience (one per line)</label><textarea class="form-control" placeholder="Company name, role, years..." oninput="ReadyTemplates.updateRes('experience',this.value)">${r.experience}</textarea></div>
          <div class="form-group"><label class="form-label">Skills (one per line)</label><textarea class="form-control" placeholder="MS Office, Tally, Typing..." oninput="ReadyTemplates.updateRes('skills',this.value)">${r.skills}</textarea></div>
          <div class="form-group"><label class="form-label">Personal Details</label><textarea class="form-control" placeholder="Father's name, DOB, Nationality..." oninput="ReadyTemplates.updateRes('personal',this.value)">${r.personal}</textarea></div>
        </div>

        <div class="template-preview-wrap">
          <div id="resumePaper" class="doc-a4-preview">${this.buildResumeHTML()}</div>
        </div>
      </div>
    `;
  },

  buildResumeHTML() {
    const r = this.resume;
    const t = RESUME_THEMES.find(x => x.id === r.theme) || RESUME_THEMES[0];
    const eduRows = (r.education || "").split("\n").filter(Boolean).map(line => {
      const cols = line.split("|").map(s => s.trim());
      return `<tr><td style="border:1px solid #D4D4D8;padding:3px 6px;">${cols[0]||""}</td><td style="border:1px solid #D4D4D8;padding:3px 6px;">${cols[1]||""}</td><td style="border:1px solid #D4D4D8;padding:3px 6px;">${cols[2]||""}</td><td style="border:1px solid #D4D4D8;padding:3px 6px;">${cols[3]||""}</td></tr>`;
    }).join("");
    const bullets = (txt) => (txt || "").split("\n").filter(Boolean).map(l => `<li>${l}</li>`).join("");

    return `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid ${t.accent};padding-bottom:8px;margin-bottom:10px;">
        <div>
          <div style="font-size:20px;font-weight:800;color:${t.accent};">${r.name || "FULL NAME"}</div>
          <div style="font-size:12px;font-weight:600;color:#52525B;">${r.title}</div>
          <div style="font-size:10px;color:#52525B;margin-top:4px;">${r.mobile ? "📞 " + r.mobile : ""} ${r.email ? "· ✉️ " + r.email : ""}<br/>${r.address ? "📍 " + r.address : ""}</div>
        </div>
        ${r.photo ? `<img src="${r.photo}" style="width:74px;height:90px;object-fit:cover;border:2px solid ${t.accent};border-radius:4px;" />` : ""}
      </div>
      ${r.objective ? `<div style="font-weight:800;color:${t.accent};font-size:11px;text-transform:uppercase;margin-bottom:3px;">Career Objective</div><p style="margin:0 0 10px;font-size:10.5px;">${r.objective}</p>` : ""}

      ${eduRows ? `
        <div style="font-weight:800;color:${t.accent};font-size:11px;text-transform:uppercase;margin-bottom:4px;">Education</div>
        <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:10px;">
          <thead><tr style="background:#F4F4F5;"><th style="border:1px solid #D4D4D8;padding:4px 6px;text-align:left;">Exam</th><th style="border:1px solid #D4D4D8;padding:4px 6px;text-align:left;">Board / University</th><th style="border:1px solid #D4D4D8;padding:4px 6px;text-align:left;">Year</th><th style="border:1px solid #D4D4D8;padding:4px 6px;text-align:left;">Marks</th></tr></thead>
          <tbody>${eduRows}</tbody>
        </table>
      ` : ""}

      ${r.experience ? `<div style="font-weight:800;color:${t.accent};font-size:11px;text-transform:uppercase;margin-bottom:3px;">Experience</div><ul style="margin:0 0 10px;padding-left:16px;font-size:10.5px;">${bullets(r.experience)}</ul>` : ""}
      ${r.skills ? `<div style="font-weight:800;color:${t.accent};font-size:11px;text-transform:uppercase;margin-bottom:3px;">Skills</div><ul style="margin:0 0 10px;padding-left:16px;font-size:10.5px;">${bullets(r.skills)}</ul>` : ""}
      ${r.personal ? `<div style="font-weight:800;color:${t.accent};font-size:11px;text-transform:uppercase;margin-bottom:3px;">Personal Details</div><div style="font-size:10.5px;white-space:pre-line;margin-bottom:10px;">${r.personal}</div>` : ""}

      <div style="font-size:10px;color:#52525B;border-top:1px solid #E5E7EB;padding-top:6px;">
        <strong>Declaration:</strong> ${r.declaration}
        <div style="display:flex;justify-content:space-between;margin-top:14px;font-weight:700;color:#18181B;">
          <span>Date: ${new Date().toLocaleDateString("en-IN")}</span><span>(${r.name || "Signature"})</span>
        </div>
      </div>
    `;
  },

  updateRes(k, v) {
    this.resume[k] = v;
    const p = document.getElementById("resumePaper");
    if (p) p.innerHTML = this.buildResumeHTML();
  },
  uploadResumePhoto(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => { this.resume.photo = ev.target.result; this.updateRes("photo", ev.target.result); };
    r.readAsDataURL(f);
  },
  fillResumeExample() {
    Object.assign(this.resume, { name: "Candidate Name", title: "Computer Operator / Data Entry", mobile: "98XXXXXXXX", email: "name@example.com", address: "Jaipur, Rajasthan", objective: "To work in a reputed organisation where I can use my skills and keep learning.", education: "10th | RBSE | 2018 | 70%\n12th | RBSE | 2020 | 74%\nB.Com | University of Rajasthan | 2023 | 65%", experience: "Data Entry Operator, 1 year", skills: "Hindi & English Typing\nMS Word, Excel, PowerPoint\nTally Prime", personal: "Date of Birth: 01 Jan 2002\nNationality: Indian" });
    this.renderResume(document.getElementById("mainContent"));
  },
  clearResume() {
    ["name","title","mobile","email","address","objective","education","experience","skills","languages","personal"].forEach(k => this.resume[k] = "");
    this.resume.photo = "";
    this.renderResume(document.getElementById("mainContent"));
  },

  /* ========================================================================
     3. APPLICATION LETTERS, INVITATION CARDS & NOTICES
     ======================================================================== */
  renderLetters(el) {
    const presets = {
      bank: { title: "Bank KYC / Mobile Number Update", body: "सेवा में,\nशाखा प्रबंधक महोदय,\nभारतीय स्टेट बैंक (SBI),\nशाखा: _____________\n\nविषय: खाते में मोबाइल नंबर अपडेट / KYC कराने हेतु प्रार्थना पत्र।\n\nमहोदय,\nसविनय निवेदन है कि मैं _____________ आपके बैंक का खाताधारक हूँ। मेरी खाता संख्या _____________ है। कृपया मेरे खाते में मेरा नया मोबाइल नंबर _____________ लिंक करने की कृपा करें।\n\nधन्यवाद।\nभवदीय,\nनाम: _____________\nमोबाइल: _____________" },
      leave: { title: "School / College Leave Application", body: "To,\nThe Principal,\n________________ School / College,\n\nSubject: Application for 2 days sick leave.\n\nRespected Sir/Madam,\nWith due respect, I beg to state that I am a student of Class _______. I am suffering from fever since last night, so I am unable to attend classes for two days.\nKindly grant me leave from ______ to ______.\n\nThanking you,\nYours obediently,\nName: _____________\nRoll No.: _______" },
      tc: { title: "Transfer Certificate (TC) Application", body: "सेवा में,\nप्रधानाचार्य महोदय,\n________________ विद्यालय,\n\nविषय: स्थानांतरण प्रमाण-पत्र (TC) प्राप्त करने हेतु प्रार्थना पत्र।\n\nमहोदय,\nनिवेदन है कि मैंने आपके विद्यालय से कक्षा _____ उत्तीर्ण की है। आगे की पढ़ाई हेतु मुझे टी.सी. (TC) की आवश्यकता है। कृपया मुझे स्थानांतरण प्रमाण-पत्र प्रदान करने की कृपा करें।\n\nभवदीय,\nनाम: _____________" }
    };
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <div class="flex items-center gap-2"><button class="btn btn-outline btn-xs" onclick="navigateTo('tools','templates')">← Templates</button><h2 style="margin:0;font-size:19px;">Application Letters</h2></div>
        <button class="btn btn-primary btn-xs" onclick="printElement('letterPaper')">🖨️ Print / Save PDF</button>
      </div>
      <div class="template-builder">
        <div class="card card-pad">
          <label class="form-label">CHOOSE FORMAT</label>
          <div class="option-chip-group mb-3">
            ${Object.entries(presets).map(([k, v]) => `<button class="btn btn-outline btn-xs" onclick="document.getElementById('letterInput').value=this.dataset.b;document.getElementById('letterPaper').textContent=this.dataset.b;" data-b="${v.body.replace(/"/g,'&quot;')}">${v.title}</button>`).join("")}
          </div>
          <textarea id="letterInput" class="form-control" style="min-height:300px;" oninput="document.getElementById('letterPaper').textContent=this.value">${presets.bank.body}</textarea>
        </div>
        <div class="template-preview-wrap">
          <div id="letterPaper" class="doc-a4-preview" style="white-space:pre-wrap;font-size:13px;line-height:1.7;padding:36px;">${presets.bank.body}</div>
        </div>
      </div>
    `;
  },

  renderCards(el) {
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <div class="flex items-center gap-2"><button class="btn btn-outline btn-xs" onclick="navigateTo('tools','templates')">← Templates</button><h2 style="margin:0;font-size:19px;">Invitation &amp; Shaadi Card</h2></div>
        <button class="btn btn-primary btn-xs" onclick="printElement('cardPaper')">🖨️ Print / Save PDF</button>
      </div>
      <div class="template-builder">
        <div class="card card-pad">
          <div class="form-group"><label class="form-label">Top Mantra</label><input id="c_top" class="form-control" value="॥ श्री गणेशाय नमः ॥" oninput="ReadyTemplates.updateCard()" /></div>
          <div class="form-group"><label class="form-label">Event Title</label><input id="c_title" class="form-control" value="शुभ विवाह निमंत्रण" oninput="ReadyTemplates.updateCard()" /></div>
          <div class="form-group"><label class="form-label">Names / Main Highlight</label><input id="c_names" class="form-control" placeholder="चि. _______  संग  सौ. कां. _______" value="" oninput="ReadyTemplates.updateCard()" /></div>
          <div class="form-group"><label class="form-label">Date &amp; Venue</label><textarea id="c_details" class="form-control" placeholder="दिनांक, समय, स्थान व दर्शनाभिलाषी..." oninput="ReadyTemplates.updateCard()"></textarea></div>
        </div>
        <div class="template-preview-wrap">
          <div id="cardPaper" class="doc-a4-preview" style="background:#FFFBF0;border:8px double #B91C1C;text-align:center;display:flex;flex-direction:column;justify-content:center;padding:34px;"></div>
        </div>
      </div>
    `;
    this.updateCard();
  },

  updateCard() {
    const p = document.getElementById("cardPaper");
    if (!p) return;
    p.innerHTML = `
      <div style="color:#B45309;font-weight:700;font-size:14px;">${document.getElementById("c_top").value}</div>
      <div style="color:#991B1B;font-size:26px;font-weight:800;margin:14px 0;">${document.getElementById("c_title").value}</div>
      <div style="font-size:22px;font-weight:800;color:#18181B;padding:16px;border-top:2px solid #D97706;border-bottom:2px solid #D97706;margin:14px 0;">${document.getElementById("c_names").value || "नाम यहाँ लिखें"}</div>
      <div style="white-space:pre-line;font-size:14px;line-height:1.8;color:#3F3F46;margin-top:10px;">${document.getElementById("c_details").value || "दिनांक, समय व स्थान यहाँ लिखें"}</div>
    `;
  },

  renderNotice(el) {
    el.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <div class="flex items-center gap-2"><button class="btn btn-outline btn-xs" onclick="navigateTo('tools','templates')">← Templates</button><h2 style="margin:0;font-size:19px;">Shop Notice / Project Front Page</h2></div>
        <button class="btn btn-primary btn-xs" onclick="printElement('noticePaper')">🖨️ Print / Save PDF</button>
      </div>
      <div class="template-builder">
        <div class="card card-pad">
          <div class="form-group"><label class="form-label">Headline</label><input id="n_head" class="form-control" value="यहाँ ऑनलाइन फॉर्म एवं प्रिंटआउट किए जाते हैं" oninput="ReadyTemplates.updateNotice()" /></div>
          <div class="form-group"><label class="form-label">Details (one per line)</label><textarea id="n_body" class="form-control" style="min-height:160px;" oninput="ReadyTemplates.updateNotice()">• आधार कार्ड / पैन कार्ड प्रिंट\n• पासपोर्ट साइज फोटो (5 मिनट में)\n• सभी सरकारी एवं कॉलेज फॉर्म\n• लेमिनेशन एवं स्पाइरल बाइंडिंग</textarea></div>
          <div class="form-group"><label class="form-label">Footer / Shop Name</label><input id="n_foot" class="form-control" placeholder="Your Shop Name" value="${Store.getShop().name || ''}" oninput="ReadyTemplates.updateNotice()" /></div>
        </div>
        <div class="template-preview-wrap">
          <div id="noticePaper" class="doc-a4-preview" style="border:6px solid #E85D26;padding:30px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;"></div>
        </div>
      </div>
    `;
    this.updateNotice();
  },

  updateNotice() {
    const p = document.getElementById("noticePaper");
    if (!p) return;
    p.innerHTML = `
      <div style="background:#E85D26;color:#fff;padding:18px;border-radius:10px;font-size:22px;font-weight:800;">${document.getElementById("n_head").value}</div>
      <div style="text-align:left;white-space:pre-line;font-size:17px;font-weight:700;line-height:2.1;padding:20px;">${document.getElementById("n_body").value}</div>
      <div style="border-top:3px solid #18181B;padding-top:12px;font-size:18px;font-weight:800;">${document.getElementById("n_foot").value}</div>
    `;
  },

  /* ---------- Rate List Maker & Print Price Calculator Modals ---------- */
  openRateListModal() {
    const s = Store.getShop();
    openModal(`
      <div class="flex justify-between items-center mb-3">
        <h3 style="margin:0;">📋 Shop Rate List Poster</h3>
        <button class="btn btn-ghost btn-icon" onclick="closeModal()">✕</button>
      </div>
      <div id="rateCardPrint" class="card card-pad" style="border:3px solid var(--primary);">
        <div class="text-center" style="border-bottom:2px solid var(--primary);padding-bottom:8px;margin-bottom:12px;">
          <div style="font-size:20px;font-weight:800;color:var(--primary);">${s.name || "PRINT SHOP"}</div>
          <div class="text-xs font-bold">PRINT &amp; DIGITAL SEVA RATE LIST</div>
        </div>
        <table style="width:100%;font-size:14px;border-collapse:collapse;">
          <tr><td style="padding:7px 0;border-bottom:1px solid #eee;">B&amp;W Printout (A4)</td><td style="text-align:right;font-weight:800;">₹${s.rates.bwPerPage} / page</td></tr>
          <tr><td style="padding:7px 0;border-bottom:1px solid #eee;">Colour Printout (A4)</td><td style="text-align:right;font-weight:800;">₹${s.rates.colorPerPage} / page</td></tr>
          <tr><td style="padding:7px 0;border-bottom:1px solid #eee;">Aadhaar / PAN Card Print</td><td style="text-align:right;font-weight:800;">₹${s.rates.idCardColor}</td></tr>
          <tr><td style="padding:7px 0;border-bottom:1px solid #eee;">Passport Size Photos (12–16)</td><td style="text-align:right;font-weight:800;">₹${s.rates.passportSheet}</td></tr>
          <tr><td style="padding:7px 0;">Resume / Marriage Biodata</td><td style="text-align:right;font-weight:800;">₹${s.rates.biodataResume}</td></tr>
        </table>
      </div>
      <button class="btn btn-primary w-full mt-3" onclick="printElement('rateCardPrint')">🖨️ Print Rate List</button>
    `);
  },

  openPriceCalcModal() {
    const r = Store.getShop().rates;
    openModal(`
      <div class="flex justify-between items-center mb-3">
        <h3 style="margin:0;">🧮 Print Price Calculator</h3>
        <button class="btn btn-ghost btn-icon" onclick="closeModal()">✕</button>
      </div>
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Pages</label><input type="number" id="calc_p" class="form-control" value="5" min="1" oninput="ReadyTemplates.recalcPrice()" /></div>
        <div class="form-group"><label class="form-label">Copies</label><input type="number" id="calc_c" class="form-control" value="1" min="1" oninput="ReadyTemplates.recalcPrice()" /></div>
      </div>
      <div class="form-group">
        <label class="form-label">Print Type</label>
        <select id="calc_t" class="form-control" onchange="ReadyTemplates.recalcPrice()">
          <option value="${r.bwPerPage}">Black &amp; White (₹${r.bwPerPage}/page)</option>
          <option value="${r.colorPerPage}">Colour (₹${r.colorPerPage}/page)</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Extra (Lamination / Binding ₹)</label><input type="number" id="calc_ex" class="form-control" value="0" min="0" oninput="ReadyTemplates.recalcPrice()" /></div>
      <div class="card card-pad text-center" style="background:var(--primary-light);border-color:var(--primary-border);">
        <div class="text-xs font-bold text-muted">TOTAL AMOUNT</div>
        <div id="calc_total" style="font-size:32px;font-weight:800;color:var(--primary);">₹${5 * r.bwPerPage}</div>
      </div>
    `);
  },

  recalcPrice() {
    const p = Number(document.getElementById("calc_p").value) || 0;
    const c = Number(document.getElementById("calc_c").value) || 0;
    const rate = Number(document.getElementById("calc_t").value) || 0;
    const ex = Number(document.getElementById("calc_ex").value) || 0;
    document.getElementById("calc_total").textContent = "₹" + (p * c * rate + ex);
  },

  async downloadDoc(elId, filename, fmt = "jpg") {
    const el = document.getElementById(elId);
    if (!el) return;
    if (typeof html2canvas !== "undefined") {
      const c = await html2canvas(el, { scale: 2 });
      const a = document.createElement("a");
      a.href = c.toDataURL("image/jpeg", 0.95);
      a.download = filename + "." + fmt;
      a.click();
      showToast("Downloaded!", "success");
    } else {
      printElement(elId);
    }
  }
};
