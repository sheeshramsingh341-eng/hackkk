# ⚡ ZEROX MOD - Web Overlay Prediction Floating Widget (v2.0)

Futuristic Cyberpunk / Sci-Fi Neon floating draggable prediction widget designed with **Shadow DOM** CSS isolation for online gaming & lottery platforms (e.g. Wingo, Trx Win, etc.).

---

## 🚀 Features

* **Cyberpunk / Neon Dark Aesthetic:** Obsidian glassmorphism container, glowing red/cyan neon border accents, animated status LEDs, and metallic pill buttons.
* **Shadow DOM Encapsulation:** Injected via `attachShadow({ mode: 'open' })` ensuring complete CSS isolation so target websites cannot break the widget's layout.
* **Draggable & Minimizable:**
  * **Smooth Dragging:** Move anywhere on screen with mouse or touch support (clamped to screen boundaries).
  * **Floating Bubble Mode:** Collapse into an ultra-sleek glowing cyber orb with one click; click again to expand.
* **3-State Workflow:**
  * **State 1 (Dashboard):** Toggles for `HACK ACTIVATED` and `EARNING MODE`, Server status indicator, and `[ START PREDICTION ]` button.
  * **State 2 (AI Radar Scan):** 2-second rotating holographic radar sweep with Web Audio synth sound effects and status text (`AI ANALYSING...`).
  * **State 3 (Prediction Result):** Target Period display, 3 3D glowing outcome balls (Number `0-9`, Size `BIG/SMALL`, Color `GREEN/RED/VIOLET`), and AI Confidence meter (`96.4%`).
* **Period Tracking & Anti-Flicker:**
  * Auto-extracts active round period from the website DOM using MutationObservers / regex patterns.
  * Deterministic pseudo-random seed generator ensures consistent results for the same round without erratic flickering.

---

## 📦 Deliverables & How to Use

### Option 1: Standalone Simulator & Testbench (Instant Browser Test)
Open [index.html](file:///d:/sonty%20hack/index.html) in your browser:
* Or run a local server:
  ```bash
  python -m http.server 8085
  ```
  Then visit: `http://localhost:8085/index.html`
* Features live 30s/10s timer, live changing periods, game history table, mobile/desktop view switcher, and the live overlay widget!

---

### Option 2: Tampermonkey / Kiwi Browser UserScript
File: [zerox_mod.user.js](file:///d:/sonty%20hack/zerox_mod.user.js)

1. Open **Tampermonkey** or **Violentmonkey** extension dashboard.
2. Click **Create a new script (+)**.
3. Copy all code from `zerox_mod.user.js` and paste it.
4. Save (`Ctrl + S`).
5. Open any target gaming site (e.g. `https://www.fmemst6ht6x1ewo.com/` or any `#wingo` URL) — the **ZEROX MOD** floating widget will automatically appear!

---

### Option 3: Chrome Extension (Manifest V3)
Folder: [chrome-extension/](file:///d:/sonty%20hack/chrome-extension/)

1. Open Google Chrome and go to `chrome://extensions/`.
2. Enable **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select the `chrome-extension` folder inside this directory (`d:\sonty hack\chrome-extension`).
5. The extension is now active on all gaming and lottery URLs! Use the extension popup icon in the toolbar to toggle visibility or trigger predictions directly.

---

## 🛠️ File Structure

```
d:\sonty hack\
├── zerox_mod.user.js       # Tampermonkey / Violentmonkey standalone script
├── index.html              # Standalone interactive testbench & gaming simulator
├── README.md               # Documentation & setup guide
└── chrome-extension/       # Chrome Extension (Manifest V3)
    ├── manifest.json
    ├── content.js
    ├── popup.html
    ├── popup.js
    └── icons/
        ├── icon16.png
        ├── icon48.png
        └── icon128.png
```
