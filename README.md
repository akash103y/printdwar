# ScanSePrint / PrintDwar Pro (v3.0 — 100% Free Edition)

A complete, 100% free QR-based print shop management & customer self-service web app ready for direct GitHub Pages hosting (flat root-level files).

## What's Fixed in v3.0
1. **Aadhaar / PAN Card Auto-Crop & Saaf Scan**: Automatically detects card borders, auto-rotates vertical photos to landscape, removes dark shadows for a clean white scan, and includes an interactive 4-corner touch cropper (`Kone theek karein`).
2. **Real-Time Order Notification Sound & Live Screen Display**: Auto-unlocked 4-note shop bell chime + flashing live alert banner + 2.5s polling + optional **Firebase Realtime Database URL** in Shop Settings for true cross-device live order sync across separate phones & PCs.
3. **Real Login Gate & Clean Blank Forms**: `shop.html` requires signing in via `login.html` (`Create account` / `Sign in`). All shop settings, orders, and Ready Templates start blank for new shopkeepers.
4. **100% Free Forever**: All paid plans, billing pages, and 24-hour trial banners have been removed.
5. **WhatsApp Support**: Updated everywhere to **`6377625255`** (`https://wa.me/916377625255`).

## Cross-Device Live Sync (2-Minute Free Setup)
GitHub Pages is static hosting, so without a cloud URL, orders sync only within the same browser/device. To receive customer orders from **different phones** live on your shop PC/phone with sound:
1. Go to [Firebase Console](https://console.firebase.google.com/) → Create a free project.
2. Open **Build → Realtime Database → Create Database** (Test mode).
3. Copy your database URL (`https://...-default-rtdb.firebaseio.com`), paste it in **Shop Settings → Live Cloud Sync**, click **Save**, and share your updated QR code!
