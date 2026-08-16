# Design Spec: LoL Items Mobile-Friendly Focus Reader (Vite + Vanilla JS)

## Overview
A lightweight, modern, minimalist, and mobile-friendly web application built with Vite and Vanilla JS. It enables players to learn and understand League of Legends items one by one in a distraction-free "Focus Card Reader" view, complete with instant filtering, search, recipe navigation, and mobile touch gestures.

## Design Philosophy
- **Modern Minimalist**: Dark slate palette (`#090d16`, `#131b2e`, `#1e293b`), crisp borders (`#2d3b55`), subtle gold (`#f59e0b`) and mana cyan (`#38bdf8`) accents.
- **Zero Distracting Animations**: Instant, snappy, high-performance interactions.
- **Mobile First**: Optimal thumb-reach zones, sticky bottom navigation with Prev/Next buttons, item counter, and swipe gestures.
- **Deep Understanding**: Detailed breakdown of item stats, active/passive effects, cooldowns, recipes, and "builds into" relationships.

## Key Features
1. **Focus Card Reader**:
   - Displays a single item with full details in the viewport.
   - Header with icon, name, tier, gold cost, and game mode badges.
   - Stats pill grid (e.g. `+45 Attack Damage`, `+350 Health`, `+15 Ability Haste`).
   - Active & Passive effect cards with cooldown, range, and unique tags.
   - Interactive Recipe: Click any component to inspect it.
   - "Builds Into" list: Reverse recipe lookup to discover what higher-tier items can be crafted.
2. **Filtering & Search**:
   - Mode Filter Chips: All, ARAM, Summoner's Rift (5v5), Arena.
   - Role / Class Filter Chips: All, Fighter, Marksman, Assassin, Mage, Tank, Support.
   - Instant Search Bar: Filter by item name, stats, or keywords.
3. **Navigation**:
   - Sticky mobile footer with Prev / Next buttons and counter (e.g. `12 / 84`).
   - Touch swipe left / right support.
   - Keyboard left / right arrow navigation on desktop.
   - Quick List Drawer: Bottom sheet / modal allowing fast scrolling and selection across all filtered items.

## Architecture

```
d:/Project/lol-aram/
├── index.html            # Main HTML entry point
├── package.json          # Vite setup & scripts
├── vite.config.js        # Vite config
├── src/
│   ├── style.css         # Minimalist responsive design system
│   └── main.js           # App controller, data transformer, & UI renderers
└── crawl-items/
    └── items.json        # Data source containing 333 items
```

## Verification Plan
1. Validate Vite project setup and building: `npm run build`.
2. Test local dev server: `npm run dev`.
3. Verify interactive features:
   - Item navigation (Prev, Next, Swipe, Keyboard).
   - Filtering by Mode, Class, and Search query.
   - Recipe and "Builds Into" clickable jumps.
   - Drawer toggle and item selection.
