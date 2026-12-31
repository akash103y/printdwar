# ScanSePrint / PrintDwar Pro — Complete QR Print Shop Platform

यह **ScanSePrint (`scanseprint.in`)** के दोनों वीडियो में दिखाए गए सभी फीचर्स, लेआउट, टूल्स और परफॉरमेंस को ध्यान में रखकर बनाया गया **Complete Production-Ready Multi-Page Web App** है।

## इसमें कौन-कौन से फीचर्स शामिल हैं?

1. **Landing Page (`index.html`)** — Hero section, Windows App strip, Before/After comparison, 4 Steps, Dark feature band, Bento grid, 3-tier Pricing (₹0 Trial / ₹149 Monthly / ₹649 Yearly), Privacy Auto-Delete section, FAQ Accordion।
2. **Auth / Signup Page (`login.html`)** — 24-Hour Free Trial split layout, Create Account / Sign In tabs, Google Sign-In & Email Login।
3. **Shop Owner Dashboard (`shop.html` + `js/shop.js`)**:
   - **Dashboard**: Dynamic Greeting, New Orders & Ready for Pickup cards, 4 Dark Revenue cards, Setup Progress Bar, Live Order Queue preview, Slide-over Order Details Drawer।
   - **Real-Time Sync + Sound Alert**: जब कस्टमर `customer.html` से ऑर्डर भेजता है, तो `shop.html` में **तुरंत Notification + Sound Chime** बजती है और Token Status (`Order mila` → `Print ready` → `Le liya`) लाइव अपडेट होता है!
   - **Print Modal**: `Print now` (`window.print`), "Did the pages print correctly?" confirmation, `Send to printer app` (Web Share API), और Mopria / Wi-Fi Direct प्रिंटर गाइड।
   - **Shop QR Code Poster Studio**: 8 Poster Themes (`Signature`, `Midnight`, `Counter Ticket`, `Digital Seva`, `Wall Poster`, `Studio`, `Phone to Print`, `Campus`), Real Scannable QR Code, Hindi/English toggle, Ink Saver B&W mode, A4 PDF Download & Print।
4. **Print Studio (`js/studio.js`)**:
   - Paper Sizes (`A4`, `A3`, `A5`, `Letter`, `Legal`, `4×6`, `5×7`), Portrait/Landscape, Zoom, Multi-page (`Add page`, `Duplicate page`), Cutting Lines toggle।
   - **Passport Photo Sheet Maker**: 35×45 mm, 30×38 mm, 2×2 in, 1–48 copies, custom Gap X/Y।
   - **ID Card & Doc Layouts**: Front & Back side-by-side (exact 85.6 × 54 mm), Stacked, 8 Copies, 2/4 Docs।
   - **Interactive Canvas**: Drag, Resize, Rotate 90°, B&W toggle, Background swatches, Brightness slider, Text & Shapes, 300 DPI PDF/PNG/JPEG export।
5. **Editing Tools (`js/tools.js`)**:
   - **Auto Crop & Scan**: 4-Corner Perspective Warp Crop & Straighten Modal, B&W / Saaf / Sharp scan filters, Highlight, Whiteout, Signature drawing tools, Brightness/Contrast/Threshold Fine-Tune sliders, Print & PDF Download।
   - **Smart Background Remover**: Person/Other mode, Border-sampled Flood-Fill cutout, White/Blue/Red/Grey/Custom Color Picker, Erase & Restore Touch-up Brush, Sensitivity & Edge Softness sliders, Hold-to-see-original, **1-click "Make passport sheet →"** handoff।
6. **Ready Templates (`js/templates.js`)**:
   - **Marriage Biodata Maker** (6 Themes: Classic, Royal, Shahi, Swastik, Sushil, Modern; Hindi/English; Photo upload; Live A4 Preview; Print/PDF/JPG)।
   - **Resume / CV Maker** (3 Themes: Classic, Blue, Modern; Education pipe-table parser; Live A4 Preview)।
   - **Application Letters** (Bank KYC, Leave, TC), **Shaadi / Invitation Card**, **Shop Notice**, **Rate List Maker**, और **Print Price Calculator**।
7. **Customer Self-Service QR Portal (`customer.html` + `js/customer.js`)**:
   - Mobile-first Hinglish 3-step/4-step wizard (`File → Settings → Preview`)।
   - Bottom sheet (`Document`, `Gallery`, `Camera` + WhatsApp tips)।
   - **Aadhaar / PAN Card Flow** (`Front → Back → Exact A4 Side-by-Side`)।
   - **Passport Photo Flow** (`Photo → Auto BG Remove & Rang + Zoom → Size & Qty + Cutting Lines → Check`)।
   - **Live A4 Preview** with `Original` / `Saaf scan` / `B&W scan` और `B&W print` / `Colour print` toggles + **Live Token & Pickup Code Tracker**।

## कैसे चलाएं (How to Run / Deploy)
- **Local Test**: ZIP को Extract करें और एक टैब में `shop.html` और दूसरे टैब में `customer.html` खोलें। `customer.html` से कोई भी फाइल/आधार/पासपोर्ट फोटो भेजें — `shop.html` में रियल-टाइम ऑर्डर आ जाएगा!
- **GitHub Pages / Netlify / Vercel**: इस पूरे फोल्डर की फाइलें अपनी GitHub repo (`printdwar`) में अपलोड करें और GitHub Pages ऑन कर दें।
- **Multi-Device Cloud Sync (Optional)**: अलग-अलग फोन और PC के बीच लाइव ऑर्डर सिंक करने के लिए `config.js` में अपना Firebase config जोड़ें।
