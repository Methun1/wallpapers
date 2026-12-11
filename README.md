# Wallpapers

Suggests iPhone wallpapers (about 1,000 photos from Unsplash photographers, via picsum.photos),
cut to your screen's exact size. Tap one to preview it under a lock-screen clock, then
**Set as wallpaper**.

iPhone only lets Apple's Shortcuts app change the wallpaper, so the button runs a small
shortcut you make once. The shortcut takes the picture straight from the web: nothing is saved
to Photos and nothing needs deleting later. The app shows the steps (⚙︎) the first time it opens.

## Put it on GitHub Pages

1. github.com → **New repository** → name it `wallpapers` → Public → Create.
2. **Add file → Upload files** → index.html, sw.js, manifest.webmanifest and the three icon PNGs → Commit.
3. **Settings → Pages** → Deploy from a branch → `main`, `/ (root)` → Save.
4. The app is at `https://methun1.github.io/wallpapers/`.

## On the iPhone

1. Open the address in **Safari** → Share → **Add to Home Screen**.
2. Open it and follow the set-up steps to make the **Set Wallpaper** shortcut (2 minutes, once).
3. Tap **Test**. The first time, iPhone asks to allow the shortcut: tap **Always Allow**.

Optional: a Shortcuts automation can give you a new wallpaper every morning (steps in ⚙︎).
