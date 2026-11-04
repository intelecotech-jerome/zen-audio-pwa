/**
 * audio-engine.js
 * Moteur Web Audio API Hybride — Aether Relaxation, Méthode Silva, Solfeggio, Instruments & Studio Audio
 *
 * Nouveautés :
 * 1. Architecture "Background Audio Lock-Screen" iOS & Android renforcée :
 *    - Génération d'un vrai flux WAV continu de 10 secondes (avec micro-bruit thermique non-nul à -52 dB
 *      pour empêcher le détecteur de silence d'iOS/Android de couper l'AudioContext à l'extinction de l'écran).
 *    - Reprise automatique sur `statechange` (`interrupted` / `suspended`), `visibilitychange` et WakeLock API.
 * 2. Méthode Silva (José Silva) :
 *    - Niveau Alpha Silva (10 Hz : Pulsation isochrone douce + Battement binaural 200/210 Hz pour le travail sur le Moi intérieur).
 *    - Niveau Thêta Silva (7.5 Hz : Frontière Alpha-Thêta pour la visualisation créatrice et le subconscient).
 */

export class SoundEngine {
  constructor(onStateChange = () => {}) {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.streamDest = null;
    this.activeNodes = new Map();
    this.decodedBuffers = new Map();
    this.missingFiles = new Set();
    this.isGlobalPlaying = false;
    this.isFadingOut = false;
    this.userMasterVolume = 0.85;
    this.keepAliveAudio = null;
    this.wakeLock = null;
    this.onStateChange = onStateChange;

    this.catalog = {
      // =====================================================================
      // ONGLET 1 : LES 9 FRÉQUENCES SACRÉES (SOLFEGGIO) + 432 Hz
      // =====================================================================
      'solfeggio-174': {
        id: 'solfeggio-174',
        name: '174 Hz • Sécurité',
        subtitle: 'Soulagement douleur & stress',
        group: 'Ancrage, Corps & Libération (174 Hz – 417 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 174,
        defaultVolume: 0.32,
        accent: '#f87171'
      },
      'solfeggio-285': {
        id: 'solfeggio-285',
        name: '285 Hz • Régénération',
        subtitle: 'Tissus, cellules & vitalité',
        group: 'Ancrage, Corps & Libération (174 Hz – 417 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 285,
        defaultVolume: 0.32,
        accent: '#fb923c'
      },
      'solfeggio-396': {
        id: 'solfeggio-396',
        name: '396 Hz • Libération',
        subtitle: 'Apaise peurs & culpabilité',
        group: 'Ancrage, Corps & Libération (174 Hz – 417 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 396,
        defaultVolume: 0.32,
        accent: '#f59e0b'
      },
      'solfeggio-417': {
        id: 'solfeggio-417',
        name: '417 Hz • Transmutation',
        subtitle: 'Changement & renouveau',
        group: 'Ancrage, Corps & Libération (174 Hz – 417 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 417,
        defaultVolume: 0.32,
        accent: '#eab308'
      },
      'freq-432': {
        id: 'freq-432',
        name: '432 Hz • Accord Naturel',
        subtitle: 'Harmonie & Relaxation profonde',
        group: 'Harmonie, Cœur & Miracles (432 Hz – 639 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 432,
        defaultVolume: 0.32,
        accent: '#34d399'
      },
      'solfeggio-528': {
        id: 'solfeggio-528',
        name: '528 Hz • Miracles',
        subtitle: 'Amour, ADN & Baisse du cortisol',
        group: 'Harmonie, Cœur & Miracles (432 Hz – 639 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 528,
        defaultVolume: 0.3,
        accent: '#10b981'
      },
      'solfeggio-639': {
        id: 'solfeggio-639',
        name: '639 Hz • Connexion',
        subtitle: 'Relations, empathie & cœur',
        group: 'Harmonie, Cœur & Miracles (432 Hz – 639 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 639,
        defaultVolume: 0.28,
        accent: '#2dd4bf'
      },
      'solfeggio-741': {
        id: 'solfeggio-741',
        name: '741 Hz • Intuition',
        subtitle: 'Clarté mentale & détox',
        group: 'Clarté, Conscience & Unité (741 Hz – 963 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 741,
        defaultVolume: 0.26,
        accent: '#38bdf8'
      },
      'solfeggio-852': {
        id: 'solfeggio-852',
        name: '852 Hz • Éveil',
        subtitle: 'Pensées positives & esprit',
        group: 'Clarté, Conscience & Unité (741 Hz – 963 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 852,
        defaultVolume: 0.24,
        accent: '#818cf8'
      },
      'solfeggio-963': {
        id: 'solfeggio-963',
        name: '963 Hz • Unité',
        subtitle: 'Source & Glande pinéale',
        group: 'Clarté, Conscience & Unité (741 Hz – 963 Hz)',
        category: 'frequencies',
        kind: 'sacred-freq',
        freq: 963,
        defaultVolume: 0.22,
        accent: '#c084fc'
      },

      // =====================================================================
      // ONGLET 2 : FONDS MUSICAUX ÉVOLUTIFS, INSTRUMENTS & MANTRA OM
      // =====================================================================
      'music-odyssey': {
        id: 'music-odyssey',
        name: 'Odyssée Ambient',
        subtitle: 'Accords lents (Auto-accordé)',
        group: 'Fonds Musicaux Évolutifs (Auto-Accordés aux Fréquences)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'music-odyssey',
        defaultVolume: 0.48,
        accent: '#38bdf8'
      },
      'music-harp': {
        id: 'music-harp',
        name: 'Harpe Céleste & Kalimba',
        subtitle: 'Arpèges cristallins poétiques',
        group: 'Fonds Musicaux Évolutifs (Auto-Accordés aux Fréquences)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'music-harp',
        defaultVolume: 0.46,
        accent: '#34d399'
      },
      'music-strings': {
        id: 'music-strings',
        name: 'Cordes & Violoncelle',
        subtitle: 'Orchestre feutré chaleureux',
        group: 'Fonds Musicaux Évolutifs (Auto-Accordés aux Fréquences)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'music-strings',
        defaultVolume: 0.46,
        accent: '#f59e0b'
      },
      'music-rhodes': {
        id: 'music-rhodes',
        name: 'Piano Rhodes Chill',
        subtitle: 'Accords doux Focus & Détente',
        group: 'Fonds Musicaux Évolutifs (Auto-Accordés aux Fréquences)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'music-rhodes',
        defaultVolume: 0.46,
        accent: '#a78bfa'
      },
      'music-kyoto': {
        id: 'music-kyoto',
        name: 'Jardin de Kyoto',
        subtitle: 'Koto japonais & Flûte bambou',
        group: 'Fonds Musicaux Évolutifs (Auto-Accordés aux Fréquences)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'music-kyoto',
        defaultVolume: 0.45,
        accent: '#f472b6'
      },
      'tibetan-om': {
        id: 'tibetan-om',
        name: 'Mantra OM • 136.1 Hz',
        subtitle: 'Chant Diphonique Gyuto & Terre',
        group: 'Chants Sacrés & Instruments Vibratoires',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'tibetan-om',
        defaultVolume: 0.5,
        accent: '#f59e0b'
      },
      'tibetan-bowls': {
        id: 'tibetan-bowls',
        name: 'Bols Tibétains',
        subtitle: 'Frappés + Chant frotté au maillet',
        group: 'Chants Sacrés & Instruments Vibratoires',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'tibetan-bowls',
        defaultVolume: 0.46,
        accent: '#fbbf24'
      },
      'crystal-bowls': {
        id: 'crystal-bowls',
        name: 'Bols de Cristal',
        subtitle: 'Quartz pur • Idéal 528 Hz',
        group: 'Chants Sacrés & Instruments Vibratoires',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'crystal-bowls',
        defaultVolume: 0.4,
        accent: '#67e8f9'
      },
      'therapeutic-gong': {
        id: 'therapeutic-gong',
        name: 'Gong Tam-Tam & Diapason',
        subtitle: 'Onde grave + Wash métallique',
        group: 'Chants Sacrés & Instruments Vibratoires',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'therapeutic-gong',
        defaultVolume: 0.44,
        accent: '#fb923c'
      },
      'handpan': {
        id: 'handpan',
        name: 'Handpan (Hang Drum)',
        subtitle: 'Notes rondes & hypnotiques',
        group: 'Solistes & Nappes Méditatives',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'handpan',
        defaultVolume: 0.48,
        accent: '#34d399'
      },
      'ambient-piano': {
        id: 'ambient-piano',
        name: 'Piano Minimaliste',
        subtitle: 'Notes feutrées & réverbérées',
        group: 'Solistes & Nappes Méditatives',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'ambient-piano',
        defaultVolume: 0.46,
        accent: '#93c5fd'
      },
      'ethereal-choir': {
        id: 'ethereal-choir',
        name: 'Chœurs Éthérés',
        subtitle: 'Voix célestes • Ouverture',
        group: 'Solistes & Nappes Méditatives',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'ethereal-choir',
        defaultVolume: 0.42,
        accent: '#e879f9'
      },
      'drone-pad': {
        id: 'drone-pad',
        name: 'Drone Soundscape',
        subtitle: 'Tapis profond sans rythme',
        group: 'Solistes & Nappes Méditatives',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'drone-pad',
        defaultVolume: 0.45,
        accent: '#818cf8'
      },
      'ambient-pad': {
        id: 'ambient-pad',
        name: 'Nappe Zen Lumineuse',
        subtitle: 'Synthé respirant (LFO)',
        group: 'Solistes & Nappes Méditatives',
        category: 'instruments',
        kind: 'ambient',
        defaultVolume: 0.4,
        accent: '#2dd4bf'
      },

      // =====================================================================
      // ONGLET 3 : MÉTHODE SILVA, ONDES CÉRÉBRALES & BRUITS COLORÉS
      // =====================================================================
      'silva-alpha': {
        id: 'silva-alpha',
        name: 'Méthode Silva • Alpha',
        subtitle: 'Moi intérieur & Visualisation (10 Hz)',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'silva',
        baseFreq: 200,
        beatFreq: 10.0,
        defaultVolume: 0.36,
        accent: '#38bdf8'
      },
      'silva-theta': {
        id: 'silva-theta',
        name: 'Silva Profond • 7.5 Hz',
        subtitle: 'Subconscient & Créativité (Alpha-Thêta)',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'silva',
        baseFreq: 180,
        beatFreq: 7.5,
        defaultVolume: 0.36,
        accent: '#a78bfa'
      },
      'binaural-alpha': {
        id: 'binaural-alpha',
        name: 'Onde Alpha Pure',
        subtitle: 'Flow & Calme mental • 10 Hz',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'binaural',
        baseFreq: 200,
        beatFreq: 10,
        defaultVolume: 0.3,
        accent: '#818cf8'
      },
      'binaural-theta': {
        id: 'binaural-theta',
        name: 'Onde Thêta Pure',
        subtitle: 'Méditation profonde • 6 Hz',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'binaural',
        baseFreq: 200,
        beatFreq: 6,
        defaultVolume: 0.3,
        accent: '#c084fc'
      },
      'binaural-delta': {
        id: 'binaural-delta',
        name: 'Onde Delta Pure',
        subtitle: 'Sommeil réparateur • 2.5 Hz',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'binaural',
        baseFreq: 200,
        beatFreq: 2.5,
        defaultVolume: 0.28,
        accent: '#60a5fa'
      },
      'schumann-resonance': {
        id: 'schumann-resonance',
        name: 'Schumann • 7.83 Hz',
        subtitle: 'Ancrage & Vitalité terrestre',
        group: 'Méthode Silva & Ondes Cérébrales (Introspection)',
        category: 'synthesis',
        kind: 'schumann',
        carrierFreq: 62.64,
        beatFreq: 7.83,
        defaultVolume: 0.42,
        accent: '#10b981'
      },
      'white-noise': {
        id: 'white-noise',
        name: 'Bruit Blanc',
        subtitle: 'Masquage sonore intégral',
        group: 'Bruits Colorés (Concentration & Sommeil)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'white',
        defaultVolume: 0.32,
        accent: '#38bdf8'
      },
      'pink-noise': {
        id: 'pink-noise',
        name: 'Bruit Rose',
        subtitle: 'Détente & Pluie fine (-3dB/oct)',
        group: 'Bruits Colorés (Concentration & Sommeil)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'pink',
        defaultVolume: 0.42,
        accent: '#f472b6'
      },
      'brown-noise': {
        id: 'brown-noise',
        name: 'Bruit Brun',
        subtitle: 'Focus & TDAH (-6dB/oct)',
        group: 'Bruits Colorés (Concentration & Sommeil)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'brown',
        defaultVolume: 0.52,
        accent: '#fb923c'
      },
      'green-noise': {
        id: 'green-noise',
        name: 'Bruit Vert',
        subtitle: 'Équilibre naturel • 500 Hz',
        group: 'Bruits Colorés (Concentration & Sommeil)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'green',
        defaultVolume: 0.42,
        accent: '#34d399'
      },

      // =====================================================================
      // ONGLET 4 : NATURE & EAU (VRAIS FICHIERS AUDIO STUDIO HQ EN BOUCLE)
      // =====================================================================
      'rain': {
        id: 'rain',
        name: 'Pluie Douce',
        subtitle: 'Enregistrement Studio • Gouttes & Pluie',
        group: 'Eau, Forêt & Éléments Naturels (Audio Studio HQ)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/rain.ogg',
        altSrc: './assets/sounds/rain.mp3',
        defaultVolume: 0.5,
        accent: '#38bdf8'
      },
      'waves': {
        id: 'waves',
        name: 'Vagues Océaniques',
        subtitle: 'Enregistrement Studio • Ressac marin',
        group: 'Eau, Forêt & Éléments Naturels (Audio Studio HQ)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/waves.ogg',
        altSrc: './assets/sounds/waves.mp3',
        defaultVolume: 0.5,
        accent: '#0ea5e9'
      },
      'river': {
        id: 'river',
        name: 'Rivière & Forêt',
        subtitle: 'Enregistrement Studio • Ruisseau',
        group: 'Eau, Forêt & Éléments Naturels (Audio Studio HQ)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/river.ogg',
        altSrc: './assets/sounds/river.mp3',
        defaultVolume: 0.46,
        accent: '#10b981'
      },
      'fire': {
        id: 'fire',
        name: 'Feu de Cheminée',
        subtitle: 'Enregistrement Studio • Bois qui crépite',
        group: 'Eau, Forêt & Éléments Naturels (Audio Studio HQ)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/fire.ogg',
        altSrc: './assets/sounds/fire.mp3',
        defaultVolume: 0.52,
        accent: '#f97316'
      },

      // =====================================================================
      // ONGLET 5 : ASMR & TRIGGERS (ENREGISTREMENTS FOLEY STUDIO HQ)
      // =====================================================================
      'asmr-tapping': {
        id: 'asmr-tapping',
        name: 'Tapping Bois & Verre',
        subtitle: 'Ongles & doigts sur bois/objets',
        group: 'Sons de Contact & Manipulation (Audio Studio HQ)',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/tapping.ogg',
        altSrc: './assets/sounds/tapping.mp3',
        defaultVolume: 0.48,
        accent: '#fbbf24'
      },
      'asmr-scratching': {
        id: 'asmr-scratching',
        name: 'Scratching Texturé',
        subtitle: 'Grattage doux bois & surfaces',
        group: 'Sons de Contact & Manipulation (Audio Studio HQ)',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/scratching.ogg',
        altSrc: './assets/sounds/scratching.mp3',
        defaultVolume: 0.42,
        accent: '#a78bfa'
      },
      'asmr-pages': {
        id: 'asmr-pages',
        name: 'Feuilletage de Livre',
        subtitle: 'Manipulation lente de papier épais',
        group: 'Sons de Contact & Manipulation (Audio Studio HQ)',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/pages.ogg',
        altSrc: './assets/sounds/pages.mp3',
        defaultVolume: 0.45,
        accent: '#fcd34d'
      },
      'asmr-plastic': {
        id: 'asmr-plastic',
        name: 'Froissement Plastique',
        subtitle: 'Emballages & cellophane froissés',
        group: 'Manipulations d’Objets & Textures Cristallines',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/plastic.ogg',
        altSrc: './assets/sounds/plastic.mp3',
        defaultVolume: 0.38,
        accent: '#f472b6'
      },
      'asmr-bubbles': {
        id: 'asmr-bubbles',
        name: 'Bulles & Effervescence',
        subtitle: 'Bulles d’eau & savon délicates',
        group: 'Manipulations d’Objets & Textures Cristallines',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/bubbles.ogg',
        altSrc: './assets/sounds/bubbles.mp3',
        defaultVolume: 0.42,
        accent: '#38bdf8'
      },
      'ice': {
        id: 'ice',
        name: 'Glace qui Craque',
        subtitle: 'Glaçons cristallins & fissures',
        group: 'Manipulations d’Objets & Textures Cristallines',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/ice.ogg',
        altSrc: './assets/sounds/ice.mp3',
        defaultVolume: 0.45,
        accent: '#67e8f9'
      },
      'snow': {
        id: 'snow',
        name: 'Neige Craquante',
        subtitle: 'Pas feutrés dans la neige fraîche',
        group: 'Manipulations d’Objets & Textures Cristallines',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/snow.ogg',
        altSrc: './assets/sounds/snow.mp3',
        defaultVolume: 0.45,
        accent: '#e2e8f0'
      }
    };

    this._initBackgroundPersistence();
  }

  getHarmonicRootFreq() {
    for (const id of this.activeNodes.keys()) {
      const def = this.catalog[id];
      if (def?.kind === 'sacred-freq' && def.freq) {
        let root = def.freq;
        while (root > 290) root *= 0.5;
        while (root < 140) root *= 2.0;
        return root;
      }
      if (id === 'tibetan-om') {
        return 136.1 * 1.5;
      }
      if (id === 'silva-alpha') {
        return 200.0;
      }
    }
    return 216.0;
  }

  async initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(24, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.04, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.25, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.userMasterVolume, this.ctx.currentTime);

      this.reverbNode = this._createLushReverbNode(3.8, 2.1);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.setValueAtTime(0.45, this.ctx.currentTime);
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Si l'OS tente de suspendre l'AudioContext lors de la mise en veille de l'écran,
      // on le relance immédiatement tant que la lecture globale est active !
      this.ctx.addEventListener('statechange', () => {
        if (
          this.isGlobalPlaying &&
          this.activeNodes.size > 0 &&
          (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')
        ) {
          this.ctx.resume().catch(() => {});
        }
      });
    }

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      await this.ctx.resume();
    }

    if (this.isGlobalPlaying && this.activeNodes.size > 0) {
      this._startBackgroundKeepAlive();
    }
  }

  setMasterVolume(volume) {
    this.userMasterVolume = Math.max(0, Math.min(1, Number(volume)));
    if (this.ctx && this.masterGain && this.isGlobalPlaying && !this.isFadingOut) {
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.08);
    }
    this.onStateChange();
  }

  _createLushReverbNode(durationSeconds = 3.8, decay = 2.1) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSeconds);
    const impulse = this.ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.18 * white) / 1.18;
        data[i] = last * Math.pow(1 - i / length, decay);
      }
    }

    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  async probeNatureFiles() {
    const loopItems = Object.values(this.catalog).filter((item) => item.kind === 'loop');
    await Promise.allSettled(
      loopItems.map(async (item) => {
        const available = await this._checkFileAvailable(item.src, item.altSrc);
        if (!available) {
          this.missingFiles.add(item.id);
        } else {
          this.missingFiles.delete(item.id);
        }
      })
    );
    this.onStateChange();
  }

  async _checkFileAvailable(primaryUrl, fallbackUrl) {
    for (const url of [primaryUrl, fallbackUrl]) {
      if (!url) continue;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && !contentType.includes('text/html')) {
          return url;
        }
      } catch (_) {}
    }
    return null;
  }

  async toggleSound(id, customVolume = null) {
    await this.initContext();
    if (this.activeNodes.has(id)) {
      this.stopSound(id);
      return false;
    } else {
      const def = this.catalog[id];
      if (!def) return false;
      const vol = customVolume !== null ? customVolume : def.defaultVolume;
      await this.startSound(id, vol);
      return true;
    }
  }

  async startSound(id, volume = 0.45) {
    await this.initContext();
    const def = this.catalog[id];
    if (!def) return;

    if (this.activeNodes.has(id)) {
      this.setSoundVolume(id, volume);
      return;
    }

    if (!this.isGlobalPlaying) {
      this.isGlobalPlaying = true;
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.25);
    }

    // Démarre immédiatement la session audio d'arrière-plan pendant l'interaction utilisateur
    this._startBackgroundKeepAlive();

    const trackGain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    trackGain.gain.cancelScheduledValues(now);
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), now + 0.4);
    trackGain.connect(this.compressor);

    let instance = null;

    if (def.kind === 'noise') {
      instance = this._createColoredNoise(def.noiseColor, trackGain);
    } else if (def.kind === 'binaural') {
      instance = this._createBinauralBeat(def.baseFreq, def.beatFreq, trackGain);
    } else if (def.kind === 'silva') {
      instance = this._createSilvaMethodSound(def.baseFreq, def.beatFreq, trackGain);
    } else if (def.kind === 'schumann') {
      instance = this._createSchumannResonance(def.carrierFreq, def.beatFreq, trackGain);
    } else if (def.kind === 'sacred-freq') {
      instance = this._createSacredFrequency(def.freq, trackGain);
    } else if (def.kind === 'ambient') {
      instance = this._createAmbientPad(trackGain);
    } else if (def.kind === 'instrument') {
      instance = this._createInstrumentGenerator(def.instrumentType, trackGain);
    } else if (def.kind === 'loop') {
      instance = await this._createNatureLoopOrFallback(def, trackGain);
    }

    if (instance) {
      this.activeNodes.set(id, {
        id,
        gainNode: trackGain,
        targetVolume: volume,
        stopFn: instance.stop,
        isFallback: Boolean(instance.isFallback)
      });
      this._updateMediaSession();
      this.onStateChange();
    }
  }

  stopSound(id, fadeSeconds = 0.3) {
    const entry = this.activeNodes.get(id);
    if (!entry || !this.ctx) return;

    this.activeNodes.delete(id);

    const now = this.ctx.currentTime;
    const gainParam = entry.gainNode.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(gainParam.value, now);
    gainParam.linearRampToValueAtTime(0.0001, now + fadeSeconds);

    setTimeout(() => {
      try {
        entry.stopFn();
        entry.gainNode.disconnect();
      } catch (_) {}
    }, Math.ceil(fadeSeconds * 1000) + 50);

    if (this.activeNodes.size === 0) {
      this.isGlobalPlaying = false;
      this._stopBackgroundKeepAlive();
    }

    this._updateMediaSession();
    this.onStateChange();
  }

  setSoundVolume(id, volume) {
    const clamped = Math.max(0, Math.min(1, Number(volume)));
    const entry = this.activeNodes.get(id);
    if (!entry || !this.ctx) return;

    entry.targetVolume = clamped;
    this._rampGain(entry.gainNode.gain, clamped, 0.12);
    this.onStateChange();
  }

  async toggleGlobalPlayPause() {
    await this.initContext();
    if (this.activeNodes.size === 0) return false;

    if (this.isGlobalPlaying) {
      this.isGlobalPlaying = false;
      this._rampGain(this.masterGain.gain, 0.0001, 0.35);
      setTimeout(() => {
        if (!this.isGlobalPlaying && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend();
          this._stopBackgroundKeepAlive();
        }
      }, 380);
    } else {
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        await this.ctx.resume();
      }
      this.isGlobalPlaying = true;
      this._startBackgroundKeepAlive();
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.35);
    }

    this._updateMediaSession();
    this.onStateChange();
    return this.isGlobalPlaying;
  }

  stopAll(fadeSeconds = 0.35) {
    const ids = Array.from(this.activeNodes.keys());
    ids.forEach((id) => this.stopSound(id, fadeSeconds));
    this.isGlobalPlaying = false;
    this.isFadingOut = false;
    if (this.ctx && this.masterGain) {
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.2);
    }
    this._stopBackgroundKeepAlive();
    this._updateMediaSession();
    this.onStateChange();
  }

  async applyMix(mixMap) {
    await this.initContext();
    const targetIds = new Set(Object.keys(mixMap));

    for (const activeId of Array.from(this.activeNodes.keys())) {
      if (!targetIds.has(activeId)) {
        this.stopSound(activeId, 0.3);
      }
    }

    for (const [id, vol] of Object.entries(mixMap)) {
      if (this.activeNodes.has(id)) {
        this.setSoundVolume(id, vol);
      } else {
        await this.startSound(id, vol);
      }
    }
  }

  getCurrentMixSnapshot() {
    const snapshot = {};
    for (const [id, entry] of this.activeNodes.entries()) {
      snapshot[id] = Number(entry.targetVolume.toFixed(2));
    }
    return snapshot;
  }

  startTimerFadeOut(durationSeconds = 30) {
    if (!this.ctx || !this.masterGain || this.isFadingOut) return;
    this.isFadingOut = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + durationSeconds);
  }

  cancelTimerFadeOut() {
    if (!this.ctx || !this.masterGain) return;
    this.isFadingOut = false;
    if (this.isGlobalPlaying) {
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.4);
    }
  }

  _rampGain(gainParam, targetValue, durationSeconds = 0.2) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(gainParam.value, now);
    gainParam.linearRampToValueAtTime(Math.max(0.0001, targetValue), now + durationSeconds);
  }

  // =========================================================================
  // 1. GÉNÉRATEURS DE BRUITS COLORÉS
  // =========================================================================

  _createColoredNoise(color, destinationNode) {
    const sampleRate = this.ctx.sampleRate;
    const bufferDuration = 6;
    const bufferSize = sampleRate * bufferDuration;
    const buffer = this.ctx.createBuffer(2, bufferSize, sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);

      if (color === 'white' || color === 'green') {
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else if (color === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      } else if (color === 'brown') {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        }
      }

      const fadeSamples = 2048;
      for (let i = 0; i < fadeSamples; i++) {
        const alpha = i / fadeSamples;
        const endIdx = bufferSize - fadeSamples + i;
        data[endIdx] = data[endIdx] * (1 - alpha) + data[i] * alpha;
      }
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    let lastNode = source;
    const extraNodes = [];

    if (color === 'brown') {
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(260, this.ctx.currentTime);
      lowpass.Q.setValueAtTime(0.7, this.ctx.currentTime);
      lastNode.connect(lowpass);
      lastNode = lowpass;
      extraNodes.push(lowpass);
    } else if (color === 'green') {
      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(500, this.ctx.currentTime);
      bandpass.Q.setValueAtTime(1.15, this.ctx.currentTime);
      lastNode.connect(bandpass);
      lastNode = bandpass;
      extraNodes.push(bandpass);
    } else if (color === 'white') {
      const shelf = this.ctx.createBiquadFilter();
      shelf.type = 'lowpass';
      shelf.frequency.setValueAtTime(11000, this.ctx.currentTime);
      lastNode.connect(shelf);
      lastNode = shelf;
      extraNodes.push(shelf);
    }

    lastNode.connect(destinationNode);
    source.start(0);

    return {
      stop: () => {
        try {
          source.stop();
          source.disconnect();
          extraNodes.forEach((n) => n.disconnect());
        } catch (_) {}
      }
    };
  }

  // =========================================================================
  // 2. MÉTHODE SILVA (10 Hz & 7.5 Hz), ONDES BINAURALES & SCHUMANN
  // =========================================================================

  /**
   * Générateur spécifique de la Méthode Silva (José Silva) :
   * Combine :
   * 1. Le battement binaural stéréo (200 Hz gauche / 210 Hz droite pour 10 Hz Alpha)
   * 2. La pulsation isochrone douce caractéristique du "Son Alpha Silva" (modulation d'amplitude
   *    rythmique feutrée à 10 Hz ou 7.5 Hz sur une onde chaude à 100 Hz, efficace même sans casque !)
   */
  _createSilvaMethodSound(baseFreq, beatFreq, destinationNode) {
    const now = this.ctx.currentTime;

    // 1. Couche Binaurale Stéréo
    const oscLeft = this.ctx.createOscillator();
    const panLeft = this.ctx.createStereoPanner();
    oscLeft.type = 'sine';
    oscLeft.frequency.setValueAtTime(baseFreq, now);
    panLeft.pan.setValueAtTime(-1, now);

    const oscRight = this.ctx.createOscillator();
    const panRight = this.ctx.createStereoPanner();
    oscRight.type = 'sine';
    oscRight.frequency.setValueAtTime(baseFreq + beatFreq, now);
    panRight.pan.setValueAtTime(1, now);

    // 2. Couche Isochrone Douce "Silva" (pulsation rythmique veloutée à beatFreq Hz)
    const isoCarrier = this.ctx.createOscillator();
    const isoFilter = this.ctx.createBiquadFilter();
    const isoGain = this.ctx.createGain();
    const isoPulseLfo = this.ctx.createOscillator();
    const isoPulseDepth = this.ctx.createGain();

    isoCarrier.type = 'triangle';
    isoCarrier.frequency.setValueAtTime(baseFreq * 0.5, now); // Sous-octave chaude (100 Hz ou 90 Hz)

    isoFilter.type = 'lowpass';
    isoFilter.frequency.setValueAtTime(240, now);

    isoGain.gain.setValueAtTime(0.18, now);

    isoPulseLfo.type = 'sine';
    isoPulseLfo.frequency.setValueAtTime(beatFreq, now); // Pulsation exacte à 10 Hz ou 7.5 Hz
    isoPulseDepth.gain.setValueAtTime(0.12, now);

    isoPulseLfo.connect(isoPulseDepth);
    isoPulseDepth.connect(isoGain.gain);

    isoCarrier.connect(isoFilter);
    isoFilter.connect(isoGain);

    const trim = this.ctx.createGain();
    trim.gain.setValueAtTime(0.45, now);

    oscLeft.connect(panLeft);
    panLeft.connect(trim);
    oscRight.connect(panRight);
    panRight.connect(trim);
    isoGain.connect(trim);

    trim.connect(destinationNode);

    oscLeft.start(now);
    oscRight.start(now);
    isoCarrier.start(now);
    isoPulseLfo.start(now);

    return {
      stop: () => {
        try {
          oscLeft.stop();
          oscRight.stop();
          isoCarrier.stop();
          isoPulseLfo.stop();
          oscLeft.disconnect();
          oscRight.disconnect();
          isoCarrier.disconnect();
          isoPulseLfo.disconnect();
          trim.disconnect();
        } catch (_) {}
      }
    };
  }

  _createBinauralBeat(baseFreq, beatFreq, destinationNode) {
    const now = this.ctx.currentTime;

    const oscLeft = this.ctx.createOscillator();
    const panLeft = this.ctx.createStereoPanner();
    oscLeft.type = 'sine';
    oscLeft.frequency.setValueAtTime(baseFreq, now);
    panLeft.pan.setValueAtTime(-1, now);

    const oscRight = this.ctx.createOscillator();
    const panRight = this.ctx.createStereoPanner();
    oscRight.type = 'sine';
    oscRight.frequency.setValueAtTime(baseFreq + beatFreq, now);
    panRight.pan.setValueAtTime(1, now);

    const binauralTrim = this.ctx.createGain();
    binauralTrim.gain.setValueAtTime(0.45, now);

    oscLeft.connect(panLeft);
    panLeft.connect(binauralTrim);
    oscRight.connect(panRight);
    panRight.connect(binauralTrim);
    binauralTrim.connect(destinationNode);

    oscLeft.start(now);
    oscRight.start(now);

    return {
      stop: () => {
        try {
          oscLeft.stop();
          oscRight.stop();
          oscLeft.disconnect();
          oscRight.disconnect();
          panLeft.disconnect();
          panRight.disconnect();
          binauralTrim.disconnect();
        } catch (_) {}
      }
    };
  }

  _createSchumannResonance(carrierFreq, beatFreq, destinationNode) {
    const now = this.ctx.currentTime;

    const oscL = this.ctx.createOscillator();
    const panL = this.ctx.createStereoPanner();
    oscL.type = 'sine';
    oscL.frequency.setValueAtTime(carrierFreq, now);
    panL.pan.setValueAtTime(-1, now);

    const oscR = this.ctx.createOscillator();
    const panR = this.ctx.createStereoPanner();
    oscR.type = 'sine';
    oscR.frequency.setValueAtTime(carrierFreq + beatFreq, now);
    panR.pan.setValueAtTime(1, now);

    const oscHarm = this.ctx.createOscillator();
    const harmGain = this.ctx.createGain();
    oscHarm.type = 'sine';
    oscHarm.frequency.setValueAtTime(carrierFreq * 2, now);
    harmGain.gain.setValueAtTime(0.18, now);

    const pulseLfo = this.ctx.createOscillator();
    const pulseDepth = this.ctx.createGain();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.setValueAtTime(beatFreq, now);
    pulseDepth.gain.setValueAtTime(0.06, now);
    pulseLfo.connect(pulseDepth);
    pulseDepth.connect(harmGain.gain);

    const trim = this.ctx.createGain();
    trim.gain.setValueAtTime(0.5, now);

    oscL.connect(panL);
    panL.connect(trim);
    oscR.connect(panR);
    panR.connect(trim);
    oscHarm.connect(harmGain);
    harmGain.connect(trim);
    trim.connect(destinationNode);

    oscL.start(now);
    oscR.start(now);
    oscHarm.start(now);
    pulseLfo.start(now);

    return {
      stop: () => {
        try {
          oscL.stop();
          oscR.stop();
          oscHarm.stop();
          pulseLfo.stop();
          oscL.disconnect();
          oscR.disconnect();
          oscHarm.disconnect();
          pulseLfo.disconnect();
          trim.disconnect();
        } catch (_) {}
      }
    };
  }

  // =========================================================================
  // 3. LES 9 FRÉQUENCES SACRÉES (SOLFEGGIO) & 432 Hz
  // =========================================================================

  _createSacredFrequency(freq, destinationNode) {
    const now = this.ctx.currentTime;

    const oscCenter = this.ctx.createOscillator();
    oscCenter.type = 'sine';
    oscCenter.frequency.setValueAtTime(freq, now);

    const oscSub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq / 2, now);
    subGain.gain.setValueAtTime(0.18, now);

    const lfo = this.ctx.createOscillator();
    const lfoDepth = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.07, now);
    lfoDepth.gain.setValueAtTime(0.07, now);

    const mainGain = this.ctx.createGain();
    const freqAttenuation = freq > 600 ? 0.24 : 0.34;
    mainGain.gain.setValueAtTime(freqAttenuation, now);

    lfo.connect(lfoDepth);
    lfoDepth.connect(mainGain.gain);

    oscCenter.connect(mainGain);
    oscSub.connect(subGain);
    subGain.connect(mainGain);

    mainGain.connect(destinationNode);
    if (this.reverbNode) {
      mainGain.connect(this.reverbNode);
    }

    oscCenter.start(now);
    oscSub.start(now);
    lfo.start(now);

    return {
      stop: () => {
        try {
          oscCenter.stop();
          oscSub.stop();
          lfo.stop();
          oscCenter.disconnect();
          oscSub.disconnect();
          lfo.disconnect();
          mainGain.disconnect();
        } catch (_) {}
      }
    };
  }

  // =========================================================================
  // 4. FONDS MUSICAUX ÉVOLUTIFS, CHANT OM DIPHONIQUE & INSTRUMENTS
  // =========================================================================

  _createInstrumentGenerator(instrumentType, destinationNode) {
    switch (instrumentType) {
      case 'music-odyssey':
        return this._createMusicalOdyssey(destinationNode);
      case 'music-harp':
        return this._createCelestialHarpMusic(destinationNode);
      case 'music-strings':
        return this._createWarmStringsMusic(destinationNode);
      case 'music-rhodes':
        return this._createChillRhodesMusic(destinationNode);
      case 'music-kyoto':
        return this._createKyotoGardenMusic(destinationNode);
      case 'tibetan-om':
        return this._createTibetanOmChant(destinationNode);
      case 'tibetan-bowls':
        return this._createTibetanBowls(destinationNode);
      case 'crystal-bowls':
        return this._createCrystalBowls(destinationNode);
      case 'therapeutic-gong':
        return this._createTherapeuticGong(destinationNode);
      case 'handpan':
        return this._createHandpanGenerator(destinationNode);
      case 'ambient-piano':
        return this._createAmbientPianoGenerator(destinationNode);
      case 'ethereal-choir':
        return this._createEtherealChoir(destinationNode);
      case 'drone-pad':
        return this._createDeepDronePad(destinationNode);
      default:
        return this._createAmbientPad(destinationNode);
    }
  }

  _createMusicalOdyssey(destinationNode) {
    let active = true;
    let timer = null;
    let stepIndex = 0;
    const activeOscs = new Set();

    const chordProgression = [
      [0.5, 1.0, 1.25, 1.5, 1.875],
      [0.416, 0.833, 1.0, 1.25, 1.5],
      [0.666, 1.0, 1.333, 1.666, 2.0],
      [0.75, 1.125, 1.5, 1.6875, 2.25]
    ];

    const playChordStep = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const ratios = chordProgression[stepIndex % chordProgression.length];
      stepIndex++;

      const chordDur = 8.5;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.linearRampToValueAtTime(920, now + chordDur * 0.45);
      filter.frequency.linearRampToValueAtTime(360, now + chordDur);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32, now + 2.8);
      env.gain.setValueAtTime(0.32, now + chordDur - 2.8);
      env.gain.linearRampToValueAtTime(0.0001, now + chordDur);

      ratios.forEach((ratio, idx) => {
        const osc = this.ctx.createOscillator();
        const pan = this.ctx.createStereoPanner();
        osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(root * ratio, now);
        osc.detune.setValueAtTime((idx - 2) * 4.5, now);
        pan.pan.setValueAtTime((idx - 2) * 0.35, now);

        const noteGain = this.ctx.createGain();
        noteGain.gain.setValueAtTime(idx === 0 ? 0.35 : 0.16, now);

        osc.connect(noteGain);
        noteGain.connect(pan);
        pan.connect(filter);

        osc.start(now);
        osc.stop(now + chordDur + 0.1);
        activeOscs.add(osc);
        osc.onended = () => activeOscs.delete(osc);
      });

      filter.connect(env);
      env.connect(destinationNode);
      if (this.reverbNode) env.connect(this.reverbNode);

      timer = setTimeout(playChordStep, 6200);
    };

    playChordStep();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createCelestialHarpMusic(destinationNode) {
    let active = true;
    let timer = null;
    let noteIdx = 0;
    const activeOscs = new Set();

    const harpRatios = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0, 2.25, 2.5, 2.0, 1.6667, 1.5, 1.25];

    const pluckString = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const ratio =
        Math.random() < 0.72
          ? harpRatios[noteIdx++ % harpRatios.length]
          : harpRatios[Math.floor(Math.random() * harpRatios.length)];

      const freq = root * ratio;
      const dur = 3.8;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.08, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 3.5, now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.1, now + dur);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      pan.pan.setValueAtTime(Math.sin(noteIdx * 0.7) * 0.65, now);

      osc1.connect(filter);
      osc2.connect(overtoneGain);
      overtoneGain.connect(filter);
      filter.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.05);
      osc2.stop(now + dur + 0.05);
      activeOscs.add(osc1);
      activeOscs.add(osc2);

      const nextMs = [420, 420, 630, 840, 1260][Math.floor(Math.random() * 5)];
      timer = setTimeout(pluckString, nextMs);
    };

    pluckString();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createWarmStringsMusic(destinationNode) {
    let active = true;
    let timer = null;
    let chordStep = 0;
    const activeOscs = new Set();

    const celloChords = [
      [0.5, 0.75, 1.0, 1.25],
      [0.4167, 0.625, 0.8333, 1.25],
      [0.3333, 0.6667, 1.0, 1.3333],
      [0.375, 0.75, 1.125, 1.5]
    ];

    const bowStrings = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const notes = celloChords[chordStep++ % celloChords.length];
      const dur = 9.0;

      const bodyFilter = this.ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(540, now);
      bodyFilter.Q.setValueAtTime(1.1, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.34, now + 3.2);
      env.gain.setValueAtTime(0.34, now + dur - 3.0);
      env.gain.linearRampToValueAtTime(0.0001, now + dur);

      const vibrato = this.ctx.createOscillator();
      const vibDepth = this.ctx.createGain();
      vibrato.frequency.setValueAtTime(4.8, now);
      vibDepth.gain.setValueAtTime(1.8, now);
      vibrato.connect(vibDepth);
      vibrato.start(now);
      vibrato.stop(now + dur + 0.1);
      activeOscs.add(vibrato);

      notes.forEach((mult) => {
        [-5, +5].forEach((det) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(root * mult, now);
          osc.detune.setValueAtTime(det, now);
          vibDepth.connect(osc.frequency);

          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.11, now);
          osc.connect(g);
          g.connect(bodyFilter);
          osc.start(now);
          osc.stop(now + dur + 0.1);
          activeOscs.add(osc);
          osc.onended = () => activeOscs.delete(osc);
        });
      });

      bodyFilter.connect(env);
      env.connect(destinationNode);
      if (this.reverbNode) env.connect(this.reverbNode);

      timer = setTimeout(bowStrings, 6500);
    };

    bowStrings();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createChillRhodesMusic(destinationNode) {
    let active = true;
    let timer = null;
    let step = 0;
    const activeOscs = new Set();

    const jazzVoicings = [
      [0.5, 1.0, 1.25, 1.5, 1.875],
      [0.5625, 1.125, 1.333, 1.666, 2],
      [0.4167, 0.833, 1.0, 1.25, 1.5],
      [0.6667, 1.0, 1.333, 1.666, 1.875]
    ];

    const playRhodesChord = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const chord = jazzVoicings[step++ % jazzVoicings.length];
      const dur = 5.4;

      chord.forEach((mult, idx) => {
        const startOffset = idx * 0.055;
        const t = now + startOffset;
        const freq = root * mult;

        const oscFund = this.ctx.createOscillator();
        const oscTine = this.ctx.createOscillator();
        const tineGain = this.ctx.createGain();
        const noteEnv = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        oscFund.type = 'sine';
        oscFund.frequency.setValueAtTime(freq, t);

        oscTine.type = 'sine';
        oscTine.frequency.setValueAtTime(freq * 4, t);
        tineGain.gain.setValueAtTime(0.035, t);
        tineGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

        noteEnv.gain.setValueAtTime(0.0001, t);
        noteEnv.gain.linearRampToValueAtTime(0.14, t + 0.025);
        noteEnv.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        pan.pan.setValueAtTime((idx - 2) * 0.3, t);

        oscFund.connect(noteEnv);
        oscTine.connect(tineGain);
        tineGain.connect(noteEnv);
        noteEnv.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        oscFund.start(t);
        oscTine.start(t);
        oscFund.stop(t + dur + 0.05);
        oscTine.stop(t + dur + 0.05);
        activeOscs.add(oscFund);
        activeOscs.add(oscTine);
      });

      timer = setTimeout(playRhodesChord, 4400);
    };

    playRhodesChord();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createKyotoGardenMusic(destinationNode) {
    let active = true;
    let timer = null;
    const activeOscs = new Set();

    const hirajoshi = [1.0, 1.125, 1.2, 1.5, 1.6, 2.0, 2.25, 2.4];

    const playKyotoPhrase = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const ratio = hirajoshi[Math.floor(Math.random() * hirajoshi.length)];
      const freq = root * ratio;

      const kotoOsc = this.ctx.createOscillator();
      const kotoFilter = this.ctx.createBiquadFilter();
      const kotoEnv = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      kotoOsc.type = 'sawtooth';
      kotoOsc.frequency.setValueAtTime(freq * 1.008, now);
      kotoOsc.frequency.exponentialRampToValueAtTime(freq, now + 0.05);

      kotoFilter.type = 'lowpass';
      kotoFilter.frequency.setValueAtTime(freq * 4, now);
      kotoFilter.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 2.6);

      kotoEnv.gain.setValueAtTime(0.0001, now);
      kotoEnv.gain.linearRampToValueAtTime(0.2, now + 0.012);
      kotoEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.8, now);

      kotoOsc.connect(kotoFilter);
      kotoFilter.connect(kotoEnv);
      kotoEnv.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      kotoOsc.start(now);
      kotoOsc.stop(now + 2.9);
      activeOscs.add(kotoOsc);

      if (Math.random() < 0.38) {
        const fluteDur = 4.2;
        const fluteOsc = this.ctx.createOscillator();
        const fluteEnv = this.ctx.createGain();
        fluteOsc.type = 'sine';
        const fluteFreq = root * hirajoshi[Math.floor(Math.random() * 5)] * 2;
        fluteOsc.frequency.setValueAtTime(fluteFreq * 0.985, now + 0.3);
        fluteOsc.frequency.linearRampToValueAtTime(fluteFreq, now + 0.8);

        fluteEnv.gain.setValueAtTime(0.0001, now + 0.3);
        fluteEnv.gain.linearRampToValueAtTime(0.14, now + 1.4);
        fluteEnv.gain.exponentialRampToValueAtTime(0.0001, now + fluteDur);

        fluteOsc.connect(fluteEnv);
        fluteEnv.connect(destinationNode);
        if (this.reverbNode) fluteEnv.connect(this.reverbNode);

        fluteOsc.start(now + 0.3);
        fluteOsc.stop(now + fluteDur + 0.1);
        activeOscs.add(fluteOsc);
      }

      timer = setTimeout(playKyotoPhrase, 900 + Math.random() * 1400);
    };

    playKyotoPhrase();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createTibetanOmChant(destinationNode) {
    const now = this.ctx.currentTime;
    const baseOm = 136.1;

    const voices = [
      { freq: baseOm * 0.5, type: 'sawtooth', detune: -3, pan: -0.4, gain: 0.32 },
      { freq: baseOm * 0.5, type: 'triangle', detune: +3, pan: 0.4, gain: 0.26 },
      { freq: baseOm, type: 'sawtooth', detune: -5, pan: -0.25, gain: 0.34 },
      { freq: baseOm, type: 'sawtooth', detune: +4, pan: 0.25, gain: 0.34 },
      { freq: baseOm * 1.5, type: 'triangle', detune: +1, pan: 0.0, gain: 0.14 }
    ];

    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(410, now);
    formant1.Q.setValueAtTime(4.5, now);

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(760, now);
    formant2.Q.setValueAtTime(5.5, now);

    const overtoneFilter = this.ctx.createBiquadFilter();
    overtoneFilter.type = 'bandpass';
    overtoneFilter.frequency.setValueAtTime(680.5, now);
    overtoneFilter.Q.setValueAtTime(12.0, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);

    const chestFilter = this.ctx.createBiquadFilter();
    chestFilter.type = 'lowpass';
    chestFilter.frequency.setValueAtTime(260, now);

    const breathLfo = this.ctx.createOscillator();
    const lfoToF1 = this.ctx.createGain();
    const lfoToF2 = this.ctx.createGain();
    const lfoToOvertone = this.ctx.createGain();
    breathLfo.type = 'sine';
    breathLfo.frequency.setValueAtTime(0.08, now);
    lfoToF1.gain.setValueAtTime(115, now);
    lfoToF2.gain.setValueAtTime(230, now);
    lfoToOvertone.gain.setValueAtTime(136.1, now);

    breathLfo.connect(lfoToF1);
    lfoToF1.connect(formant1.frequency);
    breathLfo.connect(lfoToF2);
    lfoToF2.connect(formant2.frequency);
    breathLfo.connect(lfoToOvertone);
    lfoToOvertone.connect(overtoneFilter.frequency);

    const sumBus = this.ctx.createGain();
    sumBus.gain.setValueAtTime(0.78, now);

    const oscList = [];
    voices.forEach((v) => {
      const osc = this.ctx.createOscillator();
      const vGain = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();

      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, now);
      osc.detune.setValueAtTime(v.detune, now);
      vGain.gain.setValueAtTime(v.gain, now);
      panner.pan.setValueAtTime(v.pan, now);

      osc.connect(vGain);
      vGain.connect(panner);
      panner.connect(formant1);
      panner.connect(formant2);
      panner.connect(overtoneFilter);
      panner.connect(chestFilter);

      osc.start(now);
      oscList.push(osc);
    });

    formant1.connect(sumBus);
    formant2.connect(sumBus);
    overtoneFilter.connect(overtoneGain);
    overtoneGain.connect(sumBus);
    chestFilter.connect(sumBus);

    sumBus.connect(destinationNode);
    if (this.reverbNode) {
      sumBus.connect(this.reverbNode);
    }

    breathLfo.start(now);

    return {
      stop: () => {
        try {
          breathLfo.stop();
          breathLfo.disconnect();
          oscList.forEach((o) => {
            o.stop();
            o.disconnect();
          });
          sumBus.disconnect();
        } catch (_) {}
      }
    };
  }

  _createTibetanBowls(destinationNode) {
    let active = true;
    let timer = null;
    const activeOscs = new Set();
    const now = this.ctx.currentTime;

    const rimOsc1 = this.ctx.createOscillator();
    const rimOsc2 = this.ctx.createOscillator();
    const rimGain = this.ctx.createGain();
    const rimPan = this.ctx.createStereoPanner();
    const rimLfo = this.ctx.createOscillator();
    const rimLfoDepth = this.ctx.createGain();

    rimOsc1.type = 'sine';
    rimOsc2.type = 'sine';
    rimOsc1.frequency.setValueAtTime(272.2, now);
    rimOsc2.frequency.setValueAtTime(273.1, now);

    rimGain.gain.setValueAtTime(0.11, now);
    rimLfo.frequency.setValueAtTime(0.22, now);
    rimLfoDepth.gain.setValueAtTime(0.65, now);
    rimLfo.connect(rimLfoDepth);
    rimLfoDepth.connect(rimPan.pan);

    rimOsc1.connect(rimGain);
    rimOsc2.connect(rimGain);
    rimGain.connect(rimPan);
    rimPan.connect(destinationNode);
    if (this.reverbNode) rimPan.connect(this.reverbNode);

    rimOsc1.start(now);
    rimOsc2.start(now);
    rimLfo.start(now);
    activeOscs.add(rimOsc1);
    activeOscs.add(rimOsc2);
    activeOscs.add(rimLfo);

    const bowlRoots = [136.1, 174.0, 204.15, 272.2];

    const strikeBowl = () => {
      if (!active || !this.ctx) return;
      const t = this.ctx.currentTime;
      const root = bowlRoots[Math.floor(Math.random() * bowlRoots.length)];
      const partials = [
        { ratio: 1.0, amp: 0.34, dur: 10.5 },
        { ratio: 2.71, amp: 0.15, dur: 7.0 },
        { ratio: 5.15, amp: 0.05, dur: 4.2 }
      ];

      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime((Math.random() - 0.5) * 0.9, t);
      panner.connect(destinationNode);
      if (this.reverbNode) panner.connect(this.reverbNode);

      partials.forEach((p) => {
        [0, 1.3].forEach((beatOffset) => {
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(root * p.ratio + beatOffset, t);

          env.gain.setValueAtTime(0.0001, t);
          env.gain.linearRampToValueAtTime(p.amp * 0.5, t + 0.06);
          env.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

          osc.connect(env);
          env.connect(panner);
          osc.start(t);
          osc.stop(t + p.dur + 0.1);
          activeOscs.add(osc);
          osc.onended = () => activeOscs.delete(osc);
        });
      });

      timer = setTimeout(strikeBowl, 4600 + Math.random() * 3400);
    };

    strikeBowl();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
        activeOscs.clear();
      }
    };
  }

  _createCrystalBowls(destinationNode) {
    let active = true;
    let timer = null;
    const activeOscs = new Set();

    const singCrystal = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const ratios = [1.0, 1.25, 1.3333, 1.5, 2.0];
      const freq = root * ratios[Math.floor(Math.random() * ratios.length)];
      const dur = 8.5;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const octGain = this.ctx.createGain();
      octGain.gain.setValueAtTime(0.08, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28, now + 2.4);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.8, now);

      osc1.connect(env);
      osc2.connect(octGain);
      octGain.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.1);
      osc2.stop(now + dur + 0.1);

      activeOscs.add(osc1);
      activeOscs.add(osc2);

      timer = setTimeout(singCrystal, 4200 + Math.random() * 2600);
    };

    singCrystal();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
        activeOscs.clear();
      }
    };
  }

  _createTherapeuticGong(destinationNode) {
    let active = true;
    let timer = null;
    const nodes = new Set();

    const triggerGong = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const base = Math.random() > 0.4 ? 68.05 : 87.0;
      const ratios = [1, 1.36, 1.5, 2.0, 2.78, 3.52];

      ratios.forEach((r, idx) => {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(base * r, now);

        const peak = 0.26 / (idx + 1);
        const dur = 11.0 - idx * 1.1;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + 0.35 + idx * 0.18);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(env);
        env.connect(destinationNode);
        if (this.reverbNode) env.connect(this.reverbNode);

        osc.start(now);
        osc.stop(now + dur + 0.1);
        nodes.add(osc);
        osc.onended = () => nodes.delete(osc);
      });

      const washDur = 7.5;
      const bufSize = Math.floor(this.ctx.sampleRate * washDur);
      const washBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = washBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const washSrc = this.ctx.createBufferSource();
      washSrc.buffer = washBuf;

      const washFilter = this.ctx.createBiquadFilter();
      washFilter.type = 'bandpass';
      washFilter.frequency.setValueAtTime(280, now);
      washFilter.frequency.exponentialRampToValueAtTime(880, now + 1.8);
      washFilter.frequency.exponentialRampToValueAtTime(240, now + washDur);
      washFilter.Q.setValueAtTime(2.6, now);

      const washEnv = this.ctx.createGain();
      washEnv.gain.setValueAtTime(0.0001, now);
      washEnv.gain.linearRampToValueAtTime(0.075, now + 1.6);
      washEnv.gain.exponentialRampToValueAtTime(0.0001, now + washDur);

      washSrc.connect(washFilter);
      washFilter.connect(washEnv);
      washEnv.connect(destinationNode);
      if (this.reverbNode) washEnv.connect(this.reverbNode);

      washSrc.start(now);
      nodes.add(washSrc);

      timer = setTimeout(triggerGong, 7800 + Math.random() * 3800);
    };

    triggerGong();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        nodes.forEach((n) => {
          try {
            n.stop();
            n.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createHandpanGenerator(destinationNode) {
    let active = true;
    let timer = null;
    const activeOscs = new Set();
    const scaleRatios = [0.6667, 1.0, 1.0667, 1.2, 1.3333, 1.5, 1.6, 2.0];

    const playHandpanNote = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const freq = root * scaleRatios[Math.floor(Math.random() * scaleRatios.length)];

      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.7, now);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      const harmonics = [
        { mult: 1, amp: 0.28, decay: 3.2 },
        { mult: 2, amp: 0.14, decay: 1.8 },
        { mult: 3, amp: 0.06, decay: 0.7 }
      ];

      harmonics.forEach((h) => {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * h.mult * 1.006, now);
        osc.frequency.exponentialRampToValueAtTime(freq * h.mult, now + 0.045);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(h.amp, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, now + h.decay);

        osc.connect(env);
        env.connect(pan);
        osc.start(now);
        osc.stop(now + h.decay + 0.05);
        activeOscs.add(osc);
        osc.onended = () => activeOscs.delete(osc);
      });

      const nextDelay = [650, 950, 1300, 1900, 2400][Math.floor(Math.random() * 5)];
      timer = setTimeout(playHandpanNote, nextDelay);
    };

    playHandpanNote();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createAmbientPianoGenerator(destinationNode) {
    let active = true;
    let timer = null;
    const activeOscs = new Set();
    const scaleRatios = [0.75, 1.0, 1.125, 1.25, 1.3333, 1.5, 1.6667, 2.0];

    const playSoftKey = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const freq = root * scaleRatios[Math.floor(Math.random() * scaleRatios.length)];
      const dur = 5.2;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + dur);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.26, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.6, now);

      [-1.5, +1.5].forEach((det) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(det, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.1);
        activeOscs.add(osc);
        osc.onended = () => activeOscs.delete(osc);
      });

      filter.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      const nextDelay = 1800 + Math.random() * 2600;
      timer = setTimeout(playSoftKey, nextDelay);
    };

    playSoftKey();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        activeOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch (_) {}
        });
      }
    };
  }

  _createEtherealChoir(destinationNode) {
    const now = this.ctx.currentTime;
    const root = this.getHarmonicRootFreq();
    const choirFreqs = [root * 0.75, root, root * 1.25, root * 1.5];
    const oscList = [];

    const formantA = this.ctx.createBiquadFilter();
    formantA.type = 'bandpass';
    formantA.frequency.setValueAtTime(720, now);
    formantA.Q.setValueAtTime(2.8, now);

    const formantB = this.ctx.createBiquadFilter();
    formantB.type = 'bandpass';
    formantB.frequency.setValueAtTime(1150, now);
    formantB.Q.setValueAtTime(3.2, now);

    const lowWarmth = this.ctx.createBiquadFilter();
    lowWarmth.type = 'lowpass';
    lowWarmth.frequency.setValueAtTime(480, now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, now);
    lfoGain.gain.setValueAtTime(180, now);
    lfo.connect(lfoGain);
    lfoGain.connect(formantA.frequency);

    const outBus = this.ctx.createGain();
    outBus.gain.setValueAtTime(0.001, now);
    outBus.gain.linearRampToValueAtTime(0.55, now + 3.0);

    choirFreqs.forEach((f, idx) => {
      [-7, +7].forEach((det) => {
        const osc = this.ctx.createOscillator();
        const pan = this.ctx.createStereoPanner();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(det + idx * 2, now);
        pan.pan.setValueAtTime((idx - 1.5) * 0.4, now);

        osc.connect(pan);
        pan.connect(formantA);
        pan.connect(formantB);
        pan.connect(lowWarmth);
        osc.start(now);
        oscList.push(osc);
      });
    });

    formantA.connect(outBus);
    formantB.connect(outBus);
    lowWarmth.connect(outBus);

    outBus.connect(destinationNode);
    if (this.reverbNode) outBus.connect(this.reverbNode);
    lfo.start(now);

    return {
      stop: () => {
        try {
          lfo.stop();
          lfo.disconnect();
          oscList.forEach((o) => {
            o.stop();
            o.disconnect();
          });
          outBus.disconnect();
        } catch (_) {}
      }
    };
  }

  _createDeepDronePad(destinationNode) {
    const now = this.ctx.currentTime;
    const root = this.getHarmonicRootFreq() * 0.5;
    const droneFreqs = [root, root * 1.5, root * 2.0, root * 3.0];
    const oscs = [];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.Q.setValueAtTime(1.2, now);

    const lfo = this.ctx.createOscillator();
    const lfoDepth = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.05, now);
    lfoDepth.gain.setValueAtTime(140, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);

    const outGain = this.ctx.createGain();
    outGain.gain.setValueAtTime(0.001, now);
    outGain.gain.linearRampToValueAtTime(0.5, now + 3.5);

    droneFreqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 1.5) * 5, now);
      osc.connect(filter);
      osc.start(now);
      oscs.push(osc);
    });

    filter.connect(outGain);
    outGain.connect(destinationNode);
    if (this.reverbNode) outGain.connect(this.reverbNode);
    lfo.start(now);

    return {
      stop: () => {
        try {
          lfo.stop();
          lfo.disconnect();
          oscs.forEach((o) => {
            o.stop();
            o.disconnect();
          });
          filter.disconnect();
          outGain.disconnect();
        } catch (_) {}
      }
    };
  }

  _createAmbientPad(destinationNode) {
    const now = this.ctx.currentTime;
    const root = this.getHarmonicRootFreq();
    const chordFreqs = [root, root * 1.5, root * 1.875];
    const oscTypes = ['triangle', 'sine', 'triangle'];
    const detunes = [-6, 0, +7];
    const pans = [-0.45, 0.0, 0.45];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(1.4, now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.08, now);
    lfoGain.gain.setValueAtTime(320, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const padEnvelope = this.ctx.createGain();
    padEnvelope.gain.setValueAtTime(0.001, now);
    padEnvelope.gain.linearRampToValueAtTime(0.55, now + 3.5);

    const oscillators = [];
    const panners = [];

    chordFreqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const panner = this.ctx.createStereoPanner();

      osc.type = oscTypes[idx];
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detunes[idx], now);
      panner.pan.setValueAtTime(pans[idx], now);

      osc.connect(panner);
      panner.connect(filter);

      osc.start(now);
      oscillators.push(osc);
      panners.push(panner);
    });

    filter.connect(padEnvelope);
    padEnvelope.connect(destinationNode);
    lfo.start(now);

    return {
      stop: () => {
        try {
          lfo.stop();
          lfo.disconnect();
          lfoGain.disconnect();
          oscillators.forEach((o) => {
            o.stop();
            o.disconnect();
          });
          panners.forEach((p) => p.disconnect());
          filter.disconnect();
          padEnvelope.disconnect();
        } catch (_) {}
      }
    };
  }

  // =========================================================================
  // 5. LECTEUR DE BOUCLES STUDIO HQ (Seamless Crossfade + Fallback Procédural)
  // =========================================================================

  async _createNatureLoopOrFallback(def, destinationNode) {
    if (this.decodedBuffers.has(def.id)) {
      return this._startSeamlessBufferLoop(this.decodedBuffers.get(def.id), destinationNode);
    }

    if (!this.missingFiles.has(def.id)) {
      const validUrl = await this._checkFileAvailable(def.src, def.altSrc);
      if (validUrl) {
        try {
          const response = await fetch(validUrl);
          const arrayBuffer = await response.arrayBuffer();
          const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
          this.decodedBuffers.set(def.id, audioBuffer);
          this.missingFiles.delete(def.id);
          return this._startSeamlessBufferLoop(audioBuffer, destinationNode);
        } catch (_) {
          this.missingFiles.add(def.id);
        }
      } else {
        this.missingFiles.add(def.id);
      }
    }

    const fallbackInstance = this._createColoredNoise(def.id === 'fire' ? 'brown' : 'pink', destinationNode);
    return {
      ...fallbackInstance,
      isFallback: true
    };
  }

  _startSeamlessBufferLoop(audioBuffer, destinationNode) {
    let isStopped = false;
    const activeSources = new Set();
    let timerId = null;

    const duration = audioBuffer.duration;
    const crossfade = Math.min(1.8, duration * 0.22);
    const interval = Math.max(0.4, duration - crossfade);

    const scheduleIteration = (startTime) => {
      if (isStopped || !this.ctx) return;

      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = audioBuffer;

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(1.0, startTime + crossfade);
      gain.gain.setValueAtTime(1.0, startTime + duration - crossfade);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + duration);

      source.connect(gain);
      gain.connect(destinationNode);
      source.start(startTime);
      source.stop(startTime + duration + 0.05);

      const record = { source, gain };
      activeSources.add(record);
      source.onended = () => {
        try {
          source.disconnect();
          gain.disconnect();
        } catch (_) {}
        activeSources.delete(record);
      };

      const nextStart = startTime + interval;
      const delayMs = Math.max(80, (nextStart - this.ctx.currentTime - 0.3) * 1000);
      timerId = setTimeout(() => scheduleIteration(nextStart), delayMs);
    };

    scheduleIteration(this.ctx.currentTime);

    return {
      isFallback: false,
      stop: () => {
        isStopped = true;
        if (timerId) clearTimeout(timerId);
        activeSources.forEach(({ source, gain }) => {
          try {
            source.stop();
            source.disconnect();
            gain.disconnect();
          } catch (_) {}
        });
        activeSources.clear();
      }
    };
  }

  // =========================================================================
  // 6. ARCHITECTURE LECTURE ÉCRAN ÉTEINT / VEILLE SUR iOS & ANDROID
  // =========================================================================

  /**
   * Génère un vrai fichier WAV PCM 16-bit de 10 secondes contenant un souffle thermique
   * quasi-inaudible (-52 dB) mais NON-NUL.
   * Pourquoi ? Sur iOS et Android, un fichier <audio> de 0.01s ou contenant des zéros purs
   * est détecté comme "silence numérique" et l'OS coupe le moteur Web Audio dès que l'écran
   * se verrouille. Un vrai flux de 10s non-nul maintient le démon audio matériel actif !
   */
  _initBackgroundPersistence() {
    const sampleRate = 8000;
    const seconds = 10;
    const numSamples = sampleRate * seconds;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    // Onde sub-audible très douce + dither thermique non-nul pour tromper le "silence detector" mobile
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const carrier = Math.sin(2 * Math.PI * 68.05 * t) * 18 + (Math.random() * 6 - 3);
      view.setInt16(44 + i * 2, Math.round(carrier), true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    const wavUrl = URL.createObjectURL(blob);

    const audio = document.createElement('audio');
    audio.src = wavUrl;
    audio.loop = true;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.volume = 0.08;
    this.keepAliveAudio = audio;

    // Écouteur de visibilité : si l'utilisateur verrouille son téléphone ou change d'app,
    // on force immédiatement la reprise de l'AudioContext et du flux porteur
    document.addEventListener('visibilitychange', () => {
      if (this.isGlobalPlaying && this.activeNodes.size > 0) {
        if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
          this.ctx.resume().catch(() => {});
        }
        if (this.keepAliveAudio && this.keepAliveAudio.paused) {
          this.keepAliveAudio.play().catch(() => {});
        }
        if (document.visibilityState === 'visible') {
          this._requestWakeLock();
        }
      }
    });
  }

  async _requestWakeLock() {
    if ('wakeLock' in navigator && this.isGlobalPlaying) {
      try {
        if (!this.wakeLock) {
          this.wakeLock = await navigator.wakeLock.request('screen');
          this.wakeLock.addEventListener('release', () => {
            this.wakeLock = null;
          });
        }
      } catch (_) {}
    }
  }

  _releaseWakeLock() {
    if (this.wakeLock) {
      this.wakeLock.release().catch(() => {});
      this.wakeLock = null;
    }
  }

  _startBackgroundKeepAlive() {
    if (this.keepAliveAudio && this.keepAliveAudio.paused) {
      this.keepAliveAudio.play().catch(() => {});
    }
    this._requestWakeLock();
    this._updateMediaSession();
  }

  _stopBackgroundKeepAlive() {
    if (this.keepAliveAudio) {
      try {
        this.keepAliveAudio.pause();
      } catch (_) {}
    }
    this._releaseWakeLock();
  }

  _updateMediaSession() {
    if (!('mediaSession' in navigator)) return;

    const activeNames = Array.from(this.activeNodes.keys())
      .map((id) => this.catalog[id]?.name)
      .filter(Boolean);

    const title =
      activeNames.length > 0 ? activeNames.join(' + ') : 'Aether — Pause Zen';

    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: 'Aether • Méditation, Silva & Fréquences Sacrées',
      album: 'Audio Continu en Arrière-Plan',
      artwork: [
        {
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' rx='115' fill='%23090d16'/%3E%3Ccircle cx='256' cy='256' r='140' fill='none' stroke='%2338bdf8' stroke-width='16' stroke-opacity='0.5'/%3E%3Ccircle cx='256' cy='256' r='90' fill='none' stroke='%23818cf8' stroke-width='16'/%3E%3Ccircle cx='256' cy='256' r='45' fill='%23c084fc'/%3E%3C/svg%3E",
          sizes: '512x512',
          type: 'image/svg+xml'
        }
      ]
    });

    navigator.mediaSession.playbackState =
      this.isGlobalPlaying && this.activeNodes.size > 0 ? 'playing' : 'paused';

    navigator.mediaSession.setActionHandler('play', async () => {
      if (!this.isGlobalPlaying && this.activeNodes.size > 0) {
        await this.toggleGlobalPlayPause();
      }
    });

    navigator.mediaSession.setActionHandler('pause', async () => {
      if (this.isGlobalPlaying) {
        await this.toggleGlobalPlayPause();
      }
    });

    navigator.mediaSession.setActionHandler('stop', () => {
      this.stopAll();
    });
  }
}
