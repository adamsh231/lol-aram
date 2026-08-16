/**
 * LoL Items Focus Reader - Core Application Controller
 */

import rawItems from '../crawl-items/items.json';

// Application State
const state = {
  allItems: rawItems,
  filteredItems: [...rawItems],
  currentIndex: 0,
  activeMode: 'all',
  activeCategory: 'all',
  activeTier: 'all',
  searchQuery: '',
  itemMapByName: new Map(),
  buildsIntoMap: new Map(),
};

// Initialize index maps for instant lookups
function initLookupMaps() {
  state.itemMapByName.clear();
  state.buildsIntoMap.clear();

  state.allItems.forEach((item) => {
    state.itemMapByName.set(item.name.toLowerCase(), item);
  });

  state.allItems.forEach((item) => {
    if (Array.isArray(item.recipe)) {
      item.recipe.forEach((componentName) => {
        const compKey = componentName.toLowerCase();
        if (!state.buildsIntoMap.has(compKey)) {
          state.buildsIntoMap.set(compKey, []);
        }
        state.buildsIntoMap.get(compKey).push(item);
      });
    }
  });
}

// Filter engine
function applyFilters() {
  const query = state.searchQuery.toLowerCase().trim();

  state.filteredItems = state.allItems.filter((item) => {
    // 1. Mode Filter
    if (state.activeMode !== 'all') {
      if (!item.modes || !item.modes[state.activeMode]) {
        return false;
      }
    }

    // 2. Category Filter
    if (state.activeCategory !== 'all') {
      const categories = Array.isArray(item.categories)
        ? item.categories.map((c) => c.toLowerCase())
        : [];
      if (!categories.includes(state.activeCategory.toLowerCase())) {
        return false;
      }
    }

    // 3. Tier Filter (e.g. Legendary Only, Epic, Basic/Starter, Boots)
    if (state.activeTier !== 'all') {
      const types = Array.isArray(item.type) ? item.type.map((t) => t.toLowerCase()) : [];
      const typeStr = types.join(' ');
      const tier = item.tier;

      if (state.activeTier === 'legendary') {
        const isLegendary =
          tier === 3 ||
          typeStr.includes('legendary') ||
          typeStr.includes('prismatic') ||
          typeStr.includes('mythic');
        if (!isLegendary) {
          return false;
        }
      } else if (state.activeTier === 'epic') {
        const isEpic = tier === 2 || typeStr.includes('epic');
        if (!isEpic) {
          return false;
        }
      } else if (state.activeTier === 'basic') {
        const isBasic =
          tier === 1 ||
          typeStr.includes('basic') ||
          typeStr.includes('starter') ||
          typeStr.includes('distributed');
        if (!isBasic) {
          return false;
        }
      } else if (state.activeTier === 'boots') {
        const isBoots =
          typeStr.includes('boots') ||
          item.name.toLowerCase().includes('boots') ||
          item.name.toLowerCase().includes('greaves') ||
          item.name.toLowerCase().includes('treads') ||
          item.name.toLowerCase().includes('crushers') ||
          item.name.toLowerCase().includes('advance');
        if (!isBoots) {
          return false;
        }
      }
    }

    // 4. Search Query
    if (query) {
      const matchName = item.name.toLowerCase().includes(query);
      const matchStats = Object.keys(item.stats_formatted || {})
        .join(' ')
        .toLowerCase()
        .includes(query);
      const matchEffects = (item.effects || [])
        .map((e) => `${e.name || ''} ${e.description || ''}`)
        .join(' ')
        .toLowerCase()
        .includes(query);
      const matchTier = (item.type || []).join(' ').toLowerCase().includes(query);

      if (!matchName && !matchStats && !matchEffects && !matchTier) {
        return false;
      }
    }

    return true;
  });

  // Reset index to 0 or clamp
  state.currentIndex = Math.max(
    0,
    Math.min(state.currentIndex, state.filteredItems.length - 1)
  );

  render();
}

// DOM Elements
const readerContainer = document.getElementById('reader-container');
const currentPosEl = document.getElementById('current-pos');
const totalPosEl = document.getElementById('total-pos');
const headerTotalCountEl = document.getElementById('header-total-count');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const modeChips = document.querySelectorAll('#mode-filters .chip');
const tierChips = document.querySelectorAll('#tier-filters .chip');
const catChips = document.querySelectorAll('#category-filters .chip');
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const drawerToggleBtn = document.getElementById('drawer-toggle-btn');
const drawerCloseBtn = document.getElementById('drawer-close-btn');
const drawerItemList = document.getElementById('drawer-item-list');
const drawerCountBadge = document.getElementById('drawer-count-badge');

// Tier badge class helper
function getTierClass(tier, type) {
  const typeStr = Array.isArray(type) ? type.join(' ').toLowerCase() : '';
  if (typeStr.includes('legendary') || tier === 3) return 'tier-legendary';
  if (typeStr.includes('epic') || tier === 2) return 'tier-epic';
  if (typeStr.includes('starter')) return 'tier-starter';
  return 'tier-basic';
}

// Render Focus Card
function renderCurrentCard() {
  if (state.filteredItems.length === 0) {
    readerContainer.innerHTML = `
      <div class="card-empty">
        <h3 class="card-empty-title">Item Tidak Ditemukan</h3>
        <p class="card-empty-desc">Coba sesuaikan kata kunci pencarian atau filter tier/role/mode kamu.</p>
      </div>
    `;
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    currentPosEl.textContent = '0';
    totalPosEl.textContent = '0';
    return;
  }

  const item = state.filteredItems[state.currentIndex];
  prevBtn.disabled = state.currentIndex === 0;
  nextBtn.disabled = state.currentIndex === state.filteredItems.length - 1;

  // Header badges
  const tierName =
    Array.isArray(item.type) && item.type.length > 0
      ? item.type[0]
      : item.tier
      ? `Tier ${item.tier}`
      : 'Item';
  const tierClass = getTierClass(item.tier, item.type);

  // Modes tags
  const modesHtml = `
    <div class="modes-badges">
      <span class="mode-tag ${item.modes?.aram ? 'active' : ''}">ARAM</span>
      <span class="mode-tag ${item.modes?.classic_sr ? 'active' : ''}">SR</span>
      <span class="mode-tag ${item.modes?.arena ? 'active' : ''}">Arena</span>
    </div>
  `;

  // Cost
  const costHtml = item.buy
    ? `<div class="item-cost"><span class="gold-icon">🪙</span> ${item.buy} <span style="font-size:11px;color:var(--text-muted);font-weight:400;">(${
        item.sell ? `Jual: ${item.sell}` : 'Gold'
      })</span></div>`
    : `<div class="item-cost" style="color:var(--text-muted);font-size:12px;">Tanpa Biaya</div>`;

  // Stats pills
  const statsEntries = Object.entries(item.stats_formatted || {});
  let statsHtml = '';
  if (statsEntries.length > 0) {
    statsHtml = `
      <div class="stats-section">
        <div class="section-title">Status Item</div>
        <div class="stats-grid">
          ${statsEntries
            .map(([label, val]) => {
              const rawKey =
                Object.keys(item.stats || {}).find(
                  (k) => (item.stats_formatted || {})[label] === item.stats[k]
                ) || '';
              return `
                <div class="stat-pill" data-stat="${rawKey}">
                  <span class="stat-val">+${val}</span>
                  <span class="stat-label">${label}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  // Effects (Passives / Actives)
  const effects = item.effects || [];
  let effectsHtml = '';
  if (effects.length > 0) {
    effectsHtml = `
      <div class="effects-section">
        <div class="section-title">Kemampuan & Efek</div>
        <div class="effects-container">
          ${effects
            .map((eff) => {
              const tagClass = eff.type === 'active' ? 'active' : 'passive';
              const uniqueBadge = eff.unique
                ? `<span class="effect-tag unique">Unik</span>`
                : '';
              const cdBadge = eff.cooldown
                ? `<span class="effect-cooldown">⏱ ${eff.cooldown}s CD</span>`
                : '';

              return `
                <div class="effect-card">
                  <div class="effect-header">
                    <div class="effect-title-wrap">
                      <span class="effect-tag ${tagClass}">${eff.type}</span>
                      ${uniqueBadge}
                      <span class="effect-name">${
                        eff.name || (eff.type === 'active' ? 'Aktif' : 'Pasif')
                      }</span>
                    </div>
                    ${cdBadge}
                  </div>
                  <div class="effect-desc">${eff.description}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  // Recipe Components (Items needed to craft this)
  let recipeHtml = '';
  if (Array.isArray(item.recipe) && item.recipe.length > 0) {
    const compButtons = item.recipe
      .map((compName) => {
        const compItem = state.itemMapByName.get(compName.toLowerCase());
        const compCost = compItem?.buy ? `🪙 ${compItem.buy}` : '';
        const compIcon =
          compItem?.icon ||
          `https://wiki.leagueoflegends.com/en-us/Special:FilePath/${encodeURIComponent(
            compName.replace(/ /g, '_')
          )}_item.png`;
        return `
          <button class="recipe-btn" data-jump-item="${encodeURIComponent(compName)}">
            <img class="recipe-btn-img" src="${compIcon}" alt="${compName}" onerror="this.style.display='none'" />
            <span>${compName}</span>
            ${compCost ? `<span class="recipe-btn-cost">${compCost}</span>` : ''}
          </button>
        `;
      })
      .join('');

    recipeHtml += `
      <div class="recipe-group">
        <div class="section-title">Resep Pembuatan (Komponen)</div>
        <div class="recipe-items-row">${compButtons}</div>
      </div>
    `;
  }

  // "Builds Into" (Items this component crafts into)
  const compKey = item.name.toLowerCase();
  const buildsIntoList = state.buildsIntoMap.get(compKey) || [];
  let buildsIntoHtml = '';
  if (buildsIntoList.length > 0) {
    const buildsButtons = buildsIntoList
      .slice(0, 10)
      .map((upgItem) => {
        const upgCost = upgItem.buy ? `🪙 ${upgItem.buy}` : '';
        return `
          <button class="recipe-btn" data-jump-item="${encodeURIComponent(upgItem.name)}">
            <img class="recipe-btn-img" src="${upgItem.icon}" alt="${upgItem.name}" onerror="this.style.display='none'" />
            <span>${upgItem.name}</span>
            ${upgCost ? `<span class="recipe-btn-cost">${upgCost}</span>` : ''}
          </button>
        `;
      })
      .join('');

    buildsIntoHtml = `
      <div class="recipe-group">
        <div class="section-title">Dapat Dibuat Menjadi (Builds Into)</div>
        <div class="recipe-items-row">${buildsButtons}</div>
      </div>
    `;
  }

  let fullRecipeSection = '';
  if (recipeHtml || buildsIntoHtml) {
    fullRecipeSection = `
      <div class="recipe-section">
        ${recipeHtml}
        ${buildsIntoHtml}
      </div>
    `;
  }

  // Limit / Caption
  const limitHtml = item.limit
    ? `<div class="item-limit">${item.limit}</div>`
    : '';
  const captionHtml = item.caption
    ? `<div class="item-caption">${item.caption}</div>`
    : '';

  readerContainer.innerHTML = `
    <article class="focus-card">
      <!-- Item Header -->
      <div class="item-header">
        <div class="item-icon-wrapper">
          <img
            class="item-icon-img"
            src="${item.icon}"
            alt="${item.name}"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
          />
          <div class="item-icon-fallback" style="display: none;">
            ${item.name.charAt(0)}
          </div>
        </div>

        <div class="item-main-info">
          <div class="item-title-row">
            <h2 class="item-name">${item.name}</h2>
            <span class="tier-badge ${tierClass}">${tierName}</span>
          </div>

          <div class="item-meta-row">
            ${costHtml}
            ${modesHtml}
          </div>
        </div>
      </div>

      ${limitHtml}
      ${captionHtml}
      ${statsHtml}
      ${effectsHtml}
      ${fullRecipeSection}
    </article>
  `;

  // Attach jump button listeners in recipe sections
  readerContainer.querySelectorAll('[data-jump-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetName = decodeURIComponent(btn.getAttribute('data-jump-item'));
      jumpToItemByName(targetName);
    });
  });

  // Scroll to top of card
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Render position counter
function renderCounter() {
  const total = state.filteredItems.length;
  const current = total > 0 ? state.currentIndex + 1 : 0;
  currentPosEl.textContent = current;
  totalPosEl.textContent = total;
  headerTotalCountEl.textContent = total;
}

// Render quick drawer list
function renderDrawer() {
  drawerCountBadge.textContent = `${state.filteredItems.length} item`;
  drawerItemList.innerHTML = state.filteredItems
    .map((item, idx) => {
      const isActive = idx === state.currentIndex ? 'active' : '';
      const costStr = item.buy ? `🪙 ${item.buy}` : 'Free';
      const tierLabel =
        Array.isArray(item.type) && item.type.length > 0 ? item.type[0] : '';

      return `
        <div class="drawer-item-row ${isActive}" data-drawer-idx="${idx}">
          <img class="drawer-item-img" src="${item.icon}" alt="${item.name}" onerror="this.src=''" />
          <div class="drawer-item-info">
            <div class="drawer-item-name">${item.name}</div>
            <div class="drawer-item-sub">
              <span>${tierLabel}</span>
              <span class="drawer-item-cost">${costStr}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  drawerItemList.querySelectorAll('[data-drawer-idx]').forEach((row) => {
    row.addEventListener('click', () => {
      const idx = parseInt(row.getAttribute('data-drawer-idx'), 10);
      state.currentIndex = idx;
      render();
      closeDrawer();
    });
  });
}

// Main Render
function render() {
  renderCurrentCard();
  renderCounter();
}

// Navigation Actions
function goToPrev() {
  if (state.currentIndex > 0) {
    state.currentIndex--;
    render();
  }
}

function goToNext() {
  if (state.currentIndex < state.filteredItems.length - 1) {
    state.currentIndex++;
    render();
  }
}

function jumpToItemByName(name) {
  const idx = state.filteredItems.findIndex(
    (it) => it.name.toLowerCase() === name.toLowerCase()
  );

  if (idx !== -1) {
    state.currentIndex = idx;
    render();
  } else {
    // Reset filters to find it in all items
    state.activeMode = 'all';
    state.activeCategory = 'all';
    state.activeTier = 'all';
    state.searchQuery = '';
    searchInput.value = '';
    searchClearBtn.style.display = 'none';

    modeChips.forEach((c) => c.classList.toggle('active', c.dataset.mode === 'all'));
    tierChips.forEach((c) => c.classList.toggle('active', c.dataset.tier === 'all'));
    catChips.forEach((c) => c.classList.toggle('active', c.dataset.cat === 'all'));

    applyFilters();

    const newIdx = state.filteredItems.findIndex(
      (it) => it.name.toLowerCase() === name.toLowerCase()
    );
    if (newIdx !== -1) {
      state.currentIndex = newIdx;
      render();
    }
  }
}

// Drawer Controls
function openDrawer() {
  renderDrawer();
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');

  setTimeout(() => {
    const activeEl = drawerItemList.querySelector('.drawer-item-row.active');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'center' });
    }
  }, 50);
}

function closeDrawer() {
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
}

// Setup Event Listeners
function setupEvents() {
  // Prev / Next buttons
  prevBtn.addEventListener('click', goToPrev);
  nextBtn.addEventListener('click', goToNext);

  // Search input
  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    searchClearBtn.style.display = state.searchQuery ? 'block' : 'none';
    applyFilters();
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.searchQuery = '';
    searchClearBtn.style.display = 'none';
    searchInput.focus();
    applyFilters();
  });

  // Mode filter chips
  modeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      modeChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeMode = chip.dataset.mode;
      applyFilters();
    });
  });

  // Tier filter chips
  tierChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      tierChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeTier = chip.dataset.tier;
      applyFilters();
    });
  });

  // Category filter chips
  catChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      catChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeCategory = chip.dataset.cat;
      applyFilters();
    });
  });

  // Drawer toggle
  drawerToggleBtn.addEventListener('click', openDrawer);
  drawerCloseBtn.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === searchInput) return;

    if (e.key === 'ArrowLeft') {
      goToPrev();
    } else if (e.key === 'ArrowRight') {
      goToNext();
    } else if (e.key === 'Escape') {
      closeDrawer();
    }
  });

  // Mobile Touch Gestures (Swipe Left / Right)
  let touchStartX = 0;
  let touchStartY = 0;

  readerContainer.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    },
    { passive: true }
  );

  readerContainer.addEventListener(
    'touchend',
    (e) => {
      const touchEndX = e.changedTouches[0].screenX;
      const touchEndY = e.changedTouches[0].screenY;
      const deltaX = touchEndX - touchStartX;
      const deltaY = touchEndY - touchStartY;

      if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0) {
          goToNext();
        } else {
          goToPrev();
        }
      }
    },
    { passive: true }
  );
}

// App Initialization
function init() {
  initLookupMaps();
  setupEvents();
  render();
}

init();
