# SmashKart Arena — Project Setup & Run Guide

## 1. Prerequisites

- **No build step, bundler, or Node.js package install is required** to play.
- **Static HTTP Server:** Python 3 (`python3 -m http.server`), Node `serve`, or VS Code Live Server (required because browsers restrict ES Modules over `file://`).
- **Browser:** Modern WebGL2-capable browser (Chrome, Safari, Firefox, Edge, or Android Chrome).
- **Network Note:** Three.js `0.170.0` is loaded via `importmap` from `https://unpkg.com/three@0.170.0/build/three.module.js`, so internet access is required when loading the page unless cached by the browser.
- **Optional Dev Tooling:** Node.js (tested on `v26.14.0`) for fast syntax checks via `node --check`.

---

## 2. Running Locally

Start a static HTTP server pointing at `smash-karts-arena/`:

```bash
python3 -m http.server 8127 --directory "/Users/ramasatyanarayanareddytetali/Game Development/smash-karts-arena"
```

Open **`http://localhost:8127`** in your browser.

---

## 3. Syntax Verification

Run ES module syntax verification across all source modules:

```bash
node --check smash-karts-arena/src/*.js smash-karts-arena/src/*/*.js
```

---

## 4. Testing on Android Mobile (LAN)

1. Ensure your Mac and Android phone are on the same Wi-Fi network.
2. Bind the HTTP server to all interfaces (`0.0.0.0`):
   ```bash
   python3 -m http.server 8127 --bind 0.0.0.0 --directory "smash-karts-arena"
   ```
3. Open `http://<YOUR_MAC_LAN_IP>:8127` in Chrome on Android. *(Note: Dedicated multi-touch mobile controls and landscape scaling are scheduled for Phase 11.)*
