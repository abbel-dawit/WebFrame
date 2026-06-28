# WebFrame

Turn any photo on your device into a living frame. WebFrame builds an instant
album and an auto-playing slideshow from the pictures you choose — a digital
picture frame that runs on any screen you already own.

No accounts. No installs. No uploads. Everything happens locally in your browser.

---

## Features

- **Pick from any device** — choose one item or hundreds from your camera roll,
  downloads, or folders. Drag and drop works too.
- **Photos and videos** — JPG, PNG, GIF, WebP, AVIF, and HEIC images plus MP4,
  WebM, and MOV videos all play in the frame. Videos auto-play muted and advance
  when they finish.
- **Two ways to add** — "Choose photos & videos" opens your media picker, while
  "Browse files" opens the full file browser so you can pull in original,
  full-resolution files from anywhere on your device.
- **Auto-play slideshow** — press play and let it run, with gentle crossfades and
  an optional slow Ken Burns zoom on photos.
- **Album you control** — drag thumbnails to reorder, remove anything you don't
  want, and tap any item to start the show from there.
- **Playback options** — adjustable pace (2s–12s), shuffle, fit-vs-fill framing,
  zoom toggle, and full-screen mode.
- **Light and dark themes** — switch with the toggle in the top bar; your choice
  is remembered for next time. The slideshow has its own toggle too, so you can
  flip the viewer between light and dark while it's playing.
- **Works everywhere** — responsive across phone, tablet, and desktop, with
  keyboard, swipe, and tap controls.
- **Private by design** — everything is read locally and never uploaded.

> **Format note:** HEIC photos only display in Safari; other browsers can't
> decode them, so JPG/PNG are the safest choice for sharing. Video playback uses
> your browser's built-in codecs — MP4 (H.264) and WebM work in all current
> browsers.

---

## Getting started

WebFrame is plain HTML, CSS, and JavaScript — no build step and no dependencies.

### Run it locally

Because browsers restrict some behavior on `file://` pages, the most reliable
way is to serve the folder over a tiny local server:

```bash
# from the project folder
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

Opening `index.html` directly by double-clicking also works in most browsers.

### Deploy it

Upload the folder to any static host (GitHub Pages, Netlify, Vercel, Cloudflare
Pages, S3, or any web server). There is no backend to configure.

---

## How to use

1. Open the app and click **Choose photos & videos**, or **Browse files** to
   pick original files from anywhere on your device. You can also drag items
   onto the page.
2. Reorder by dragging thumbnails; remove any with the **×** on hover.
3. Click **Play slideshow**, or tap a single photo to start from it.
4. Adjust pace, shuffle, framing, and zoom from the controls, and go full screen.

---

## Keyboard shortcuts (during a slideshow)

| Key            | Action              |
| -------------- | ------------------- |
| `Space`        | Play / pause        |
| `→` / `←`      | Next / previous     |
| `F`            | Toggle full screen  |
| `Esc`          | Exit the slideshow  |

On touch devices, swipe left or right to move between photos, and tap the left
or right edge of the frame to navigate.

---

## Project structure

```
webframe/
├── index.html      # Landing page + app + slideshow (single-page)
├── styles.css      # Dark theme, orange + white, responsive layout
├── app.js          # File handling, album, and slideshow logic
├── favicon.ico     # Multi-size icon
├── icon-256.png    # Apple touch / large icon
└── README.md
```

---

## Privacy

WebFrame runs entirely in your browser. Selected images are loaded with
in-memory object URLs and displayed back to you. They are never uploaded,
stored on a server, or transmitted anywhere. Closing the tab clears everything.

---

## Browser support

Works in current versions of Chrome, Edge, Firefox, and Safari on desktop and
mobile. Full-screen mode depends on the browser's Fullscreen API; if it isn't
available, the slideshow still plays in the normal window.

---

## Customizing

Colors and type live as CSS variables at the top of `styles.css`. The dark theme
is defined in `:root` and the light theme under `[data-theme="light"]` — adjust
`--orange`, `--bg`, fonts, and spacing in either block to reskin the app. Default
slide pace is set in `app.js` (`intervalMs`) and via the speed selector.

The hero frame on the landing page uses a few **placeholder photos from
Unsplash**, defined in `styles.css` under `.preview .s1`–`.s4`. Each one has a
gradient fallback baked in, so the frame still looks right if an image is
unavailable. Swap the URLs for your own images any time.
