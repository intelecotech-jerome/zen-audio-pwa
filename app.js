/**
 * app.js
 * Contrôleur UI / UX, Fonds Musicaux Auto-Accordés, Enregistrements Studio HQ, Volume Général & Minuteur
 */

import { SoundEngine } from './audio-engine.js';

const STORAGE_KEYS = {
  USER_NAME: 'aether_user_name_v1',
  FAVORITE_MIXES: 'aether_favorite_mixes_v3',
  MASTER_VOLUME: 'aether_master_volume_v1'
};

// Combinaisons pré-établies enrichies avec les Fonds Musicaux Génératifs + Enregistrements Studio HQ
const DEFAULT_PRESET_MIXES = [
  {
    id: 'preset-om-sanctuary',
    name: '🕉️ Sanctuaire Tibétain (OM 136.1 Hz)',
    tag: 'OM Diphonique + Bols + Gong + Vrai Feu',
    isBuiltin: true,
    mix: {
      'tibetan-om': 0.5,
      'tibetan-bowls': 0.45,
      'therapeutic-gong': 0.35,
      'fire': 0.42
    }
  },
  {
    id: 'preset-528-miracle',
    name: '✨ Miracle & Harpe Céleste (528 Hz)',
    tag: '528 Hz + Harpe + Chœurs + Rivière',
    isBuiltin: true,
    mix: {
      'solfeggio-528': 0.28,
      'music-harp': 0.46,
      'ethereal-choir': 0.38,
      'river': 0.35
    }
  },
  {
    id: 'preset-432-odyssey',
    name: '🌌 Odyssée 432 Hz & Pluie Studio',
    tag: '432 Hz + Accords Ambient + Piano + Pluie',
    isBuiltin: true,
    mix: {
      'freq-432': 0.28,
      'music-odyssey': 0.48,
      'ambient-piano': 0.4,
      'rain': 0.42
    }
  },
  {
    id: 'preset-174-strings',
    name: '🎻 Guérison & Violoncelles (174 Hz)',
    tag: '174 Hz + Cordes Chaudes + Vagues',
    isBuiltin: true,
    mix: {
      'solfeggio-174': 0.3,
      'music-strings': 0.48,
      'handpan': 0.36,
      'waves': 0.38
    }
  },
  {
    id: 'preset-kyoto-zen',
    name: '🎋 Temple de Kyoto (639 Hz)',
    tag: 'Koto + Flûte + Bols Cristal + Ruisseau',
    isBuiltin: true,
    mix: {
      'solfeggio-639': 0.25,
      'music-kyoto': 0.48,
      'crystal-bowls': 0.35,
      'river': 0.4
    }
  },
  {
    id: 'preset-lofi-alpha',
    name: '☕ Focus Rhodes Chill & Alpha',
    tag: 'Piano Rhodes + Onde Alpha + Pluie',
    isBuiltin: true,
    mix: {
      'music-rhodes': 0.5,
      'binaural-alpha': 0.24,
      'brown-noise': 0.25,
      'rain': 0.42
    }
  },
  {
    id: 'preset-asmr-tingles',
    name: '🫧 Frissons ASMR Studio',
    tag: 'Tapping + Pages + Glace + Pluie douce',
    isBuiltin: true,
    mix: {
      'asmr-tapping': 0.48,
      'asmr-pages': 0.42,
      'ice': 0.35,
      'rain': 0.22
    }
  },
  {
    id: 'preset-schumann-earth',
    name: '🌍 Schumann 7.83 Hz & Forêt',
    tag: 'Ancrage Terrestre + Handpan + Rivière',
    isBuiltin: true,
    mix: {
      'schumann-resonance': 0.45,
      'solfeggio-396': 0.26,
      'handpan': 0.42,
      'river': 0.45
    }
  }
];

const TILE_ICONS = {
  'white-noise': `<svg viewBox="0 0 24 24"><path d="M2 12h2m4 0h2m4 0h2m4 0h2M6 8v8m4-12v16m4-10v4m4-8v12"/></svg>`,
  'pink-noise': `<svg viewBox="0 0 24 24"><path d="M4 14c2-4 4-4 6 0s4 4 6 0 4-4 4 0"/><path d="M4 18c2-3 4-3 6 0s4 3 6 0 4-3 4 0"/></svg>`,
  'brown-noise': `<svg viewBox="0 0 24 24"><path d="M3 17c3-6 6-6 9 0s6 6 9 0"/><path d="M3 11c3-4 6-4 9 0s6 4 9 0"/></svg>`,
  'green-noise': `<svg viewBox="0 0 24 24"><path d="M12 3c4.5 4 7 8 7 12a7 7 0 1 1-14 0c0-4 2.5-8 7-12z"/><path d="M12 10v9"/></svg>`,
  'binaural-alpha': `<svg viewBox="0 0 24 24"><circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/></svg>`,
  'binaural-theta': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="4"/></svg>`,
  'binaural-delta': `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  'schumann-resonance': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><ellipse cx="12" cy="12" rx="4.5" ry="9"/></svg>`,
  'sacred-freq': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="10"/></svg>`,
  'music-odyssey': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M2 12h20"/><ellipse cx="12" cy="12" rx="4" ry="9"/></svg>`,
  'music-harp': `<svg viewBox="0 0 24 24"><path d="M6 3v18c6 0 12-4 12-12 0-3-2-6-6-6H6z"/><line x1="10" y1="3" x2="10" y2="19"/><line x1="14" y1="4" x2="14" y2="16"/></svg>`,
  'music-strings': `<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  'music-rhodes': `<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><line x1="6" y1="6" x2="6" y2="14"/><line x1="10" y1="6" x2="10" y2="14"/><line x1="14" y1="6" x2="14" y2="14"/><line x1="18" y1="6" x2="18" y2="14"/></svg>`,
  'music-kyoto': `<svg viewBox="0 0 24 24"><path d="M4 20L20 4"/><circle cx="9" cy="15" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="15" cy="9" r="1.5"/></svg>`,
  'tibetan-om': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 10c1.5-2 4.5-2 5 0s-2 3-1 5 4 1 4-1"/><circle cx="15" cy="7" r="1"/></svg>`,
  'tibetan-bowls': `<svg viewBox="0 0 24 24"><path d="M4 11h16a8 8 0 0 1-16 0z"/><line x1="2" y1="8" x2="22" y2="8"/><path d="M9 5c1.5-1.5 4.5-1.5 6 0"/></svg>`,
  'crystal-bowls': `<svg viewBox="0 0 24 24"><polygon points="12 2 19 9 12 22 5 9 12 2"/><path d="M5 9h14"/></svg>`,
  'therapeutic-gong': `<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><circle cx="12" cy="13" r="3"/><path d="M5 3h14M8 3v3m8-3v3"/></svg>`,
  'handpan': `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="13" rx="9" ry="5"/><path d="M3 13c0-4 4-7 9-7s9 3 9 7"/><circle cx="12" cy="10" r="1.5"/></svg>`,
  'ambient-piano': `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="9" y1="5" x2="9" y2="19"/><line x1="15" y1="5" x2="15" y2="19"/><rect x="7.5" y="5" width="3" height="8" fill="currentColor"/><rect x="13.5" y="5" width="3" height="8" fill="currentColor"/></svg>`,
  'ethereal-choir': `<svg viewBox="0 0 24 24"><path d="M12 3c-4 4-7 7-7 11a7 7 0 0 0 14 0c0-4-3-7-7-11z"/><circle cx="12" cy="14" r="2.5"/></svg>`,
  'drone-pad': `<svg viewBox="0 0 24 24"><path d="M2 9c4-3 8 3 12 0s6-3 8 0"/><path d="M2 15c4-3 8 3 12 0s6-3 8 0"/></svg>`,
  'ambient-pad': `<svg viewBox="0 0 24 24"><polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2"/></svg>`,
  'rain': `<svg viewBox="0 0 24 24"><path d="M16 13v8m-4-6v6m-4-8v8M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/></svg>`,
  'waves': `<svg viewBox="0 0 24 24"><path d="M2 12c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/><path d="M2 17c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/></svg>`,
  'river': `<svg viewBox="0 0 24 24"><path d="M4 6c3-2 6 2 9 0s5-2 7 0"/><path d="M3 12c3-2 6 2 9 0s5-2 8 0"/><path d="M5 18c3-2 6 2 9 0s4-2 6 0"/></svg>`,
  'fire': `<svg viewBox="0 0 24 24"><path d="M12 22c4.97 0 8-3.58 8-8 0-4.5-4-8.5-6-11-1 3-3.5 4.5-3.5 4.5S9 5.5 8 4C5.5 7 4 10.5 4 14c0 4.42 3.03 8 8 8z"/></svg>`,
  'asmr-tapping': `<svg viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8a6 6 0 0 0 12 0v-3"/></svg>`,
  'asmr-scratching': `<svg viewBox="0 0 24 24"><path d="M4 6c4 3 4 9 0 12"/><path d="M9 6c4 3 4 9 0 12"/><path d="M14 6c4 3 4 9 0 12"/><path d="M19 6c4 3 4 9 0 12"/></svg>`,
  'asmr-pages': `<svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  'asmr-plastic': `<svg viewBox="0 0 24 24"><polygon points="4 4 10 6 16 4 20 10 18 18 12 20 6 18 4 11"/><polyline points="4 11 12 12 18 18"/><polyline points="10 6 12 12 16 4"/></svg>`,
  'asmr-bubbles': `<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4"/><circle cx="16" cy="15" r="5"/><circle cx="17" cy="6" r="2.5"/><circle cx="7" cy="17" r="2"/></svg>`,
  'snow': `<svg viewBox="0 0 24 24"><path d="M12 2v20m-7-7 7-3 7 3m-14-6 7 3 7-3"/></svg>`,
  'ice': `<svg viewBox="0 0 24 24"><polygon points="12 2 19 9 12 22 5 9 12 2"/><line x1="5" y1="9" x2="19" y2="9"/></svg>`
};

class ZenApp {
  constructor() {
    this.engine = new SoundEngine(() => this.syncUI());
    this.timerInterval = null;
    this.timerRemainingSeconds = 0;
    this.selectedTimerMinutes = 0;
    this.activePresetId = null;

    this.init();
  }

  async init() {
    this.loadSavedMasterVolume();
    this.renderGreeting();
    this.renderCategorizedGrids();
    this.renderProfilesAndMixes();
    this.bindEvents();
    this.registerServiceWorker();

    await this.engine.probeNatureFiles();
    this.syncUI();
  }

  loadSavedMasterVolume() {
    const saved = localStorage.getItem(STORAGE_KEYS.MASTER_VOLUME);
    if (saved !== null) {
      const val = Math.max(0, Math.min(1, Number(saved)));
      this.engine.userMasterVolume = val;
      const slider = document.getElementById('master-volume-slider');
      const pct = document.getElementById('master-volume-pct');
      if (slider) slider.value = String(Math.round(val * 100));
      if (pct) pct.textContent = `${Math.round(val * 100)}%`;
    }
  }

  renderGreeting() {
    const savedName = localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
    const hour = new Date().getHours();
    let salutation = 'Bienvenue';
    if (hour >= 5 && hour < 12) salutation = 'Bonjour';
    else if (hour >= 18 || hour < 5) salutation = 'Bonsoir';

    const titleEl = document.getElementById('greeting-title');
    titleEl.textContent = savedName ? `${salutation}, ${savedName}` : 'Bienvenue';
  }

  promptCustomName() {
    const current = localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
    const next = window.prompt(
      'Personnalisez votre message d’accueil (laissez vide pour "Bienvenue") :',
      current
    );
    if (next === null) return;
    const trimmed = next.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEYS.USER_NAME, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER_NAME);
    }
    this.renderGreeting();
    this.showToast('Accueil mis à jour');
  }

  renderCategorizedGrids() {
    const containers = {
      frequencies: document.getElementById('frequencies-container'),
      instruments: document.getElementById('instruments-container'),
      synthesis: document.getElementById('synthesis-container'),
      nature: document.getElementById('nature-container'),
      asmr: document.getElementById('asmr-container')
    };

    Object.values(containers).forEach((el) => {
      if (el) el.innerHTML = '';
    });

    const grouped = {};
    Object.values(this.engine.catalog).forEach((item) => {
      if (!grouped[item.category]) grouped[item.category] = {};
      const groupName = item.group || 'Général';
      if (!grouped[item.category][groupName]) {
        grouped[item.category][groupName] = [];
      }
      grouped[item.category][groupName].push(item);
    });

    Object.entries(grouped).forEach(([category, groupsObj]) => {
      const container = containers[category];
      if (!container) return;

      Object.entries(groupsObj).forEach(([groupTitle, items]) => {
        const block = document.createElement('div');
        block.className = 'category-group-block';

        const header = document.createElement('div');
        header.className = 'group-header-title';
        header.textContent = groupTitle;
        block.appendChild(header);

        const grid = document.createElement('div');
        grid.className = 'sound-grid';

        items.forEach((item) => {
          grid.appendChild(this.createTileElement(item));
        });

        block.appendChild(grid);
        container.appendChild(block);
      });
    });
  }

  createTileElement(item) {
    const article = document.createElement('article');
    article.className = 'sound-tile';
    article.dataset.soundId = item.id;
    article.style.setProperty('--tile-accent', item.accent);
    article.setAttribute('role', 'button');
    article.setAttribute('tabindex', '0');
    article.setAttribute('aria-pressed', 'false');

    const pct = Math.round(item.defaultVolume * 100);
    const iconSvg =
      TILE_ICONS[item.id] ||
      (item.kind === 'sacred-freq' ? TILE_ICONS['sacred-freq'] : TILE_ICONS['ambient-pad']);

    article.innerHTML = `
      <div class="tile-top">
        <div class="tile-icon-wrap">
          ${iconSvg}
        </div>
        <div class="tile-badges">
          <div class="equalizer-bars" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <span class="missing-badge" data-missing-badge="${item.id}" hidden>
            Studio HQ
          </span>
        </div>
      </div>

      <div class="tile-body">
        <h3 class="tile-title">${item.name}</h3>
        <p class="tile-subtitle">${item.subtitle}</p>

        <div class="tile-slider-wrap">
          <input
            type="range"
            class="volume-slider"
            min="0"
            max="100"
            value="${pct}"
            aria-label="Volume ${item.name}"
          />
          <span class="volume-pct">${pct}%</span>
        </div>
      </div>
    `;

    const slider = article.querySelector('.volume-slider');
    const pctLabel = article.querySelector('.volume-pct');

    slider.addEventListener('click', (e) => e.stopPropagation());
    slider.addEventListener('pointerdown', (e) => e.stopPropagation());

    slider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = Number(e.target.value) / 100;
      pctLabel.textContent = `${Math.round(val * 100)}%`;
      this.engine.setSoundVolume(item.id, val);
    });

    article.addEventListener('click', async () => {
      this.activePresetId = null;
      const currentSliderVal = Number(slider.value) / 100;
      await this.engine.toggleSound(item.id, currentSliderVal);
      this.renderProfilesAndMixes();
    });

    article.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        article.click();
      }
    });

    return article;
  }

  getCustomFavorites() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.FAVORITE_MIXES);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  saveCustomFavorites(list) {
    localStorage.setItem(STORAGE_KEYS.FAVORITE_MIXES, JSON.stringify(list));
  }

  getAllMixes() {
    return [...this.getCustomFavorites(), ...DEFAULT_PRESET_MIXES];
  }

  saveCurrentMixAsFavorite() {
    const snapshot = this.engine.getCurrentMixSnapshot();
    const keys = Object.keys(snapshot);
    if (keys.length === 0) {
      this.showToast('Activez au moins une tuile sonore avant de sauvegarder');
      return;
    }

    const defaultName = `Mon Mix (${keys.length} sons)`;
    const name = window.prompt('Nom de votre combinaison favorite :', defaultName);
    if (!name || !name.trim()) return;

    const custom = this.getCustomFavorites();
    const newFav = {
      id: `fav-${Date.now()}`,
      name: `⭐ ${name.trim()}`,
      tag: 'Favori personnel',
      isBuiltin: false,
      mix: snapshot
    };
    custom.unshift(newFav);
    this.saveCustomFavorites(custom);
    this.activePresetId = newFav.id;
    this.renderProfilesAndMixes();
    this.showToast(`Combinaison « ${newFav.name} » enregistrée`);
  }

  deleteCustomFavorite(id) {
    const custom = this.getCustomFavorites().filter((item) => item.id !== id);
    this.saveCustomFavorites(custom);
    if (this.activePresetId === id) {
      this.activePresetId = null;
    }
    this.renderProfilesAndMixes();
    this.showToast('Favori supprimé');
  }

  formatMixRecipe(mix) {
    return Object.entries(mix)
      .map(([soundId, vol]) => {
        const name = this.engine.catalog[soundId]?.name || soundId;
        return `${name} (${Math.round(vol * 100)}%)`;
      })
      .join(' + ');
  }

  renderProfilesAndMixes() {
    const profilesBar = document.getElementById('profiles-bar');
    const savedMixesList = document.getElementById('saved-mixes-list');
    const allMixes = this.getAllMixes();

    profilesBar.innerHTML = '';
    savedMixesList.innerHTML = '';

    allMixes.forEach((preset) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `profile-pill ${this.activePresetId === preset.id ? 'is-active' : ''}`;
      pill.innerHTML = `
        <span>${preset.name}</span>
        ${
          !preset.isBuiltin
            ? `<span class="delete-fav" data-delete-id="${preset.id}" title="Supprimer">×</span>`
            : ''
        }
      `;

      pill.addEventListener('click', async (e) => {
        const deleteTarget = e.target.closest('[data-delete-id]');
        if (deleteTarget) {
          e.stopPropagation();
          this.deleteCustomFavorite(preset.id);
          return;
        }
        this.activePresetId = preset.id;
        await this.engine.applyMix(preset.mix);
        this.renderProfilesAndMixes();
        this.showToast(`Combinaison « ${preset.name} » activée`);
      });

      profilesBar.appendChild(pill);

      const row = document.createElement('div');
      row.className = 'preset-row';
      row.innerHTML = `
        <div class="preset-info">
          <div class="preset-name">${preset.name}</div>
          <div class="preset-recipe">${this.formatMixRecipe(preset.mix)}</div>
        </div>
        <span class="preset-play-badge">
          ${this.activePresetId === preset.id ? 'Actif' : 'Lancer'}
        </span>
      `;
      row.addEventListener('click', async () => {
        this.activePresetId = preset.id;
        await this.engine.applyMix(preset.mix);
        this.renderProfilesAndMixes();
        this.showToast(`Combinaison « ${preset.name} » activée`);
      });

      savedMixesList.appendChild(row);
    });
  }

  setSleepTimer(minutes) {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }

    this.selectedTimerMinutes = minutes;
    this.engine.cancelTimerFadeOut();

    if (minutes <= 0) {
      this.timerRemainingSeconds = 0;
      this.syncTimerUI();
      return;
    }

    this.timerRemainingSeconds = minutes * 60;
    this.showToast(`Minuteur activé pour ${minutes} minutes`);
    this.syncTimerUI();

    this.timerInterval = setInterval(() => {
      if (!this.engine.isGlobalPlaying || this.engine.activeNodes.size === 0) {
        return;
      }

      this.timerRemainingSeconds -= 1;

      if (this.timerRemainingSeconds === 30) {
        this.engine.startTimerFadeOut(30);
      }

      if (this.timerRemainingSeconds <= 0) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.selectedTimerMinutes = 0;
        this.engine.stopAll(0.4);
        this.showToast('Minuteur terminé — Douce nuit 🌙');
      }

      this.syncTimerUI();
    }, 1000);
  }

  syncTimerUI() {
    const countdownEl = document.getElementById('dock-timer-countdown');
    const fadeBanner = document.getElementById('fadeout-banner');

    if (this.timerRemainingSeconds > 0) {
      const mins = Math.floor(this.timerRemainingSeconds / 60);
      const secs = this.timerRemainingSeconds % 60;
      const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      countdownEl.textContent =
        this.timerRemainingSeconds <= 30
          ? `Fondu final : ${formatted}`
          : `Sommeil dans ${formatted}`;
    } else {
      countdownEl.textContent = 'Minuteur : Désactivé';
    }

    if (fadeBanner) {
      fadeBanner.classList.toggle(
        'is-visible',
        this.timerRemainingSeconds > 0 && this.timerRemainingSeconds <= 30
      );
    }

    document.querySelectorAll('[data-minutes]').forEach((btn) => {
      const m = Number(btn.dataset.minutes);
      btn.classList.toggle('is-active', m === this.selectedTimerMinutes);
    });
  }

  syncUI() {
    const activeNodes = this.engine.activeNodes;
    const isPlaying = this.engine.isGlobalPlaying && activeNodes.size > 0;

    const liveDot = document.getElementById('live-dot');
    const statusLabel = document.getElementById('audio-status-label');
    liveDot.classList.toggle('is-playing', isPlaying);
    statusLabel.textContent = isPlaying
      ? `${activeNodes.size} source${activeNodes.size > 1 ? 's' : ''} en harmonie`
      : activeNodes.size > 0
      ? 'Mix en pause'
      : 'Moteur Audio Prêt';

    document.querySelectorAll('.sound-tile').forEach((tile) => {
      const id = tile.dataset.soundId;
      const def = this.engine.catalog[id];
      const activeEntry = activeNodes.get(id);
      const isTileActive = Boolean(activeEntry);

      tile.classList.toggle('is-active', isTileActive);
      tile.setAttribute('aria-pressed', String(isTileActive));

      if (activeEntry) {
        const slider = tile.querySelector('.volume-slider');
        const pctLabel = tile.querySelector('.volume-pct');
        const pct = Math.round(activeEntry.targetVolume * 100);
        if (slider && document.activeElement !== slider) {
          slider.value = String(pct);
        }
        if (pctLabel) {
          pctLabel.textContent = `${pct}%`;
        }
      }

      const missingBadge = tile.querySelector(`[data-missing-badge="${id}"]`);
      if (missingBadge && def?.kind === 'loop') {
        const isMissing = this.engine.missingFiles.has(id);
        missingBadge.hidden = false;
        missingBadge.textContent = isMissing ? 'Synthèse' : 'Audio Studio HQ';
      }
    });

    const dockTitle = document.getElementById('dock-title');
    const dockSubtitle = document.getElementById('dock-subtitle');
    const playIcon = document.getElementById('dock-play-icon');

    if (activeNodes.size === 0) {
      dockTitle.textContent = 'Aucune piste active';
      dockSubtitle.textContent = 'Touchez plusieurs tuiles ou choisissez un Mix sacré';
    } else {
      const names = Array.from(activeNodes.keys()).map(
        (id) => this.engine.catalog[id]?.name || id
      );
      dockTitle.textContent = names.join(' + ');
      dockSubtitle.textContent = isPlaying
        ? `${activeNodes.size} piste${activeNodes.size > 1 ? 's' : ''} • Accordage ${Math.round(
            this.engine.getHarmonicRootFreq()
          )} Hz • Vol. ${Math.round(this.engine.userMasterVolume * 100)}%`
        : 'En pause — Touchez Play pour reprendre';
    }

    if (isPlaying) {
      playIcon.innerHTML = `
        <rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none" />
        <rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none" />
      `;
    } else {
      playIcon.innerHTML = `
        <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
      `;
    }
  }

  bindEvents() {
    const unlockOnce = async () => {
      await this.engine.initContext();
      window.removeEventListener('touchstart', unlockOnce);
      window.removeEventListener('click', unlockOnce);
    };
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    window.addEventListener('click', unlockOnce, { passive: true });

    document
      .getElementById('edit-name-btn')
      .addEventListener('click', () => this.promptCustomName());

    document
      .getElementById('save-favorite-btn')
      .addEventListener('click', () => this.saveCurrentMixAsFavorite());

    const masterSlider = document.getElementById('master-volume-slider');
    const masterPct = document.getElementById('master-volume-pct');
    if (masterSlider) {
      masterSlider.addEventListener('input', (e) => {
        const val = Number(e.target.value) / 100;
        if (masterPct) masterPct.textContent = `${Math.round(val * 100)}%`;
        this.engine.setMasterVolume(val);
        localStorage.setItem(STORAGE_KEYS.MASTER_VOLUME, String(val));
      });
    }

    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.tab;
        tabButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        tabPanels.forEach((panel) => {
          panel.classList.toggle('is-active', panel.id === targetId);
        });
      });
    });

    document
      .getElementById('dock-play-btn')
      .addEventListener('click', async () => {
        if (this.engine.activeNodes.size === 0) {
          const defaultPreset = DEFAULT_PRESET_MIXES[0];
          this.activePresetId = defaultPreset.id;
          await this.engine.applyMix(defaultPreset.mix);
          this.renderProfilesAndMixes();
          this.showToast(`Combinaison « ${defaultPreset.name} » démarrée`);
        } else {
          await this.engine.toggleGlobalPlayPause();
        }
      });

    document.getElementById('dock-stop-btn').addEventListener('click', () => {
      this.activePresetId = null;
      this.engine.stopAll();
      this.setSleepTimer(0);
      this.renderProfilesAndMixes();
      this.showToast('Mix réinitialisé');
    });

    document.querySelectorAll('[data-minutes]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.minutes);
        this.setSleepTimer(mins);
      });
    });
  }

  showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2600);
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.zenApp = new ZenApp();
});
