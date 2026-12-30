// tools.js
const out = document.getElementById('out');

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

// 1A. Fast Remove (Plain / White Background - 100% Free & Instant)
window.removePlainBg = () => {
  const file = document.getElementById('bgFile').files[0];
  const bgColor = document.getElementById('bgColor').value;
  const tol = parseInt(document.getElementById('bgTol').value) || 40;
  const status = document.getElementById('bgStatus');
  const preview = document.getElementById('bgPreview');

  if (!file) return alert('Pehle photo chunein.');
  status.textContent = 'Process ho raha hai...';

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    // Top-left pixel ko background color maanein
    const r0 = d[0], g0 = d[1], b0 = d[2];

    for (let i = 0; i < d.length; i += 4) {
      const dist = Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0);
      if (dist < tol) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = canvas.width;
    finalCanvas.height = canvas.height;
    const fctx = finalCanvas.getContext('2d');
    if (bgColor !== 'transparent') {
      fctx.fillStyle = bgColor;
      fctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
    }
    fctx.drawImage(canvas, 0, 0);

    finalCanvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      preview.innerHTML = `<img src="${url}" style="max-height:260px;border:1px dashed #94a3b8;background:repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%) 50%/16px 16px"><br><button id="dlBg">Download Photo</button>`;
      document.getElementById('dlBg').onclick = () => downloadBlob(blob, 'bg-removed.png');
      status.textContent = 'Taiyar! Background hat gaya hai.';
    }, 'image/png');
  };
  img.src = URL.createObjectURL(file);
};

// 1B. AI Auto Remove (Browser-based, 100% Free, No API Key)
window.removeAiBg = async () => {
  const file = document.getElementById('bgFile').files[0];
  const bgColor = document.getElementById('bgColor').value;
  const status = document.getElementById('bgStatus');
  const preview = document.getElementById('bgPreview');
  const btn = document.getElementById('aiBgBtn');

  if (!file) return alert('Pehle photo chunein.');
  btn.disabled = true;
  status.textContent = 'AI model load ho raha hai (pehli baar ~20-40 sec lag sakte hain)...';

  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.4.5/+esm');
    const removeBackground = mod.default || mod.removeBackground;
    const blob = await removeBackground(file);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (bgColor !== 'transparent') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(outBlob => {
        const url = URL.createObjectURL(outBlob);
        preview.innerHTML = `<img src="${url}" style="max-height:260px;border:1px dashed #94a3b8;background:repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%) 50%/16px 16px"><br><button id="dlAiBg">Download HD Photo</button>`;
        document.getElementById('dlAiBg').onclick = () => downloadBlob(outBlob, 'ai-bg-removed.png');
        status.textContent = 'AI ne background hata diya!';
      }, 'image/png');
    };
    img.src = URL.createObjectURL(blob);
  } catch (err) {
    status.textContent = 'AI load nahi ho paya. Kripya "Fast Remove" try karein ya internet check karein.';
    console.error(err);
  } finally {
    btn.disabled = false;
  }
};

// 2. Passport photo sheet
window.passport = async () => {
  const file = document.getElementById('pp').files[0];
  const n = parseInt(document.getElementById('ppn').value) || 8;
  if (!file) return alert('Photo chunein.');
  const url = URL.createObjectURL(file);
  out.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;padding:10px">` +
    Array(n).fill(`<img src="${url}" style="width:1.3in;height:1.7in;object-fit:cover;border:1px solid #ccc">`).join('') +
    `</div>`;
  setTimeout(() => window.print(), 300);
};

// 3. ID Card layout
window.idcard = () => {
  const f1 = document.getElementById('c1').files[0];
  const f2 = document.getElementById('c2').files[0];
  const crop = parseInt(document.getElementById('crop').value) || 0;
  if (!f1 && !f2) return alert('Photo daalein.');
  const imgStyle = `max-width:8.6cm;max-height:5.4cm;clip-path:inset(${crop}%);margin:8px;border:1px solid #000`;
  out.innerHTML = `${f1 ? `<img src="${URL.createObjectURL(f1)}" style="${imgStyle}">` : ''}` +
                  `${f2 ? `<img src="${URL.createObjectURL(f2)}" style="${imgStyle}">` : ''}`;
  setTimeout(() => window.print(), 300);
};

// 4. PDF Merge / Rotate
window.merge = async () => {
  const files = document.getElementById('mf').files;
  if (!files.length) return alert('PDF chunein.');
  const rot = parseInt(document.getElementById('rot').value) || 0;
  const { PDFDocument, degrees } = PDFLib;
  const merged = await PDFDocument.create();
  for (const f of files) {
    const doc = await PDFDocument.load(await f.arrayBuffer());
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach(p => {
      if (rot) p.setRotation(degrees(rot));
      merged.addPage(p);
    });
  }
  const bytes = await merged.save();
  downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'merged.pdf');
};

// 5. Image Compress
window.cimg = () => {
  const file = document.getElementById('ci').files[0];
  const q = parseFloat(document.getElementById('qval').value) || 0.7;
  if (!file) return alert('Image chunein.');
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const maxW = 1200;
    const scale = Math.min(1, maxW / img.width);
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(b => downloadBlob(b, 'compressed.jpg'), 'image/jpeg', q);
  };
  img.src = URL.createObjectURL(file);
};

// 6. PDF text edit
window.edit = async () => {
  const file = document.getElementById('ef').files[0];
  const text = document.getElementById('et').value;
  if (!file || !text) return alert('PDF aur Text dono daalein.');
  const { PDFDocument } = PDFLib;
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pIndex = Math.max(0, (parseInt(document.getElementById('ep').value) || 1) - 1);
  const page = doc.getPage(pIndex);
  page.drawText(text, {
    x: parseInt(document.getElementById('ex').value) || 50,
    y: parseInt(document.getElementById('ey').value) || 50,
    size: 14
  });
  downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'edited.pdf');
};

// 7. Word to PDF
window.word = async () => {
  const file = document.getElementById('wd').files[0];
  if (!file) return alert('.docx file chunein.');
  const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  out.innerHTML = DOMPurify.sanitize(res.value);
  setTimeout(() => window.print(), 300);
};

// 8. Cost Calculator
['kp', 'kc', 'kr'].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    const p = parseFloat(document.getElementById('kp').value) || 0;
    const c = parseFloat(document.getElementById('kc').value) || 0;
    const r = parseFloat(document.getElementById('kr').value) || 0;
    document.getElementById('kt').textContent = `Total: ₹${p * c * r}`;
  });
});

// 9. Rate list print
window.rates = () => {
  const name = document.getElementById('rn').value || 'Rate List';
  const list = document.getElementById('rl').value.replace(/\n/g, '<br>');
  out.innerHTML = `<div style="text-align:center;padding:24px"><h1>${name}</h1><p style="font-size:22px;line-height:2">${list}</p></div>`;
  setTimeout(() => window.print(), 200);
};
