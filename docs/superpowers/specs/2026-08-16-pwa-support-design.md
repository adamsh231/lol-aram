# Technical Specification: PWA Support & Mobile Installability

## 1. Overview
Transform the League of Legends Item Focus Reader web application into a fully compliant, installable Progressive Web App (PWA) on both Android and iOS devices, capable of running offline with zero network latency.

## 2. Brand & Icon Assets
Use the user-provided official League of Legends gold "L" emblem (`.user_uploaded/media_1786881055075.png`) to generate:
- `public/favicon.png` and `public/favicon.ico`
- `public/icons/icon-192.png` (192x192 PNG, standard & maskable)
- `public/icons/icon-512.png` (512x512 PNG, standard & maskable)
- `public/icons/icon-180.png` (180x180 PNG, Apple Touch Icon)
- `public/icons/logo.png` (Header brand logo)

## 3. Web App Manifest (`public/manifest.webmanifest`)
- **Name**: `LoL Item Reader - League of Legends Items`
- **Short Name**: `LoL Items`
- **Start URL**: `/`
- **Scope**: `/`
- **Display**: `standalone` (fullscreen native app experience without browser navigation bar)
- **Orientation**: `portrait`
- **Theme Color**: `#090d16`
- **Background Color**: `#090d16`
- **Icons**:
  - `src: "/icons/icon-192.png"`, sizes: `192x192`, type: `image/png`, purpose: `any maskable`
  - `src: "/icons/icon-512.png"`, sizes: `512x512`, type: `image/png`, purpose: `any maskable`

## 4. Service Worker (`public/sw.js`) & Caching Architecture
- **Cache Name**: `lol-items-cache-v1`
- **Pre-cached App Shell Assets**:
  - `/`
  - `/index.html`
  - `/src/style.css`
  - `/src/main.js`
  - `/manifest.webmanifest`
  - `/icons/icon-192.png`
  - `/icons/icon-512.png`
  - `/icons/icon-180.png`
  - `/icons/logo.png`
- **Runtime Image Caching**:
  - Requests matching `/images/*` are served **Cache-First** with dynamic caching on first fetch.
  - Ensures complete offline availability of all 333 item icons.
- **Service Worker Lifecycle**:
  - `install`: Pre-caches core assets, `skipWaiting()`.
  - `activate`: Cleans up old cache versions, `clients.claim()`.
  - `fetch`: Stale-While-Revalidate for app code, Cache-First for static images.

## 5. In-App Install Prompt & User Experience
- **Android / Chrome / Edge**:
  - Listen for `beforeinstallprompt` event.
  - Display an elegant, non-intrusive **"📲 Install App"** button in header or banner when install criteria are met.
  - Trigger native installation prompt when clicked.
- **iOS Safari**:
  - Meta tags: `apple-mobile-web-app-capable="yes"`, `apple-mobile-web-app-status-bar-style="black-translucent"`.
  - In-app iOS tip modal/toast if accessed via iOS Safari.

## 6. Verification Plan
- **Build Validation**: `npm run build` succeeds without errors.
- **Manifest Validation**: Correct JSON syntax, icons accessible.
- **Service Worker Registration**: Service worker registers and activates in `src/main.js`.
- **Offline Simulation**: App loads and displays items while offline in browser DevTools.
