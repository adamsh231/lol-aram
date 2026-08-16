# PWA Support & Mobile Installability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the LoL Item Reader into an installable, offline-capable Progressive Web App (PWA) on mobile (Android/iOS) using the user's provided official League of Legends gold "L" emblem icon.

**Architecture:** Generates multi-resolution icon assets (192, 512, 180, favicons) from the uploaded image. Configures `manifest.webmanifest` and mobile meta tags. Implements a vanilla Service Worker (`sw.js`) with Cache-First image caching and Stale-While-Revalidate app shell caching. Adds an in-app installation trigger in the header.

**Architecture Diagram:**

```mermaid
graph TD
    UserApp["📱 Mobile / Desktop Browser"] --> SW["⚙️ Service Worker (sw.js)"]
    SW --> CacheStorage["📦 Cache Storage (App Shell & /images/*)"]
    SW --> Network["🌐 Network (Updates)"]
    UserApp --> Manifest["📄 manifest.webmanifest"]
    Manifest --> Icon192["🖼️ /icons/icon-192.png"]
    Manifest --> Icon512["🖼️ /icons/icon-512.png"]
    UserApp --> HeaderInstallBtn["📲 In-App Install Prompt"]
```

**Tech Stack:** Vanilla JS, Service Worker API, Web App Manifest, HTML5/CSS3, Python Pillow (for asset generation).

## Global Constraints
- Do NOT run `git push` (User pushes manually). Local commits only.
- Zero npm package bloat: use native Web APIs and native Service Worker.
- Offline ready: cached app must function without internet connection.

---

### Task 1: Generate High-Resolution PWA Icons & Brand Assets

**Files:**
- Create: `scripts/generate_pwa_icons.py`
- Produces: `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-180.png`, `public/icons/logo.png`, `public/favicon.ico`, `public/favicon.png`

- [ ] **Step 1: Write python icon generator script** using PIL to resize `.user_uploaded/media_1786881055075.png` to 512x512, 192x192, 180x180, 64x64, and 32x32.
- [ ] **Step 2: Run script to generate all icon assets in `public/icons/` and `public/`**.
- [ ] **Step 3: Commit generated icon assets.**

---

### Task 2: Create Web App Manifest (`public/manifest.webmanifest`)

**Files:**
- Create: `public/manifest.webmanifest`

- [ ] **Step 1: Create `manifest.webmanifest`** with `standalone` display, `#090d16` theme/background color, and 192/512 icon definitions.
- [ ] **Step 2: Commit manifest.**

---

### Task 3: Implement Offline Service Worker (`public/sw.js`)

**Files:**
- Create: `public/sw.js`

- [ ] **Step 1: Write `public/sw.js`** with install pre-caching, activate cache cleanup, and intelligent fetch routing (Cache-First for `/images/`, Stale-While-Revalidate for app shell).
- [ ] **Step 2: Commit service worker.**

---

### Task 4: Integrate Manifest, Meta Tags, Header Logo, and Install Prompt in HTML & CSS

**Files:**
- Modify: `index.html`
- Modify: `src/style.css`

- [ ] **Step 1: Add PWA meta tags, apple-mobile-web-app tags, favicon, and manifest link to `index.html`**.
- [ ] **Step 2: Add brand logo image (`/icons/logo.png`) and "📲 Install App" button in header**.
- [ ] **Step 3: Add CSS styling for header logo and install button**.
- [ ] **Step 4: Commit changes.**

---

### Task 5: Register Service Worker and Handle `beforeinstallprompt` in `src/main.js`

**Files:**
- Modify: `src/main.js`

- [ ] **Step 1: Register Service Worker (`navigator.serviceWorker.register('/sw.js')`)**.
- [ ] **Step 2: Add `beforeinstallprompt` listener and install button click handler**.
- [ ] **Step 3: Commit changes.**

---

### Task 6: Verification & Testing

- [ ] **Step 1: Run `npm run build`** to verify production bundle builds cleanly.
- [ ] **Step 2: Verify offline functionality and manifest**.
