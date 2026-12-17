# Wallpapers

Suggests iPhone wallpapers cut to your screen's exact size, from Picsum, Wikimedia Commons featured
pictures and NASA's Astronomy Picture of the Day, plus Unsplash and Pexels (with search and
categories) once you add their free keys in ⚙︎. Anime, Games, Movies and Art & 3D come from
Wallhaven through the small Wallpaper Sync script (WallpaperSync.gs, set up once, steps in ⚙︎). Tap one to preview it under a lock-screen clock, then
**Set as wallpaper**.

iPhone only lets Apple's Shortcuts app change the wallpaper, so the button runs a small
shortcut you make once. The shortcut takes the picture straight from the web: nothing is saved
to Photos and nothing needs deleting later. The app shows the steps (⚙︎) the first time it opens.

## Put it on GitHub Pages

1. github.com → **New repository** → name it `wallpapers` → Public → Create.
2. **Add file → Upload files** → index.html, sw.js, manifest.webmanifest and the three icon PNGs → Commit.
   (WallpaperSync.gs goes into Google Apps Script, not GitHub.)
3. **Settings → Pages** → Deploy from a branch → `main`, `/ (root)` → Save.
4. The app is at `https://methun1.github.io/wallpapers/`.

## On the iPhone

1. Open the address in **Safari** → Share → **Add to Home Screen**.
2. Open it and follow the set-up steps to make the **Set Wallpaper** shortcut (2 minutes, once).
3. Tap **Test**. The first time, iPhone asks to allow the shortcut: tap **Always Allow**.

Optional: a Shortcuts automation can give you a new wallpaper every morning (steps in ⚙︎).

## My Drive (your own pictures, version 13)
1. Put your wallpapers in one Google Drive folder (subfolders are fine, two levels down).
2. Drive → the folder → Share → General access: "Anyone with the link", Viewer → Copy link.
3. Wallpaper Sync script: paste the new `WallpaperSync.gs`, run `setupDrive` once and allow access (it also rebuilds the Drive lists every 2 hours), then Deploy → Manage deployments → Edit → New version → Deploy (the address stays the same).
4. Wallpapers app → ⚙︎ → "Your own pictures from Google Drive" → paste the link ("+ Add another folder" for up to 5) → Save.

The script only lists folders and files shared by link, so the rest of your Drive stays private. New pictures show up within 2 hours, or at once with "Look for new pictures now".

## Fast Mixed (version 15)
Each source's last pictures are kept on the phone, so Mixed opens at once and refreshes in the background. A source that has nothing saved gets at most 4 seconds; if it is slower, its pictures come in next time.


## Version 17 (15 Dec 2026)
Removed sources: Pexels, Alpha Coders, Pixabay, DeviantArt, and the Wallhaven ones (Art & 3D, Anime, Games, Movies). Their keys are no longer kept. The Wallpaper Sync script needs no change.

## Version 18 (15 Dec 2026)
Removed sources: Openverse, The Met, Paintings (Art Institute of Chicago) and Wikimedia. The Wallpaper Sync script needs no change.

## Version 19 (16 Dec 2026)
Settings show each Drive folder's picture count and how many are used, and a − / + control for pictures per folder (100 to 1,000, default 400). Needs the new WallpaperSync.gs (published as a new version).

## Version 20 (17 Dec 2026)
Each Drive folder shows when it was counted. Counts older than an hour are redone from Google Drive when settings open.

## Version 21 (17 Dec 2026)
Fix: the phone kept only 400 Drive pictures between visits; it now keeps the whole Drive list.

## Version 22 (17 Dec 2026)
Delete your own Drive pictures from the app (they go to Google Drive's trash for 30 days). Needs the new WallpaperSync.gs: run showDeleteKey once, paste the key in ⚙︎ → Google Drive → Delete key, and publish a new version.

## Version 24 (17 Dec 2026)
Fix: Delete could say a picture was not in your wallpaper folders when the script had lost its folder list. The app now sends its folders with the delete, and the script no longer forgets folders after a passing Google error.
