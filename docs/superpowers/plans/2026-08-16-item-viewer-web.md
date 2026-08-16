# Implementation Plan: LoL Items Mobile-Friendly Focus Reader (Vite)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a minimalist, modern, mobile-friendly Vite + Vanilla JS web application in the root directory to read League of Legends items one by one with instant filters, interactive recipe links, and search, then push the project to remote repository `https://github.com/adamsh231/lol-aram`.

**Architecture:** Vanilla JS single page application driven by Vite. Data is loaded directly from `crawl-items/items.json`. State manager coordinates current item index, filters (Mode, Category, Search), and renders the Focus Card View and Quick Drawer.

**Architecture Diagram:**

```mermaid
graph TD
    A[crawl-items/items.json] -->|Import JSON| B[src/main.js State Manager]
    B --> C[Filter & Search Engine]
    C --> D[Focus Card Component]
    C --> E[Sticky Bottom Navigation]
    C --> F[Quick Drawer Modal]
    D -->|Click Component| B
```

**Tech Stack:** HTML5, Vanilla JavaScript, Vanilla CSS, Vite, Git.

## Global Constraints
- Minimalist, modern, mobile-friendly dark theme.
- No heavy/distracting animations.
- Pure Vanilla JS inside Vite.
- Git remote: `https://github.com/adamsh231/lol-aram`.

---

### Task 1: Initialize Vite Project Configuration

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `index.html`

- [ ] **Step 1: Create `package.json`**
- [ ] **Step 2: Create `vite.config.js`**
- [ ] **Step 3: Create `index.html`**
- [ ] **Step 4: Install npm dependencies (`npm install`)**

---

### Task 2: Build UI Styling System (`src/style.css`)

**Files:**
- Create: `src/style.css`

- [ ] **Step 1: Implement CSS design system with CSS variables, mobile layout, focus card, tags, bottom nav, and drawer.**

---

### Task 3: Implement Core Application Logic (`src/main.js`)

**Files:**
- Create: `src/main.js`

- [ ] **Step 1: Implement state management, item filtering, recipe index mapping.**
- [ ] **Step 2: Implement Focus Card renderer, stats pills, effect cards, and recipe buttons.**
- [ ] **Step 3: Implement Touch swipe gestures, keyboard arrow navigation, and drawer bottom sheet.**

---

### Task 4: Verify Build & Test

- [ ] **Step 1: Run `npm run build` to verify production build succeeds.**
- [ ] **Step 2: Validate UI functionality and responsiveness.**

---

### Task 5: Git Commit & Remote Push

- [ ] **Step 1: Stage all files and commit.**
- [ ] **Step 2: Set remote origin to `https://github.com/adamsh231/lol-aram`.**
- [ ] **Step 3: Push to remote repository.**
