/**
 * LoL Items Focus Reader - Core Application Controller
 * Supports: Mobile Reader (Default), List View, Grid View, and Local Images
 */

import rawItems from '../crawl-items/items.json';

/**
 * Resolves local image asset URL for an item from /images/ (public directory)
 */
function getItemIconUrl(item) {
  if (!item) return '';

  // 1. Try filename from Wiki Special:FilePath URL
  if (item.icon && item.icon.includes('Special:FilePath/')) {
    const rawName = item.icon.split('Special:FilePath/').pop();
    try {
      const decoded = decodeURIComponent(rawName);
      const sanitized = decoded.replace(/[<>:"/\\|?*]/g, '_').trim();
      if (sanitized) {
        return `/images/${encodeURIComponent(sanitized)}`;
      }
    } catch (_) {}
  }

  // 2. Fallback to sanitized item name
  const safeName =
    (item.name || '').replace(/[<>:"/\\|?*]/g, '_').trim() + '.png';
  return `/images/${encodeURIComponent(safeName)}`;
}

// Application State
const state = {
  allItems: rawItems,
  filteredItems: [...rawItems],
  currentIndex: 0,
  viewMode: 'reader', // 'reader' | 'list' | 'grid'
  activeMode: 'all',
  activeCategory: 'all',
  activeTier: 'all',
  selectedStats: new Set(),
  searchQuery: '',
  itemMapByName: new Map(),
  buildsIntoMap: new Map(),
};

// Stat filter match mapping
const STAT_FILTER_CHECKERS = {
  hp: (item) => item.stats?.hp !== undefined && item.stats.hp > 0,
  ad: (item) => item.stats?.ad !== undefined && item.stats.ad > 0,
  ap: (item) => item.stats?.ap !== undefined && item.stats.ap > 0,
  ah: (item) => item.stats?.ah !== undefined && item.stats.ah > 0,
  as: (item) => item.stats?.as !== undefined && item.stats.as > 0,
  armor: (item) => item.stats?.armor !== undefined && item.stats.armor > 0,
  mr: (item) => item.stats?.mr !== undefined && item.stats.mr > 0,
  crit: (item) =>
    (item.stats?.crit !== undefined && item.stats.crit > 0) ||
    (item.stats?.critdamage !== undefined && item.stats.critdamage > 0),
  ms: (item) =>
    (item.stats?.ms !== undefined && item.stats.ms > 0) ||
    (item.stats?.msflat !== undefined && item.stats.msflat > 0),
  mana: (item) =>
    (item.stats?.mana !== undefined && item.stats.mana > 0) ||
    (item.stats?.mp5 !== undefined && item.stats.mp5 > 0),
  lifesteal: (item) =>
    (item.stats?.lifesteal !== undefined && item.stats.lifesteal > 0) ||
    (item.stats?.omnivamp !== undefined && item.stats.omnivamp > 0),
  lethality: (item) =>
    (item.stats?.lethality !== undefined && item.stats.lethality > 0) ||
    (item.stats?.armpen !== undefined && item.stats.armpen > 0) ||
    (item.stats?.armorpen !== undefined && item.stats.armorpen > 0),
  mpen: (item) =>
    (item.stats?.mpen !== undefined && item.stats.mpen > 0) ||
    (item.stats?.mpenflat !== undefined && item.stats.mpenflat > 0),
  hsp: (item) => item.stats?.hsp !== undefined && item.stats.hsp > 0,
};

const STAT_LABELS = {
  hp: 'Health',
  ad: 'Attack Damage',
  ap: 'Ability Power',
  ah: 'Ability Haste',
  as: 'Attack Speed',
  armor: 'Armor',
  mr: 'Magic Res',
  crit: 'Critical',
  ms: 'Move Speed',
  mana: 'Mana',
  lifesteal: 'Life Steal',
  lethality: 'Lethality',
  mpen: 'Magic Pen',
  hsp: 'Heal & Shield',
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

// Compute filtered items for any state configuration
function getFilteredItemsList(
  mode = state.activeMode,
  tier = state.activeTier,
  category = state.activeCategory,
  stats = state.selectedStats,
  query = state.searchQuery
) {
  const cleanQuery = query.toLowerCase().trim();

  return state.allItems.filter((item) => {
    // 1. Mode Filter
    if (mode !== 'all') {
      if (!item.modes || !item.modes[mode]) {
        return false;
      }
    }

    // 2. Category Filter
    if (category !== 'all') {
      const categories = Array.isArray(item.categories)
        ? item.categories.map((c) => c.toLowerCase())
        : [];
      if (!categories.includes(category.toLowerCase())) {
        return false;
      }
    }

    // 3. Tier Filter
    if (tier !== 'all') {
      const types = Array.isArray(item.type) ? item.type.map((t) => t.toLowerCase()) : [];
      const typeStr = types.join(' ');
      const itemName = (item.name || '').toLowerCase();

      const isBoots =
        typeStr.includes('boots') ||
        itemName.includes('boots') ||
        itemName.includes('greaves') ||
        itemName.includes('treads') ||
        itemName.includes('crushers') ||
        itemName.includes('advance') ||
        itemName.includes('shoes') ||
        itemName.includes('swiftmarch') ||
        itemName.includes('lucidity') ||
        itemName.includes("jarvan i's");

      if (tier === 'boots') {
        if (!isBoots) return false;
      } else if (tier === 'legendary') {
        if (isBoots) return false;
        const isLegendary =
          typeStr.includes('legendary') ||
          typeStr.includes('prismatic') ||
          typeStr.includes('mythic') ||
          types.some((t) => t.includes('⭐'));
        if (!isLegendary) return false;
      } else if (tier === 'epic') {
        if (isBoots) return false;
        const isEpic = typeStr.includes('epic');
        if (!isEpic) return false;
      } else if (tier === 'basic') {
        if (isBoots) return false;
        const isBasic =
          typeStr.includes('basic') ||
          typeStr.includes('starter') ||
          typeStr.includes('distributed');
        if (!isBasic) return false;
      }
    }

    // 4. Multi-Select Stats Filter (ALL selected stats must match)
    if (stats.size > 0) {
      for (const statKey of stats) {
        const checker = STAT_FILTER_CHECKERS[statKey];
        if (checker && !checker(item)) {
          return false;
        }
      }
    }

    // 5. Search Query
    if (cleanQuery) {
      const matchName = item.name.toLowerCase().includes(cleanQuery);
      const matchStats = Object.keys(item.stats_formatted || {})
        .join(' ')
        .toLowerCase()
        .includes(cleanQuery);
      const matchEffects = (item.effects || [])
        .map((e) => `${e.name || ''} ${e.description || ''}`)
        .join(' ')
        .toLowerCase()
        .includes(cleanQuery);
      const matchTier = (item.type || []).join(' ').toLowerCase().includes(cleanQuery);

      if (!matchName && !matchStats && !matchEffects && !matchTier) {
        return false;
      }
    }

    return true;
  });
}

// Apply active filters to state
function applyFilters() {
  state.filteredItems = getFilteredItemsList();

  // Clamp current index
  state.currentIndex = Math.max(
    0,
    Math.min(state.currentIndex, state.filteredItems.length - 1)
  );

  render();
  updateActiveFilterSummary();
}

// DOM Elements
const readerContainer = document.getElementById('reader-container');
const appFooter = document.querySelector('.app-footer');
const currentPosEl = document.getElementById('current-pos');
const totalPosEl = document.getElementById('total-pos');
const headerTotalCountEl = document.getElementById('header-total-count');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const viewModeBtns = document.querySelectorAll('#view-mode-switcher .segment-btn');

// Header Filter Action & Summary
const filterModalOpenBtn = document.getElementById('filter-modal-open-btn');
const activeFilterBadge = document.getElementById('active-filter-badge');
const activeFiltersBar = document.getElementById('active-filters-bar');
const activeChipsList = document.getElementById('active-chips-list');
const clearAllFiltersBtn = document.getElementById('clear-all-filters-btn');

// Filter Modal Elements
const filterModal = document.getElementById('filter-modal');
const filterModalBackdrop = document.getElementById('filter-modal-backdrop');
const filterModalCloseBtn = document.getElementById('filter-modal-close-btn');
const modalResetBtn = document.getElementById('modal-reset-btn');
const modalApplyBtn = document.getElementById('modal-apply-btn');
const modalMatchCount = document.getElementById('modal-match-count');
const modalModeChips = document.querySelectorAll('#modal-mode-filters .modal-chip');
const modalTierChips = document.querySelectorAll('#modal-tier-filters .modal-chip');
const modalCatChips = document.querySelectorAll('#modal-category-filters .modal-chip');
const statSelectBtns = document.querySelectorAll('#stats-filter-options .stat-select-btn');

// Drawer Elements
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const drawerToggleBtn = document.getElementById('drawer-toggle-btn');
const drawerCloseBtn = document.getElementById('drawer-close-btn');
const drawerItemList = document.getElementById('drawer-item-list');
const drawerCountBadge = document.getElementById('drawer-count-badge');

// Temporary filter state for modal editing
let tempModalState = {
  mode: 'all',
  tier: 'all',
  category: 'all',
  stats: new Set(),
};

// Count active filters
function getActiveFilterCount() {
  let count = 0;
  if (state.activeMode !== 'all') count++;
  if (state.activeTier !== 'all') count++;
  if (state.activeCategory !== 'all') count++;
  count += state.selectedStats.size;
  return count;
}

// Update Active Filter Pills Bar in Header
function updateActiveFilterSummary() {
  const activeCount = getActiveFilterCount();

  if (activeCount > 0) {
    activeFilterBadge.textContent = activeCount;
    activeFilterBadge.style.display = 'inline-flex';
    filterModalOpenBtn.classList.add('has-filters');
    activeFiltersBar.style.display = 'flex';

    const pills = [];

    if (state.activeMode !== 'all') {
      const modeNames = { aram: 'ARAM', classic_sr: 'SR 5v5', arena: 'Arena' };
      pills.push({
        label: modeNames[state.activeMode] || state.activeMode,
        type: 'mode',
      });
    }

    if (state.activeTier !== 'all') {
      const tierNames = { legendary: 'Legendary', epic: 'Epic', basic: 'Basic/Starter', boots: 'Boots' };
      pills.push({
        label: tierNames[state.activeTier] || state.activeTier,
        type: 'tier',
      });
    }

    if (state.activeCategory !== 'all') {
      pills.push({
        label: state.activeCategory.charAt(0).toUpperCase() + state.activeCategory.slice(1),
        type: 'cat',
      });
    }

    state.selectedStats.forEach((st) => {
      pills.push({
        label: STAT_LABELS[st] || st,
        type: 'stat',
        key: st,
      });
    });

    activeChipsList.innerHTML = pills
      .map(
        (p) => `
        <span class="active-filter-pill">
          <span>${p.label}</span>
          <button class="remove-pill-btn" data-remove-type="${p.type}" data-remove-key="${p.key || ''}">&times;</button>
        </span>
      `
      )
      .join('');

    activeChipsList.querySelectorAll('.remove-pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pType = btn.getAttribute('data-remove-type');
        const pKey = btn.getAttribute('data-remove-key');

        if (pType === 'mode') state.activeMode = 'all';
        if (pType === 'tier') state.activeTier = 'all';
        if (pType === 'cat') state.activeCategory = 'all';
        if (pType === 'stat' && pKey) state.selectedStats.delete(pKey);

        applyFilters();
      });
    });
  } else {
    activeFilterBadge.style.display = 'none';
    filterModalOpenBtn.classList.remove('has-filters');
    activeFiltersBar.style.display = 'none';
  }
}

// Reset all filters
function resetAllFilters() {
  state.activeMode = 'all';
  state.activeTier = 'all';
  state.activeCategory = 'all';
  state.selectedStats.clear();
  applyFilters();
}

// Tier badge class helper
function getTierClass(tier, type) {
  const types = Array.isArray(type) ? type.map((t) => t.toLowerCase()) : [];
  const typeStr = types.join(' ');
  if (
    typeStr.includes('legendary') ||
    typeStr.includes('upgrade') ||
    typeStr.includes('prismatic') ||
    typeStr.includes('mythic') ||
    types.some((t) => t.includes('⭐'))
  ) {
    return 'tier-legendary';
  }
  if (typeStr.includes('epic')) return 'tier-epic';
  if (typeStr.includes('starter')) return 'tier-starter';
  return 'tier-basic';
}

// ==========================================================================
// 1. Mobile Focus Reader View (Default)
// ==========================================================================

function renderReaderView() {
  if (state.filteredItems.length === 0) {
    readerContainer.innerHTML = `
      <div class="card-empty">
        <h3 class="card-empty-title">Item Tidak Ditemukan</h3>
        <p class="card-empty-desc">Coba sesuaikan kata kunci pencarian atau kombinasi filter status/role/tier kamu.</p>
        <button id="reset-empty-filters-btn" class="modal-apply-btn" style="max-width:200px;margin-top:14px;height:38px;font-size:13px;">
          Reset Filter
        </button>
      </div>
    `;

    const resetEmptyBtn = document.getElementById('reset-empty-filters-btn');
    if (resetEmptyBtn) resetEmptyBtn.addEventListener('click', resetAllFilters);
    return;
  }

  const item = state.filteredItems[state.currentIndex];
  const itemIconUrl = getItemIconUrl(item);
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
  let costHtml = '';
  if (typeof item.buy === 'number') {
    costHtml = `<div class="item-cost"><span class="gold-icon">🪙</span> ${item.buy} <span style="font-size:11px;color:var(--text-muted);font-weight:400;">(${
      item.sell ? `Jual: ${item.sell}` : 'Gold'
    })</span></div>`;
  } else if (typeof item.buy === 'string' && (item.buy.includes('⭐') || item.buy.includes('Upgrade'))) {
    costHtml = `<div class="item-cost" style="color:var(--gold-primary);font-size:12.5px;">${item.buy}</div>`;
  } else if (item.buy) {
    costHtml = `<div class="item-cost"><span class="gold-icon">🪙</span> ${item.buy}</div>`;
  } else {
    costHtml = `<div class="item-cost" style="color:var(--text-muted);font-size:12px;">Tanpa Biaya</div>`;
  }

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

  // Recipe Components
  let recipeHtml = '';
  if (Array.isArray(item.recipe) && item.recipe.length > 0) {
    const compButtons = item.recipe
      .map((compName) => {
        const compItem = state.itemMapByName.get(compName.toLowerCase());
        const compCost =
          typeof compItem?.buy === 'number'
            ? `🪙 ${compItem.buy}`
            : compItem?.buy || '';
        const compIcon = getItemIconUrl(compItem);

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

  // Builds Into
  const compKey = item.name.toLowerCase();
  const buildsIntoList = state.buildsIntoMap.get(compKey) || [];
  let buildsIntoHtml = '';
  if (buildsIntoList.length > 0) {
    const buildsButtons = buildsIntoList
      .slice(0, 10)
      .map((upgItem) => {
        const upgCost =
          typeof upgItem.buy === 'number'
            ? `🪙 ${upgItem.buy}`
            : upgItem.buy || '';
        const upgIcon = getItemIconUrl(upgItem);

        return `
          <button class="recipe-btn" data-jump-item="${encodeURIComponent(upgItem.name)}">
            <img class="recipe-btn-img" src="${upgIcon}" alt="${upgItem.name}" onerror="this.style.display='none'" />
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

  const limitHtml = item.limit
    ? `<div class="item-limit">${item.limit}</div>`
    : '';
  const captionHtml = item.caption
    ? `<div class="item-caption">${item.caption}</div>`
    : '';

  readerContainer.innerHTML = `
    <article class="focus-card">
      <div class="item-header">
        <div class="item-icon-wrapper">
          <img
            class="item-icon-img"
            src="${itemIconUrl}"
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

  // Attach jump button listeners
  readerContainer.querySelectorAll('[data-jump-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetName = decodeURIComponent(btn.getAttribute('data-jump-item'));
      jumpToItemByName(targetName);
    });
  });

  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ==========================================================================
// 2. List View (Name, Description & Price)
// ==========================================================================

function renderListView() {
  if (state.filteredItems.length === 0) {
    readerContainer.innerHTML = `
      <div class="card-empty">
        <h3 class="card-empty-title">Item Tidak Ditemukan</h3>
        <p class="card-empty-desc">Coba sesuaikan kata kunci pencarian atau kombinasi filter.</p>
        <button id="reset-empty-filters-btn" class="modal-apply-btn" style="max-width:200px;margin-top:14px;height:38px;font-size:13px;">
          Reset Filter
        </button>
      </div>
    `;
    const resetEmptyBtn = document.getElementById('reset-empty-filters-btn');
    if (resetEmptyBtn) resetEmptyBtn.addEventListener('click', resetAllFilters);
    return;
  }

  const itemsHtml = state.filteredItems
    .map((item, idx) => {
      const tierClass = getTierClass(item.tier, item.type);
      const tierName =
        Array.isArray(item.type) && item.type.length > 0
          ? item.type[0]
          : item.tier
          ? `Tier ${item.tier}`
          : 'Item';
      const costStr =
        typeof item.buy === 'number'
          ? `🪙 ${item.buy}`
          : item.buy || 'Tanpa Biaya';
      const itemIconUrl = getItemIconUrl(item);

      // Summary stats
      const statsList = Object.entries(item.stats_formatted || {})
        .slice(0, 3)
        .map(([k, v]) => `<span class="list-stat-badge">+${v} ${k}</span>`)
        .join('');

      // Summary desc
      let descPreview = '';
      if (item.effects && item.effects.length > 0) {
        const firstEff = item.effects[0];
        descPreview = `${firstEff.name ? `<strong>${firstEff.name}:</strong> ` : ''}${firstEff.description}`;
      } else if (item.caption) {
        descPreview = item.caption;
      }

      return `
        <div class="item-list-card" data-select-idx="${idx}">
          <div class="list-card-header">
            <img class="list-card-icon" src="${itemIconUrl}" alt="${item.name}" onerror="this.src=''" />
            <div class="list-card-info">
              <div class="list-card-title-row">
                <span class="list-card-name">${item.name}</span>
                <span class="tier-badge ${tierClass}">${tierName}</span>
              </div>
              <div class="list-card-meta">
                <span class="item-cost" style="font-size:12.5px;">${costStr}</span>
              </div>
            </div>
          </div>

          ${statsList ? `<div class="list-card-stats">${statsList}</div>` : ''}
          ${descPreview ? `<div class="list-card-desc">${descPreview}</div>` : ''}
        </div>
      `;
    })
    .join('');

  readerContainer.innerHTML = `
    <div class="list-view-container">
      ${itemsHtml}
    </div>
  `;

  // Click list item -> Switch to reader view on that item
  readerContainer.querySelectorAll('[data-select-idx]').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = parseInt(card.getAttribute('data-select-idx'), 10);
      state.currentIndex = idx;
      switchViewMode('reader');
    });
  });
}

// ==========================================================================
// 3. Grid View (Name & Price)
// ==========================================================================

function renderGridView() {
  if (state.filteredItems.length === 0) {
    readerContainer.innerHTML = `
      <div class="card-empty">
        <h3 class="card-empty-title">Item Tidak Ditemukan</h3>
        <p class="card-empty-desc">Coba sesuaikan kata kunci pencarian atau kombinasi filter.</p>
        <button id="reset-empty-filters-btn" class="modal-apply-btn" style="max-width:200px;margin-top:14px;height:38px;font-size:13px;">
          Reset Filter
        </button>
      </div>
    `;
    const resetEmptyBtn = document.getElementById('reset-empty-filters-btn');
    if (resetEmptyBtn) resetEmptyBtn.addEventListener('click', resetAllFilters);
    return;
  }

  const itemsHtml = state.filteredItems
    .map((item, idx) => {
      const tierClass = getTierClass(item.tier, item.type);
      const tierName =
        Array.isArray(item.type) && item.type.length > 0
          ? item.type[0]
          : item.tier
          ? `Tier ${item.tier}`
          : '';
      const costStr =
        typeof item.buy === 'number'
          ? `🪙 ${item.buy}`
          : item.buy
          ? item.buy
          : 'Free';
      const itemIconUrl = getItemIconUrl(item);

      return `
        <div class="item-grid-card" data-select-idx="${idx}">
          <img class="grid-card-icon" src="${itemIconUrl}" alt="${item.name}" onerror="this.src=''" />
          <div class="grid-card-name">${item.name}</div>
          <div class="grid-card-cost">${costStr}</div>
          ${tierName ? `<span class="tier-badge ${tierClass}" style="font-size:10px;padding:1px 5px;">${tierName}</span>` : ''}
        </div>
      `;
    })
    .join('');

  readerContainer.innerHTML = `
    <div class="grid-view-container">
      ${itemsHtml}
    </div>
  `;

  // Click grid item -> Switch to reader view on that item
  readerContainer.querySelectorAll('[data-select-idx]').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = parseInt(card.getAttribute('data-select-idx'), 10);
      state.currentIndex = idx;
      switchViewMode('reader');
    });
  });
}

// Render Footer Bar
function renderFooter() {
  const total = state.filteredItems.length;
  headerTotalCountEl.textContent = total;

  if (state.viewMode === 'reader') {
    const current = total > 0 ? state.currentIndex + 1 : 0;
    currentPosEl.textContent = current;
    totalPosEl.textContent = total;

    appFooter.innerHTML = `
      <div class="nav-bar">
        <button id="prev-btn" class="nav-btn" aria-label="Item Sebelumnya" ${state.currentIndex === 0 ? 'disabled' : ''}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          <span>Prev</span>
        </button>

        <div class="nav-counter" id="item-counter">
          <span id="current-pos">${current}</span>
          <span class="counter-divider">/</span>
          <span id="total-pos">${total}</span>
        </div>

        <button id="next-btn" class="nav-btn primary" aria-label="Item Berikutnya" ${state.currentIndex === total - 1 ? 'disabled' : ''}>
          <span>Next</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    `;

    document.getElementById('prev-btn').addEventListener('click', goToPrev);
    document.getElementById('next-btn').addEventListener('click', goToNext);
  } else {
    // List or Grid view footer
    appFooter.innerHTML = `
      <div class="nav-bar">
        <div class="footer-list-info">
          <span class="footer-info-text">Total: ${total} item</span>
          <button id="scroll-top-btn" class="footer-action-btn" type="button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="18 15 12 9 6 15"></polyline>
            </svg>
            <span>Ke Atas</span>
          </button>
        </div>
      </div>
    `;

    const scrollTopBtn = document.getElementById('scroll-top-btn');
    if (scrollTopBtn) {
      const handleScrollToTop = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        document.documentElement.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        document.body.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      };

      scrollTopBtn.addEventListener('click', handleScrollToTop);
      scrollTopBtn.addEventListener('touchend', handleScrollToTop);
    }
  }
}

// Switch View Mode
function switchViewMode(mode) {
  state.viewMode = mode;
  viewModeBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === mode);
  });
  render();
}

// Main Render
function render() {
  if (state.viewMode === 'reader') {
    renderReaderView();
  } else if (state.viewMode === 'list') {
    renderListView();
  } else if (state.viewMode === 'grid') {
    renderGridView();
  }
  renderFooter();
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
    switchViewMode('reader');
  } else {
    // Reset filters to find it in all items
    state.activeMode = 'all';
    state.activeCategory = 'all';
    state.activeTier = 'all';
    state.selectedStats.clear();
    state.searchQuery = '';
    searchInput.value = '';
    searchClearBtn.style.display = 'none';

    applyFilters();

    const newIdx = state.filteredItems.findIndex(
      (it) => it.name.toLowerCase() === name.toLowerCase()
    );
    if (newIdx !== -1) {
      state.currentIndex = newIdx;
      switchViewMode('reader');
    }
  }
}

// ==========================================================================
// Filter Modal Engine
// ==========================================================================

function updateModalMatchCount() {
  const matches = getFilteredItemsList(
    tempModalState.mode,
    tempModalState.tier,
    tempModalState.category,
    tempModalState.stats,
    state.searchQuery
  );
  modalMatchCount.textContent = matches.length;
}

function syncModalUIWithTempState() {
  modalModeChips.forEach((c) => {
    c.classList.toggle('active', c.dataset.mode === tempModalState.mode);
  });

  modalTierChips.forEach((c) => {
    c.classList.toggle('active', c.dataset.tier === tempModalState.tier);
  });

  modalCatChips.forEach((c) => {
    c.classList.toggle('active', c.dataset.cat === tempModalState.category);
  });

  statSelectBtns.forEach((btn) => {
    const key = btn.dataset.statKey;
    btn.classList.toggle('active', tempModalState.stats.has(key));
  });

  updateModalMatchCount();
}

function openFilterModal() {
  tempModalState = {
    mode: state.activeMode,
    tier: state.activeTier,
    category: state.activeCategory,
    stats: new Set(state.selectedStats),
  };

  syncModalUIWithTempState();
  filterModal.classList.add('open');
  filterModal.setAttribute('aria-hidden', 'false');
}

function closeFilterModal() {
  filterModal.classList.remove('open');
  filterModal.setAttribute('aria-hidden', 'true');
}

function applyModalFilters() {
  state.activeMode = tempModalState.mode;
  state.activeTier = tempModalState.tier;
  state.activeCategory = tempModalState.category;
  state.selectedStats = new Set(tempModalState.stats);

  applyFilters();
  closeFilterModal();
}

function resetModalTempFilters() {
  tempModalState = {
    mode: 'all',
    tier: 'all',
    category: 'all',
    stats: new Set(),
  };
  syncModalUIWithTempState();
}

// Drawer Controls
function renderDrawer() {
  drawerCountBadge.textContent = `${state.filteredItems.length} item`;
  drawerItemList.innerHTML = state.filteredItems
    .map((item, idx) => {
      const isActive = idx === state.currentIndex ? 'active' : '';
      const costStr = item.buy ? `🪙 ${item.buy}` : 'Free';
      const tierLabel =
        Array.isArray(item.type) && item.type.length > 0 ? item.type[0] : '';
      const itemIconUrl = getItemIconUrl(item);

      return `
        <div class="drawer-item-row ${isActive}" data-drawer-idx="${idx}">
          <img class="drawer-item-img" src="${itemIconUrl}" alt="${item.name}" onerror="this.src=''" />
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
      switchViewMode('reader');
      closeDrawer();
    });
  });
}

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
  // View mode switcher buttons
  viewModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchViewMode(btn.dataset.view);
    });
  });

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

  // Clear all filters from header summary
  clearAllFiltersBtn.addEventListener('click', resetAllFilters);

  // Filter Modal Triggers
  filterModalOpenBtn.addEventListener('click', openFilterModal);
  filterModalCloseBtn.addEventListener('click', closeFilterModal);
  filterModalBackdrop.addEventListener('click', closeFilterModal);
  modalResetBtn.addEventListener('click', resetModalTempFilters);
  modalApplyBtn.addEventListener('click', applyModalFilters);

  // Modal Mode Chips
  modalModeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      tempModalState.mode = chip.dataset.mode;
      syncModalUIWithTempState();
    });
  });

  // Modal Tier Chips
  modalTierChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      tempModalState.tier = chip.dataset.tier;
      syncModalUIWithTempState();
    });
  });

  // Modal Category Chips
  modalCatChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      tempModalState.category = chip.dataset.cat;
      syncModalUIWithTempState();
    });
  });

  // Modal Multi-Select Stat Buttons
  statSelectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.statKey;
      if (tempModalState.stats.has(key)) {
        tempModalState.stats.delete(key);
      } else {
        tempModalState.stats.add(key);
      }
      syncModalUIWithTempState();
    });
  });

  // Drawer toggle
  drawerToggleBtn.addEventListener('click', openDrawer);
  drawerCloseBtn.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === searchInput) return;

    if (state.viewMode === 'reader') {
      if (e.key === 'ArrowLeft') {
        goToPrev();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      }
    }
    if (e.key === 'Escape') {
      closeDrawer();
      closeFilterModal();
    }
  });

  // Mobile Touch Gestures (Swipe Left / Right in Reader View)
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
      if (state.viewMode !== 'reader') return;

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

// ==========================================================================
// PWA Installation & Service Worker Registration
// ==========================================================================

let deferredInstallPrompt = null;
const pwaInstallBtn = document.getElementById('pwa-install-btn');

function initPwa() {
  // 1. Register Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker registered with scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] Service Worker registration failed:', err);
        });
    });
  }

  // 2. Handle beforeinstallprompt on supported browsers (Chrome / Android / Edge)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (pwaInstallBtn) {
      pwaInstallBtn.style.display = 'inline-flex';
    }
  });

  // 3. Install Button Click Handler
  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) {
        // Fallback for iOS or non-prompting browsers: show tip
        alert(
          'Untuk menginstal di HP:\n- Android / Chrome: Tap menu titik 3 (⋮) -> "Install App" / "Tambahkan ke Layar Utama".\n- iOS / Safari: Tap tombol Bagikan (Share) -> "Add to Home Screen".'
        );
        return;
      }

      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      console.log('[PWA] User response to install prompt:', outcome);
      deferredInstallPrompt = null;
      pwaInstallBtn.style.display = 'none';
    });
  }

  // 4. Hide button after app is successfully installed
  window.addEventListener('appinstalled', () => {
    console.log('[PWA] Application installed successfully!');
    if (pwaInstallBtn) {
      pwaInstallBtn.style.display = 'none';
    }
    deferredInstallPrompt = null;
  });
}

// App Initialization
function init() {
  initLookupMaps();
  setupEvents();
  render();
  updateActiveFilterSummary();
  initPwa();
}

init();
