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

export const ZEN_WAVE_MODES = {
  'alpha-10': {
    id: 'alpha-10',
    shortLabel: '🌊 Alpha • 10 Hz',
    title: 'Onde Alpha (10 Hz) • Calme, Clarté & Route Sereine',
    desc: 'Fait respirer la musique à 10 Hz pour apaiser le mental tout en gardant l’esprit clair et détendu.',
    beatFreq: 10.0,
    carrierFreq: 108.0,
    baseCutoff: 3600,
    filterSweep: 720,
    ampDepth: 0.22,
    panRate: 0.09,
    panWidth: 0.36,
    subAmp: 0.075
  },
  'silva-75': {
    id: 'silva-75',
    shortLabel: '🧠 Silva • 7,5 Hz',
    title: 'Onde Silva Alpha-Thêta (7,5 Hz) • Moi Intérieur & Intuition',
    desc: 'Sculpte une pulsation douce à 7,5 Hz (protocole José Silva) dans la musique pour la visualisation et l’introspection.',
    beatFreq: 7.5,
    carrierFreq: 108.0,
    baseCutoff: 3200,
    filterSweep: 680,
    ampDepth: 0.25,
    panRate: 0.08,
    panWidth: 0.35,
    subAmp: 0.085
  },
  'schumann-783': {
    id: 'schumann-783',
    shortLabel: '🌍 Schumann • 7,83 Hz',
    title: 'Résonance de Schumann (7,83 Hz) • Ancrage & Bercement Stéréo',
    desc: 'Associe la fréquence terrestre 7,83 Hz (porteuse OM 136,1 Hz) à un bercement bilatéral gauche-droite apaisant.',
    beatFreq: 7.83,
    carrierFreq: 136.1,
    baseCutoff: 3400,
    filterSweep: 640,
    ampDepth: 0.2,
    panRate: 0.11,
    panWidth: 0.46,
    subAmp: 0.085
  },
  'theta-6': {
    id: 'theta-6',
    shortLabel: '🕉️ Thêta • 6 Hz',
    title: 'Onde Thêta (6 Hz) • Méditation Profonde & Lâcher-Prise',
    desc: 'Enveloppe la musique d’une ondulation chaude à 6 Hz idéale pour méditer profondément et relâcher les tensions.',
    beatFreq: 6.0,
    carrierFreq: 108.0,
    baseCutoff: 2800,
    filterSweep: 600,
    ampDepth: 0.24,
    panRate: 0.07,
    panWidth: 0.4,
    subAmp: 0.085
  },
  'delta-25': {
    id: 'delta-25',
    shortLabel: '🌙 Delta • 2,5 Hz',
    title: 'Onde Delta (2,5 Hz) • Sommeil Profond Réparateur',
    desc: 'Adoucit les aigus en velours nocturne et berce lentement le volume à 2,5 Hz pour accompagner l’endormissement.',
    beatFreq: 2.5,
    carrierFreq: 96.0,
    baseCutoff: 2100,
    filterSweep: 480,
    ampDepth: 0.26,
    panRate: 0.05,
    panWidth: 0.32,
    subAmp: 0.08
  },
  'pure': {
    id: 'pure',
    shortLabel: '🎵 Musique Pure',
    title: 'Écoute Naturelle Pure (Sans modulation d’onde)',
    desc: 'Lecture audiophile transparente de la musique originale (avec accordage 432 Hz activable ci-dessous).',
    beatFreq: 0,
    carrierFreq: 108.0,
    baseCutoff: 14000,
    filterSweep: 0,
    ampDepth: 0,
    panRate: 0.05,
    panWidth: 0,
    subAmp: 0
  }
};

export class SoundEngine {
  constructor(onStateChange = () => {}) {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.streamDest = null;
    this.activeNodes = new Map();
    this.decodedBuffers = new Map();
    this.zenMusicBuffers = new Map();
    this.loadingSounds = new Set();
    this.noiseBuffers = new Map();
    this.synthLoopBuffers = new Map();
    this.missingFiles = new Set();
    this.isGlobalPlaying = false;
    this.isFadingOut = false;
    this.userMasterVolume = 0.85;
    this.zenWaveConfig = {
      mode: 'alpha-10',
      intensity: 0.55,
      tune432: true
    };
    this.keepAliveAudio = null;
    this.wakeLock = null;
    this.onStateChange = onStateChange;
    this.breathingGuide = new BreathingAudioGuide(this);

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
      'native-flute': {
        id: 'native-flute',
        name: 'Flûte Amérindienne & Bansuri',
        subtitle: 'Souffle boisé chaud & aérien (Pentatonique)',
        roleBadge: 'Gamme Pentatonique',
        group: '1. Souffles & Instruments à Vent (Air & Respiration)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'native-flute',
        defaultVolume: 0.44,
        accent: '#f59e0b'
      },
      'shakuhachi': {
        id: 'shakuhachi',
        name: 'Flûte Zen Shakuhachi',
        subtitle: 'Longues notes méditatives japonaises',
        roleBadge: 'Gamme Pentatonique',
        group: '1. Souffles & Instruments à Vent (Air & Respiration)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'shakuhachi',
        defaultVolume: 0.42,
        accent: '#34d399'
      },
      'harmonium-shruti': {
        id: 'harmonium-shruti',
        name: 'Harmonium Indien & Shrutibox',
        subtitle: 'Bourdonnement acoustique chaud à soufflet',
        roleBadge: 'Bourdon Organique',
        group: '1. Souffles & Instruments à Vent (Air & Respiration)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'harmonium-shruti',
        defaultVolume: 0.45,
        accent: '#fb923c'
      },
      'acoustic-guitar': {
        id: 'acoustic-guitar',
        name: 'Guitare Acoustique',
        subtitle: 'Fingerpicking lent feutré (Soirée chalet)',
        roleBadge: 'Gamme Pentatonique',
        group: '2. Cordes Pincées & Acoustiques (Réconfort du Soir)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'acoustic-guitar',
        defaultVolume: 0.46,
        accent: '#fbbf24'
      },
      'postrock-guitar': {
        id: 'postrock-guitar',
        name: 'Guitare Ambient (Delay)',
        subtitle: 'Notes électriques douces noyées dans l’écho',
        roleBadge: 'Gamme Pentatonique',
        group: '2. Cordes Pincées & Acoustiques (Réconfort du Soir)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'postrock-guitar',
        defaultVolume: 0.44,
        accent: '#38bdf8'
      },
      'guzheng-koto': {
        id: 'guzheng-koto',
        name: 'Guzheng & Harpe sur Table',
        subtitle: 'Glissandos d’eau délicats pentatoniques',
        roleBadge: 'Gamme Pentatonique',
        group: '2. Cordes Pincées & Acoustiques (Réconfort du Soir)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'guzheng-koto',
        defaultVolume: 0.44,
        accent: '#f472b6'
      },
      'chill-arp': {
        id: 'chill-arp',
        name: 'Arpège Synthé Chill',
        subtitle: 'Séquence feutrée (Style Blade Runner calme)',
        roleBadge: 'Gamme Pentatonique',
        group: '3. Textures « Focus & Étude » (Devoirs & Code)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'chill-arp',
        defaultVolume: 0.42,
        accent: '#818cf8'
      },
      'lofi-beat': {
        id: 'lofi-beat',
        name: 'Beat Lo-Fi Feutré (68 BPM)',
        subtitle: 'Rythme sourd étouffé + grain vinyle doux',
        roleBadge: 'Rythme Focus',
        group: '3. Textures « Focus & Étude » (Devoirs & Code)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'lofi-beat',
        defaultVolume: 0.46,
        accent: '#a78bfa'
      },
      'warm-marimba': {
        id: 'warm-marimba',
        name: 'Marimba & Vibraphone',
        subtitle: 'Notes boisées rondes aux mailloches douces',
        roleBadge: 'Gamme Pentatonique',
        group: '3. Textures « Focus & Étude » (Devoirs & Code)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'warm-marimba',
        defaultVolume: 0.45,
        accent: '#fcd34d'
      },
      'heartbeat-sub': {
        id: 'heartbeat-sub',
        name: 'Sub-Bass Pulsation (60 BPM)',
        subtitle: 'Basse profonde au rythme d’un cœur au repos',
        roleBadge: 'Ancrage Sommeil',
        group: '4. Basses & Ancrages Sommeil (Lier tous les sons)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'heartbeat-sub',
        defaultVolume: 0.46,
        accent: '#f87171'
      },
      'koshi-chimes': {
        id: 'koshi-chimes',
        name: 'Carillons Koshi (4 Éléments)',
        subtitle: 'Accords cristallins Terre, Eau, Air & Feu',
        roleBadge: 'Gamme Pentatonique',
        group: '4. Basses & Ancrages Sommeil (Lier tous les sons)',
        category: 'instruments',
        kind: 'instrument',
        instrumentType: 'koshi-chimes',
        defaultVolume: 0.42,
        accent: '#67e8f9'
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
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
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
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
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
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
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
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'green',
        defaultVolume: 0.42,
        accent: '#34d399'
      },
      'grey-noise': {
        id: 'grey-noise',
        name: 'Bruit Gris • Psychoacoustique',
        subtitle: 'Calibré oreille humaine • Coupe les bruits maison',
        roleBadge: 'Égale Sonie ISO',
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'grey',
        defaultVolume: 0.44,
        accent: '#94a3b8'
      },
      'violet-noise': {
        id: 'violet-noise',
        name: 'Bruit Violet',
        subtitle: 'Voile cristallin (+6dB/oct) • Acouphènes & aigus',
        roleBadge: 'Haute Fréquence',
        group: 'Bruits Colorés & Psychoacoustiques (Focus & Masquage)',
        category: 'synthesis',
        kind: 'noise',
        noiseColor: 'violet',
        defaultVolume: 0.28,
        accent: '#c084fc'
      },

      // =====================================================================
      // NOUVEAU : VRAIES MUSIQUES ZEN LIBRES DE DROITS + PASSAGE D'ONDE DYNAMIQUE
      // =====================================================================
      'zen-that-zen-moment': {
        id: 'zen-that-zen-moment',
        name: 'Instant Zen (Tongue Drum)',
        subtitle: 'Kevin MacLeod • Handpan doux & nappes de cordes',
        roleBadge: 'Idéal Silva 7,5 Hz',
        recommendedWave: 'silva-75',
        group: '1. Méditation, Bols & Handpan Acoustique (Vraies Musiques)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-that-zen-moment.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.55,
        accent: '#34d399'
      },
      'zen-ethereal-relaxation': {
        id: 'zen-ethereal-relaxation',
        name: 'Relaxation Éthérée',
        subtitle: 'Kevin MacLeod • Percussions rondes & voiles célestes',
        roleBadge: 'Idéal Alpha 10 Hz',
        recommendedWave: 'alpha-10',
        group: '1. Méditation, Bols & Handpan Acoustique (Vraies Musiques)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-ethereal-relaxation.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.55,
        accent: '#38bdf8'
      },
      'zen-kalimba-dream': {
        id: 'zen-kalimba-dream',
        name: 'Rêverie Kalimba & Velours',
        subtitle: 'Kevin MacLeod • Kalimba africain & synthé chaud',
        roleBadge: 'Idéal Thêta 6 Hz',
        recommendedWave: 'theta-6',
        group: '1. Méditation, Bols & Handpan Acoustique (Vraies Musiques)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-kalimba-dream.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.52,
        accent: '#fbbf24'
      },
      'zen-meditation-impromptu': {
        id: 'zen-meditation-impromptu',
        name: 'Impromptu Méditatif (Piano)',
        subtitle: 'Kevin MacLeod • Piano solo apaisant pour hypnose',
        roleBadge: 'Idéal Alpha 10 Hz',
        recommendedWave: 'alpha-10',
        group: '2. Piano, Harpe & Flûte Zen (Harmonie & Cœur)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-meditation-impromptu.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.54,
        accent: '#93c5fd'
      },
      'zen-morning-harp': {
        id: 'zen-morning-harp',
        name: 'Aurore à la Harpe & Flûte',
        subtitle: 'Kevin MacLeod • Guitare classique, harpe & flûte',
        roleBadge: 'Idéal Alpha 10 Hz',
        recommendedWave: 'alpha-10',
        group: '2. Piano, Harpe & Flûte Zen (Harmonie & Cœur)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-morning-harp.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.52,
        accent: '#f472b6'
      },
      'zen-fluidscape': {
        id: 'zen-fluidscape',
        name: 'Paysage Fluide (Flûte & Harpe)',
        subtitle: 'Kevin MacLeod • Nappes mystiques, flûte & harpe',
        roleBadge: 'Idéal Schumann 7,83 Hz',
        recommendedWave: 'schumann-783',
        group: '2. Piano, Harpe & Flûte Zen (Harmonie & Cœur)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-fluidscape.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.55,
        accent: '#2dd4bf'
      },
      'zen-tranquility-base': {
        id: 'zen-tranquility-base',
        name: 'Base Tranquillité (Sommeil)',
        subtitle: 'Kevin MacLeod • Grand drone spatial & clochettes',
        roleBadge: 'Idéal Delta 2,5 Hz',
        recommendedWave: 'delta-25',
        group: '3. Grands Drones Ambient & Focus Route (Style Endel / Eno)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-tranquility-base.mp3',
        composer: 'Kevin MacLeod (CC BY 4.0)',
        defaultVolume: 0.56,
        accent: '#818cf8'
      },
      'zen-cylinder-five': {
        id: 'zen-cylinder-five',
        name: 'Onde Cristalline (Cylinder V)',
        subtitle: 'Chris Zabriskie • Ambient minimaliste moderne',
        roleBadge: 'Idéal Route & Focus',
        recommendedWave: 'alpha-10',
        group: '3. Grands Drones Ambient & Focus Route (Style Endel / Eno)',
        category: 'zen-music',
        kind: 'zen-music',
        src: './assets/music/zen-cylinder-five.mp3',
        composer: 'Chris Zabriskie (CC BY 4.0)',
        defaultVolume: 0.54,
        accent: '#c084fc'
      },

      // =====================================================================
      // ONGLET 4 : NATURE, MÉTÉO, FAUNE & COCON (VRAIE NATURE STUDIO + COCON)
      // =====================================================================
      'real-birds-dawn': {
        id: 'real-birds-dawn',
        name: 'Aube Sauvage (Vrais Oiseaux)',
        subtitle: 'Prise de son réserve naturelle • Chœur du matin',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-birds-dawn.mp3',
        defaultVolume: 0.48,
        accent: '#4ade80'
      },
      'real-jungle-rainforest': {
        id: 'real-jungle-rainforest',
        name: 'Jungle & Forêt Tropicale',
        subtitle: 'Vraie canopée humide, oiseaux exotiques & gouttes',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-jungle-rainforest.mp3',
        defaultVolume: 0.5,
        accent: '#10b981'
      },
      'real-night-crickets': {
        id: 'real-night-crickets',
        name: 'Grillons Nocturnes Réels',
        subtitle: 'National Park Service • Vrai chœur d’été naturel',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-night-crickets.mp3',
        defaultVolume: 0.42,
        accent: '#facc15'
      },
      'real-wild-thunder': {
        id: 'real-wild-thunder',
        name: 'Orage & Pluie Sauvage',
        subtitle: 'Enregistrement CC0 • Vraie averse & tonnerre lointain',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-wild-thunder.mp3',
        defaultVolume: 0.52,
        accent: '#818cf8'
      },
      'real-trees-wind': {
        id: 'real-trees-wind',
        name: 'Vent Réel dans les Arbres',
        subtitle: 'Daniel Birch • Feuillages naturels dans la brise',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-trees-wind.mp3',
        defaultVolume: 0.48,
        accent: '#34d399'
      },
      'real-night-pond-frogs': {
        id: 'real-night-pond-frogs',
        name: 'Étang de Dordogne la Nuit',
        subtitle: 'Prise de son France • Grenouilles douces & eau calme',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-night-pond-frogs.mp3',
        defaultVolume: 0.45,
        accent: '#2dd4bf'
      },
      'real-lake-loon': {
        id: 'real-lake-loon',
        name: 'Grand Lac & Chant du Huard',
        subtitle: 'Yellowstone Public Domain • Appel flûté sur le lac',
        roleBadge: 'Vrai Son Studio',
        group: '0. Vraie Nature • Enregistrements Terrain Studio HQ (Nouveau)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/real-lake-loon.mp3',
        defaultVolume: 0.44,
        accent: '#38bdf8'
      },
      'rain-tent': {
        id: 'rain-tent',
        name: 'Pluie sur une Tente',
        subtitle: 'Son mat, sourd & ultra-sécurisant (Effet cocon)',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'rain-tent',
        defaultVolume: 0.65,
        accent: '#38bdf8'
      },
      'distant-thunder': {
        id: 'distant-thunder',
        name: 'Orage Lointain',
        subtitle: 'Grondements sourds (40–100 Hz) sans éclairs secs',
        roleBadge: 'Texture ponctuelle',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'distant-thunder',
        defaultVolume: 0.35,
        accent: '#818cf8'
      },
      'tropical-rain': {
        id: 'tropical-rain',
        name: 'Pluie Tropicale',
        subtitle: 'Forêt humide & grosses gouttes sur feuilles',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'tropical-rain',
        defaultVolume: 0.5,
        accent: '#2dd4bf'
      },
      'rain': {
        id: 'rain',
        name: 'Pluie Douce',
        subtitle: 'Enregistrement Studio • Averse fine régulière',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/rain.ogg',
        altSrc: './assets/sounds/rain.mp3',
        defaultVolume: 0.5,
        accent: '#38bdf8'
      },
      'river': {
        id: 'river',
        name: 'Ruisseau de Montagne',
        subtitle: 'Clapotis d’eau vive & fraîcheur méditative',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/river.ogg',
        altSrc: './assets/sounds/river.mp3',
        defaultVolume: 0.46,
        accent: '#10b981'
      },
      'waves': {
        id: 'waves',
        name: 'Vagues sur les Galets',
        subtitle: 'Ressac lent (8–10s) • Guide respiratoire',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/waves.ogg',
        altSrc: './assets/sounds/waves.mp3',
        defaultVolume: 0.5,
        accent: '#0ea5e9'
      },
      'underwater-abyss': {
        id: 'underwater-abyss',
        name: 'Profondeurs Abysses',
        subtitle: 'Son sourd sous-marin & bulles lentes',
        roleBadge: 'Fond continu',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'underwater-abyss',
        defaultVolume: 0.55,
        accent: '#0284c7'
      },
      'fire': {
        id: 'fire',
        name: 'Feu de Cheminée',
        subtitle: 'Enregistrement Studio • Bois qui crépite',
        roleBadge: 'Texture ponctuelle',
        group: '1. L’Eau & la Météo (Les rois du sommeil & du masquage sonore)',
        category: 'nature',
        kind: 'loop',
        src: './assets/sounds/fire.ogg',
        altSrc: './assets/sounds/fire.mp3',
        defaultVolume: 0.52,
        accent: '#f97316'
      },
      'pine-wind': {
        id: 'pine-wind',
        name: 'Vent dans les Pins',
        subtitle: 'Souffle doux organique & feuilles d’automne',
        roleBadge: 'Fond continu',
        group: '2. Le Vent & le Froid (Haute Montagne & Glace)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'pine-wind',
        defaultVolume: 0.45,
        accent: '#34d399'
      },
      'blizzard': {
        id: 'blizzard',
        name: 'Blizzard d’Altitude',
        subtitle: 'Vent sifflant isolant (Effet chalet montagne)',
        roleBadge: 'Fond continu',
        group: '2. Le Vent & le Froid (Haute Montagne & Glace)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'blizzard',
        defaultVolume: 0.46,
        accent: '#93c5fd'
      },
      'singing-ice': {
        id: 'singing-ice',
        name: 'Glace qui Chante',
        subtitle: 'Vibrations graves de lac gelé & banquise',
        roleBadge: 'Texture ponctuelle',
        group: '2. Le Vent & le Froid (Haute Montagne & Glace)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'singing-ice',
        defaultVolume: 0.44,
        accent: '#67e8f9'
      },
      'cat-purr': {
        id: 'cat-purr',
        name: 'Ronronnement de Chat',
        subtitle: 'Vibration régulière (25–50 Hz) • Calmant direct',
        roleBadge: 'Fond continu',
        group: '3. La Faune & la Nature Vivante (Ancrage & Détente)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'cat-purr',
        defaultVolume: 0.48,
        accent: '#fb923c'
      },
      'summer-night': {
        id: 'summer-night',
        name: 'Nuit d’Été (Grillons)',
        subtitle: 'Grillons & cigales douces • Vacances & tiédeur',
        roleBadge: 'Texture ponctuelle',
        group: '3. La Faune & la Nature Vivante (Ancrage & Détente)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'summer-night',
        defaultVolume: 0.38,
        accent: '#facc15'
      },
      'forest-birds': {
        id: 'forest-birds',
        name: 'Oiseaux au Matin',
        subtitle: 'Chants doux espacés (Merle, rouge-gorge, coucou)',
        roleBadge: 'Texture ponctuelle',
        group: '3. La Faune & la Nature Vivante (Ancrage & Détente)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'forest-birds',
        defaultVolume: 0.38,
        accent: '#4ade80'
      },
      'coffee-shop': {
        id: 'coffee-shop',
        name: 'Café Feutré (Coffee Shop)',
        subtitle: 'Murmure lointain & léger tintement de tasses',
        roleBadge: 'Fond continu',
        group: '4. Sons « Cocon & Focus » (Travail, Devoirs & Méditation)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'coffee-shop',
        defaultVolume: 0.46,
        accent: '#f59e0b'
      },
      'night-train': {
        id: 'night-train',
        name: 'Train de Nuit sur Rails',
        subtitle: '« Ta-dam, ta-dam » régulier et sourd du wagon',
        roleBadge: 'Fond continu',
        group: '4. Sons « Cocon & Focus » (Travail, Devoirs & Méditation)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'night-train',
        defaultVolume: 0.48,
        accent: '#a78bfa'
      },
      'wind-chimes': {
        id: 'wind-chimes',
        name: 'Carillons Éoliens',
        subtitle: 'Notes aléatoires de bambou & métal doux',
        roleBadge: 'Texture ponctuelle',
        group: '4. Sons « Cocon & Focus » (Travail, Devoirs & Méditation)',
        category: 'nature',
        kind: 'nature-synth',
        synthType: 'wind-chimes',
        defaultVolume: 0.38,
        accent: '#2dd4bf'
      },

      // =====================================================================
      // ONGLET 5 : ASMR & TRIGGERS (ENREGISTREMENTS FOLEY STUDIO HQ)
      // =====================================================================
      'asmr-tapping': {
        id: 'asmr-tapping',
        name: 'Tapping Bois & Verre',
        subtitle: 'Ongles & doigts sur bois/objets',
        roleBadge: 'Texture ponctuelle',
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
        roleBadge: 'Texture ponctuelle',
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
        roleBadge: 'Texture ponctuelle',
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
        roleBadge: 'Texture ponctuelle',
        group: 'Manipulations d’Objets & Textures Hiver ASMR',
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
        roleBadge: 'Texture ponctuelle',
        group: 'Manipulations d’Objets & Textures Hiver ASMR',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/bubbles.ogg',
        altSrc: './assets/sounds/bubbles.mp3',
        defaultVolume: 0.42,
        accent: '#38bdf8'
      },
      'snow': {
        id: 'snow',
        name: 'Pas dans la Neige Fraîche',
        subtitle: 'Crunch sourd et feutré très recherché',
        roleBadge: 'Texture ponctuelle',
        group: 'Manipulations d’Objets & Textures Hiver ASMR',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/snow.ogg',
        altSrc: './assets/sounds/snow.mp3',
        defaultVolume: 0.45,
        accent: '#e2e8f0'
      },
      'ice': {
        id: 'ice',
        name: 'Glace qui Craque',
        subtitle: 'Glaçons cristallins & fissures fines',
        roleBadge: 'Texture ponctuelle',
        group: 'Manipulations d’Objets & Textures Hiver ASMR',
        category: 'asmr',
        kind: 'loop',
        src: './assets/sounds/ice.ogg',
        altSrc: './assets/sounds/ice.mp3',
        defaultVolume: 0.45,
        accent: '#67e8f9'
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
    if ('audioSession' in navigator) {
      try {
        navigator.audioSession.type = 'playback';
      } catch (_) {}
    }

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

      this.reverbNode = this._createLushReverbNode(this.compressor);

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

  /**
   * Réverbération algorithmique stéréo ultra-légère (FDN / Schroeder à 4 lignes de délai) :
   * Remplace l'ancien ConvolverNode FFT de 3.8s (364 800 échantillons) qui provoquait des
   * buffer underruns (saccades audio) lors de l'encodage Bluetooth A2DP / CarPlay / Android Auto en voiture.
   */
  _createLushReverbNode(destinationNode) {
    const now = this.ctx.currentTime;
    const inputBus = this.ctx.createGain();
    inputBus.gain.setValueAtTime(0.55, now);

    // Adoucit les transitoires avant d'entrer dans le réseau de réverbération
    const preFilter = this.ctx.createBiquadFilter();
    preFilter.type = 'lowpass';
    preFilter.frequency.setValueAtTime(2400, now);
    inputBus.connect(preFilter);

    const wetBus = this.ctx.createGain();
    wetBus.gain.setValueAtTime(0.42, now);
    wetBus.connect(destinationNode);

    // 4 lignes de délai stéréo aux durées premières entre elles (zéro résonance métallique, zéro FFT)
    const taps = [
      { delay: 0.079, fb: 0.56, damp: 1450, pan: -0.65 },
      { delay: 0.113, fb: 0.54, damp: 1320, pan: 0.65 },
      { delay: 0.157, fb: 0.52, damp: 1180, pan: -0.35 },
      { delay: 0.211, fb: 0.49, damp: 1050, pan: 0.35 }
    ];

    taps.forEach((t) => {
      const d = this.ctx.createDelay(0.5);
      d.delayTime.setValueAtTime(t.delay, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(t.damp, now);

      const fb = this.ctx.createGain();
      fb.gain.setValueAtTime(t.fb, now);

      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime(t.pan, now);

      preFilter.connect(d);
      d.connect(lp);
      lp.connect(fb);
      fb.connect(d);
      lp.connect(pan);
      pan.connect(wetBus);
    });

    return inputBus;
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

  setZenWaveMode(modeId) {
    if (!ZEN_WAVE_MODES[modeId]) return;
    this.zenWaveConfig.mode = modeId;
    this._applyZenWaveConfigToActiveTracks();
    this.onStateChange();
  }

  setZenWaveIntensity(intensity) {
    this.zenWaveConfig.intensity = Math.max(0, Math.min(1, Number(intensity)));
    this._applyZenWaveConfigToActiveTracks();
    this.onStateChange();
  }

  setZenTune432(enabled) {
    this.zenWaveConfig.tune432 = Boolean(enabled);
    this._applyZenWaveConfigToActiveTracks();
    this.onStateChange();
  }

  _applyZenWaveConfigToActiveTracks() {
    for (const entry of this.activeNodes.values()) {
      if (typeof entry.updateWaveFn === 'function') {
        entry.updateWaveFn(this.zenWaveConfig);
      }
    }
  }

  async toggleSound(id, customVolume = null) {
    await this.initContext();
    if (this.activeNodes.has(id) || this.loadingSounds.has(id)) {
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
    if (this.loadingSounds.has(id)) {
      return;
    }

    if (!this.isGlobalPlaying) {
      this.isGlobalPlaying = true;
      this._rampGain(this.masterGain.gain, this.userMasterVolume, 0.25);
    }

    // Démarre immédiatement la session audio d'arrière-plan pendant l'interaction utilisateur
    this._startBackgroundKeepAlive();

    this.loadingSounds.add(id);
    this.onStateChange();

    const trackGain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    trackGain.gain.cancelScheduledValues(now);
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), now + 0.45);
    trackGain.connect(this.compressor);

    let instance = null;
    try {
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
      } else if (def.kind === 'nature-synth') {
        instance = await this._createNatureSynthGenerator(def.synthType, trackGain);
      } else if (def.kind === 'loop') {
        instance = await this._createNatureLoopOrFallback(def, trackGain);
      } else if (def.kind === 'zen-music') {
        instance = await this._createZenMusicWithWave(def, trackGain);
      }
    } finally {
      const wasStillLoading = this.loadingSounds.has(id);
      this.loadingSounds.delete(id);
      if (!wasStillLoading && instance) {
        // L'utilisateur a annulé le son pendant le téléchargement
        try {
          instance.stop();
          trackGain.disconnect();
        } catch (_) {}
        instance = null;
      }
    }

    if (instance) {
      this.activeNodes.set(id, {
        id,
        gainNode: trackGain,
        targetVolume: volume,
        stopFn: instance.stop,
        updateWaveFn: instance.updateWave || null,
        isFallback: Boolean(instance.isFallback)
      });
      this._updateMediaSession();
      this.onStateChange();
    } else {
      this.onStateChange();
    }
  }

  stopSound(id, fadeSeconds = 0.3) {
    if (this.loadingSounds.has(id)) {
      this.loadingSounds.delete(id);
      this.onStateChange();
    }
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

  _getSharedNoiseBuffer(baseType = 'pink') {
    if (this.noiseBuffers.has(baseType)) {
      return this.noiseBuffers.get(baseType);
    }

    const sampleRate = this.ctx.sampleRate;
    const bufferDuration = 8;
    const bufferSize = sampleRate * bufferDuration;
    const buffer = this.ctx.createBuffer(2, bufferSize, sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);

      if (baseType === 'white') {
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else if (baseType === 'pink') {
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
      } else if (baseType === 'brown') {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        }
      } else if (baseType === 'violet') {
        let prevWhite = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (white - prevWhite) * 0.32;
          prevWhite = white;
        }
      }

      const fadeSamples = 4096;
      for (let i = 0; i < fadeSamples; i++) {
        const alpha = i / fadeSamples;
        const endIdx = bufferSize - fadeSamples + i;
        data[endIdx] = data[endIdx] * (1 - alpha) + data[i] * alpha;
      }
    }

    this.noiseBuffers.set(baseType, buffer);
    return buffer;
  }

  _createColoredNoise(color, destinationNode) {
    let baseType = 'pink';
    if (color === 'white' || color === 'green') baseType = 'white';
    else if (color === 'pink' || color === 'grey') baseType = 'pink';
    else if (color === 'brown') baseType = 'brown';
    else if (color === 'violet') baseType = 'violet';

    const buffer = this._getSharedNoiseBuffer(baseType);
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
    } else if (color === 'grey') {
      // Courbe Psychoacoustique d'Égale Sonie (Fletcher-Munson / ISO 226 inverse) :
      // 1. Renforce les graves chauds (< 180 Hz) où l'oreille est moins sensible
      const lowShelf = this.ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.setValueAtTime(180, this.ctx.currentTime);
      lowShelf.gain.setValueAtTime(6.5, this.ctx.currentTime);

      // 2. Creuse la zone 2.2 kHz - 3.2 kHz (résonance du conduit auditif / voix humaines)
      const earCanalDip = this.ctx.createBiquadFilter();
      earCanalDip.type = 'peaking';
      earCanalDip.frequency.setValueAtTime(2500, this.ctx.currentTime);
      earCanalDip.Q.setValueAtTime(1.15, this.ctx.currentTime);
      earCanalDip.gain.setValueAtTime(-7.5, this.ctx.currentTime);

      // 3. Équilibre le haut du spectre sans agressivité
      const highSmooth = this.ctx.createBiquadFilter();
      highSmooth.type = 'lowpass';
      highSmooth.frequency.setValueAtTime(7800, this.ctx.currentTime);

      lastNode.connect(lowShelf);
      lowShelf.connect(earCanalDip);
      earCanalDip.connect(highSmooth);
      lastNode = highSmooth;
      extraNodes.push(lowShelf, earCanalDip, highSmooth);
    } else if (color === 'violet') {
      // Adoucit l'extrême aigu (> 5.2 kHz) pour un voile cristallin anti-acouphènes très doux
      const violetSmooth = this.ctx.createBiquadFilter();
      violetSmooth.type = 'lowpass';
      violetSmooth.frequency.setValueAtTime(5200, this.ctx.currentTime);
      lastNode.connect(violetSmooth);
      lastNode = violetSmooth;
      extraNodes.push(violetSmooth);
    }

    lastNode.connect(destinationNode);
    source.start(0, Math.random() * 6.5);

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
      case 'native-flute':
        return this._createNativeFluteGenerator(destinationNode);
      case 'shakuhachi':
        return this._createShakuhachiGenerator(destinationNode);
      case 'harmonium-shruti':
        return this._createIndianHarmoniumGenerator(destinationNode);
      case 'acoustic-guitar':
        return this._createAcousticFingerpickingGuitar(destinationNode);
      case 'postrock-guitar':
        return this._createAmbientPostRockGuitar(destinationNode);
      case 'guzheng-koto':
        return this._createGuzhengTableHarp(destinationNode);
      case 'chill-arp':
        return this._createBladeRunnerChillArp(destinationNode);
      case 'lofi-beat':
        return this._createMuffledLofiBeat(destinationNode);
      case 'warm-marimba':
        return this._createWarmMarimbaVibraphone(destinationNode);
      case 'heartbeat-sub':
        return this._createHeartbeatSubBass(destinationNode);
      case 'koshi-chimes':
        return this._createKoshiElementalChimes(destinationNode);
      default:
        return this._createAmbientPad(destinationNode);
    }
  }

  _createMusicalOdyssey(destinationNode) {
    let active = true;
    let timer = null;
    let stepIndex = 0;
    const activeOscs = new Set();

    // Accords 100% basés sur la Gamme Universelle Pentatonique (Do Majeur / La Mineur Pentatonique)
    // Ratios exclusifs : 0.5, 0.5625, 0.625, 0.75, 0.8333, 1.0, 1.125, 1.25, 1.5, 1.6667, 2.0
    const chordProgression = [
      [0.5, 1.0, 1.25, 1.5, 2.0],
      [0.8333, 1.0, 1.25, 1.6667, 2.0],
      [0.625, 1.0, 1.125, 1.5, 2.25],
      [0.75, 1.125, 1.5, 1.6667, 2.5]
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
    let nextNoteTime = this.ctx.currentTime;

    const scheduleHarpStrings = () => {
      if (!active || !this.ctx) return;
      const currentTime = this.ctx.currentTime;
      if (nextNoteTime < currentTime) {
        nextNoteTime = currentTime + 0.02;
      }

      const root = this.getHarmonicRootFreq();
      while (nextNoteTime < currentTime + 4.5) {
        const start = nextNoteTime;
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
        osc1.frequency.setValueAtTime(freq, start);
        osc2.frequency.setValueAtTime(freq * 2, start);

        const overtoneGain = this.ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.08, start);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(freq * 3.5, start);
        filter.frequency.exponentialRampToValueAtTime(freq * 1.1, start + dur);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.24, start + 0.018);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime(Math.sin(noteIdx * 0.7) * 0.65, start);

        osc1.connect(filter);
        osc2.connect(overtoneGain);
        overtoneGain.connect(filter);
        filter.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        osc1.start(start);
        osc2.start(start);
        osc1.stop(start + dur + 0.05);
        osc2.stop(start + dur + 0.05);
        activeOscs.add(osc1);
        activeOscs.add(osc2);
        osc1.onended = () => {
          activeOscs.delete(osc1);
          try {
            osc1.disconnect();
            filter.disconnect();
            env.disconnect();
            pan.disconnect();
          } catch (_) {}
        };
        osc2.onended = () => {
          activeOscs.delete(osc2);
          try {
            osc2.disconnect();
            overtoneGain.disconnect();
          } catch (_) {}
        };

        nextNoteTime += [0.42, 0.42, 0.63, 0.84, 1.26][Math.floor(Math.random() * 5)];
      }

      timer = setTimeout(scheduleHarpStrings, 900);
    };

    scheduleHarpStrings();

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

    // Voicings 100% Pentatoniques Universels (zéro dissonance avec les autres instruments)
    const celloChords = [
      [0.5, 0.75, 1.0, 1.25],
      [0.4167, 0.625, 0.8333, 1.25],
      [0.5, 0.8333, 1.125, 1.5],
      [0.375, 0.75, 1.125, 1.6667]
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

    // Accords Rhodes 100% Pentatoniques Universels (Do Majeur / La Mineur Pentatonique)
    const jazzVoicings = [
      [0.5, 1.0, 1.25, 1.5, 1.6667],
      [0.5625, 1.0, 1.125, 1.5, 2.0],
      [0.4167, 0.8333, 1.0, 1.25, 1.5],
      [0.625, 1.0, 1.25, 1.6667, 2.25]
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

    // Unifié sur la Gamme Pentatonique Universelle pour une consonance totale avec tous les autres instruments
    const hirajoshi = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0, 2.25, 2.5];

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
      const ratios = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];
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
      const washSrc = this.ctx.createBufferSource();
      washSrc.buffer = this._getSharedNoiseBuffer('white');
      washSrc.loop = true;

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

      washSrc.start(now, Math.random() * 5.0);
      washSrc.stop(now + washDur + 0.05);
      nodes.add(washSrc);
      washSrc.onended = () => nodes.delete(washSrc);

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
    const scaleRatios = [0.75, 0.8333, 1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];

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
    const scaleRatios = [0.75, 0.8333, 1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];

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
    const chordFreqs = [root, root * 1.25, root * 1.5];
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

  /**
   * 1. Flûte Amérindienne & Bansuri (Gamme Pentatonique Universelle) :
   * Son boisé, chaud et très aérien avec souffle de bois et vibrato organique.
   */
  _createNativeFluteGenerator(destinationNode) {
    let active = true;
    let timer = null;
    const pentatonic = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];

    const playFlutePhrase = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const notesCount = 2 + Math.floor(Math.random() * 2);

      let offset = 0;
      for (let i = 0; i < notesCount; i++) {
        const start = now + offset;
        const dur = 1.8 + Math.random() * 1.4;
        offset += dur * 0.82;

        const ratio = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        const freq = root * ratio * 1.5;

        const oscFund = this.ctx.createOscillator();
        const oscWood = this.ctx.createOscillator();
        const woodGain = this.ctx.createGain();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        // Légère inflexion d'attaque typique de la flûte amérindienne
        oscFund.type = 'sine';
        oscFund.frequency.setValueAtTime(freq * 0.97, start);
        oscFund.frequency.exponentialRampToValueAtTime(freq, start + 0.16);

        oscWood.type = 'triangle';
        oscWood.frequency.setValueAtTime(freq * 2, start);
        woodGain.gain.setValueAtTime(0.08, start);

        // Vibrato lent et chaleureux (4.6 Hz)
        const vib = this.ctx.createOscillator();
        const vibDepth = this.ctx.createGain();
        vib.frequency.setValueAtTime(4.6, start);
        vibDepth.gain.setValueAtTime(freq * 0.008, start);
        vib.connect(vibDepth);
        vibDepth.connect(oscFund.frequency);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.24, start + 0.35);
        env.gain.setValueAtTime(0.22, start + dur - 0.45);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime((Math.random() - 0.5) * 0.7, start);

        oscFund.connect(env);
        oscWood.connect(woodGain);
        woodGain.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        oscFund.start(start);
        oscWood.start(start);
        vib.start(start);
        oscFund.stop(start + dur + 0.05);
        oscWood.stop(start + dur + 0.05);
        vib.stop(start + dur + 0.05);
      }

      timer = setTimeout(playFlutePhrase, (offset + 1.8 + Math.random() * 2.2) * 1000);
    };

    playFlutePhrase();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 2. Flûte Zen Shakuhachi (Gamme Pentatonique Universelle) :
   * Longues notes méditatives japonaises avec souffle de bambou (Suizen).
   */
  _createShakuhachiGenerator(destinationNode) {
    let active = true;
    let timer = null;
    const pentatonic = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];

    const playBreathNote = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const freq = root * pentatonic[Math.floor(Math.random() * pentatonic.length)] * 1.5;
      const dur = 4.6 + Math.random() * 2.0;

      // 1. Ton principal de bambou avec glissando Muraiki
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.985, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.55);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.25, now + 1.1);
      env.gain.setValueAtTime(0.22, now + dur - 1.2);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      // 2. Souffle d'air caractéristique dans l'encoche du bambou (Utaguchi)
      const airSrc = this.ctx.createBufferSource();
      airSrc.buffer = this._getSharedNoiseBuffer('white');
      airSrc.loop = true;
      const airBp = this.ctx.createBiquadFilter();
      airBp.type = 'bandpass';
      airBp.frequency.setValueAtTime(freq * 2, now);
      airBp.Q.setValueAtTime(4.5, now);

      const airEnv = this.ctx.createGain();
      airEnv.gain.setValueAtTime(0.0001, now);
      airEnv.gain.linearRampToValueAtTime(0.055, now + 0.35);
      airEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.85);

      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.6, now);

      osc.connect(env);
      airSrc.connect(airBp);
      airBp.connect(airEnv);
      airEnv.connect(pan);
      env.connect(pan);

      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      osc.start(now);
      airSrc.start(now, Math.random() * 5.0);
      osc.stop(now + dur + 0.05);
      airSrc.stop(now + dur + 0.05);

      timer = setTimeout(playBreathNote, (dur + 1.6 + Math.random() * 2.2) * 1000);
    };

    playBreathNote();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 3. Harmonium Indien & Shrutibox :
   * Bourdonnement acoustique chaud à anches libres et soufflet respirant,
   * accordé sur la tonique et la quinte (1.0 et 1.5). Idéal avec OM et Bols Tibétains.
   */
  _createIndianHarmoniumGenerator(destinationNode) {
    const now = this.ctx.currentTime;
    const root = this.getHarmonicRootFreq() * 0.5;
    const reedRatios = [1.0, 1.5, 2.0, 3.0];
    const oscs = [];

    // Filtre boisé d'harmonium en teck
    const woodBoxFilter = this.ctx.createBiquadFilter();
    woodBoxFilter.type = 'lowpass';
    woodBoxFilter.frequency.setValueAtTime(620, now);
    woodBoxFilter.Q.setValueAtTime(1.3, now);

    const nasalFormant = this.ctx.createBiquadFilter();
    nasalFormant.type = 'peaking';
    nasalFormant.frequency.setValueAtTime(380, now);
    nasalFormant.Q.setValueAtTime(2.0, now);
    nasalFormant.gain.setValueAtTime(4.5, now);

    // Soufflet lent pompé à la main (respiration organique à 0.16 Hz)
    const bellowsLfo = this.ctx.createOscillator();
    const bellowsDepth = this.ctx.createGain();
    bellowsLfo.type = 'sine';
    bellowsLfo.frequency.setValueAtTime(0.16, now);
    bellowsDepth.gain.setValueAtTime(110, now);
    bellowsLfo.connect(bellowsDepth);
    bellowsDepth.connect(woodBoxFilter.frequency);

    const outGain = this.ctx.createGain();
    outGain.gain.setValueAtTime(0.001, now);
    outGain.gain.linearRampToValueAtTime(0.42, now + 2.5);

    reedRatios.forEach((r, i) => {
      [-3.5, +3.5].forEach((det) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(root * r, now);
        osc.detune.setValueAtTime(det, now);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16 / (i * 0.6 + 1), now);
        osc.connect(g);
        g.connect(woodBoxFilter);
        osc.start(now);
        oscs.push(osc);
      });
    });

    woodBoxFilter.connect(nasalFormant);
    nasalFormant.connect(outGain);
    outGain.connect(destinationNode);
    if (this.reverbNode) outGain.connect(this.reverbNode);
    bellowsLfo.start(now);

    return {
      stop: () => {
        try {
          bellowsLfo.stop();
          bellowsLfo.disconnect();
          oscs.forEach((o) => {
            o.stop();
            o.disconnect();
          });
          woodBoxFilter.disconnect();
          nasalFormant.disconnect();
          outGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 4. Guitare Acoustique (Fingerpicking lent — Gamme Pentatonique Universelle) :
   * Arpèges doux et feutrés avec réverbération chaude. Ambiance « soirée au chalet » ultime.
   */
  _createAcousticFingerpickingGuitar(destinationNode) {
    let active = true;
    let timer = null;
    let step = 0;

    // Pattern de fingerpicking pentatonique (Basse -> Médium -> Aigu -> Médium)
    const patterns = [
      [0.5, 1.0, 1.25, 1.5, 2.0, 1.5, 1.25, 1.0],
      [0.8333, 1.0, 1.25, 1.6667, 2.0, 1.6667, 1.25, 1.0],
      [0.75, 1.125, 1.5, 1.6667, 2.25, 1.6667, 1.5, 1.125]
    ];
    let patIdx = 0;
    let nextNoteTime = this.ctx.currentTime;

    const scheduleNotes = () => {
      if (!active || !this.ctx) return;
      const currentTime = this.ctx.currentTime;
      if (nextNoteTime < currentTime) {
        nextNoteTime = currentTime + 0.02;
      }

      const root = this.getHarmonicRootFreq();
      // Ordonnanceur Lookahead de 4.5s : insensible au bridage des timers en voiture / écran éteint
      while (nextNoteTime < currentTime + 4.5) {
        const start = nextNoteTime;
        const pattern = patterns[patIdx % patterns.length];
        const ratio = pattern[step % pattern.length];
        step++;
        if (step % pattern.length === 0) patIdx++;

        const freq = root * ratio;
        const dur = 3.2;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const bodyFilter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        osc1.type = 'triangle';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, start);
        osc2.frequency.setValueAtTime(freq * 2, start);

        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(0.12, start);
        g2.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(freq * 3.8, start);
        bodyFilter.frequency.exponentialRampToValueAtTime(freq * 1.1, start + dur);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(ratio < 1.0 ? 0.28 : 0.2, start + 0.014);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime(((step % 4) - 1.5) * 0.25, start);

        osc1.connect(bodyFilter);
        osc2.connect(g2);
        g2.connect(bodyFilter);
        bodyFilter.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        osc1.onended = () => {
          try {
            osc1.disconnect();
            osc2.disconnect();
            g2.disconnect();
            bodyFilter.disconnect();
            env.disconnect();
            pan.disconnect();
          } catch (_) {}
        };

        osc1.start(start);
        osc2.start(start);
        osc1.stop(start + dur + 0.05);
        osc2.stop(start + dur + 0.05);

        nextNoteTime += step % 8 === 0 ? 1.1 : 0.52;
      }

      timer = setTimeout(scheduleNotes, 900);
    };

    scheduleNotes();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 5. Guitare Ambient (Style Post-Rock / Delay — Gamme Pentatonique Universelle) :
   * Notes électriques très douces noyées dans l'écho stéréo (zéro distorsion).
   */
  _createAmbientPostRockGuitar(destinationNode) {
    let active = true;
    let timer = null;
    const pentatonic = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0, 2.25, 2.5];

    // Réseau de Delay Stéréo (écho doux à 460 ms avec filtre passe-bas analogique)
    const delayNode = this.ctx.createDelay(2.0);
    delayNode.delayTime.setValueAtTime(0.46, this.ctx.currentTime);
    const feedback = this.ctx.createGain();
    feedback.gain.setValueAtTime(0.54, this.ctx.currentTime);
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(1100, this.ctx.currentTime);

    delayNode.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delayNode);
    echoFilter.connect(destinationNode);
    if (this.reverbNode) echoFilter.connect(this.reverbNode);

    const triggerSwellNote = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const freq = root * pentatonic[Math.floor(Math.random() * pentatonic.length)];
      const dur = 4.2;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq, now);
      osc2.detune.setValueAtTime(5, now);

      // Volume swell (attaque douce façon pédale de volume Post-Rock)
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.2, now + 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      pan.pan.setValueAtTime((Math.random() - 0.5) * 0.9, now);

      osc1.connect(env);
      osc2.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      pan.connect(delayNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.05);
      osc2.stop(now + dur + 0.05);

      timer = setTimeout(triggerSwellNote, 2400 + Math.random() * 2200);
    };

    triggerSwellNote();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
        try {
          delayNode.disconnect();
          feedback.disconnect();
          echoFilter.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 6. Guzheng / Harpe asiatique sur table (Gamme Pentatonique Universelle) :
   * Des glissandos d'eau pentatoniques très délicats qui complètent à merveille la harpe céleste.
   */
  _createGuzhengTableHarp(destinationNode) {
    let active = true;
    let timer = null;
    const cascadeRatios = [0.75, 0.8333, 1.0, 1.125, 1.25, 1.5, 1.6667, 2.0, 2.25, 2.5];

    const triggerGuzhengGlissando = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const ascending = Math.random() < 0.65;
      const startIndex = Math.floor(Math.random() * 4);
      const count = 4 + Math.floor(Math.random() * 4);

      for (let i = 0; i < count; i++) {
        const idx = ascending
          ? Math.min(cascadeRatios.length - 1, startIndex + i)
          : Math.max(0, startIndex + count - 1 - i);
        const t = now + i * 0.095;
        const freq = root * cascadeRatios[idx];
        const dur = 2.8;

        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        osc.type = 'sawtooth';
        // Légère inflexion de chevalet du Guzheng
        osc.frequency.setValueAtTime(freq * 1.012, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(freq * 4.2, t);
        filter.frequency.exponentialRampToValueAtTime(freq * 1.0, t + dur);

        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.16, t + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        pan.pan.setValueAtTime(((i / count) - 0.5) * 1.1, t);

        osc.connect(filter);
        filter.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        osc.start(t);
        osc.stop(t + dur + 0.05);
      }

      timer = setTimeout(triggerGuzhengGlissando, 3400 + Math.random() * 2800);
    };

    triggerGuzhengGlissando();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 7. Arpège Synthé Chill (Style Synthwave douce / Blade Runner calme) :
   * Séquence de notes synthétiques feutrées en boucle lente (filtre passe-bas très fermé)
   * sur la Gamme Pentatonique Universelle.
   */
  _createBladeRunnerChillArp(destinationNode) {
    let active = true;
    let timer = null;
    let step = 0;
    const arpSequence = [0.5, 0.75, 1.0, 1.25, 1.5, 1.6667, 1.5, 1.25, 1.0, 1.125, 1.25, 0.8333];
    let nextNoteTime = this.ctx.currentTime;

    const scheduleArpSteps = () => {
      if (!active || !this.ctx) return;
      const currentTime = this.ctx.currentTime;
      if (nextNoteTime < currentTime) {
        nextNoteTime = currentTime + 0.02;
      }

      const root = this.getHarmonicRootFreq();
      while (nextNoteTime < currentTime + 4.5) {
        const start = nextNoteTime;
        const ratio = arpSequence[step % arpSequence.length];
        step++;

        const freq = root * ratio;
        const dur = 0.85;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, start);
        osc2.frequency.setValueAtTime(freq, start);
        osc1.detune.setValueAtTime(-7, start);
        osc2.detune.setValueAtTime(+7, start);

        // Filtre passe-bas analogique très feutré type CS-80 / Juno
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(220, start);
        filter.frequency.exponentialRampToValueAtTime(580, start + 0.08);
        filter.frequency.exponentialRampToValueAtTime(190, start + dur);
        filter.Q.setValueAtTime(2.2, start);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.22, start + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime(Math.sin(step * 0.6) * 0.5, start);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        osc1.onended = () => {
          try {
            osc1.disconnect();
            osc2.disconnect();
            filter.disconnect();
            env.disconnect();
            pan.disconnect();
          } catch (_) {}
        };

        osc1.start(start);
        osc2.start(start);
        osc1.stop(start + dur + 0.05);
        osc2.stop(start + dur + 0.05);

        nextNoteTime += 0.44;
      }

      timer = setTimeout(scheduleArpSteps, 900);
    };

    scheduleArpSteps();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 8. Beat Lo-Fi feutré (68 BPM — Sans mélodie, juste le rythme sourd + grain vinyle) :
   * Pré-synthétisé dans un AudioBuffer stéréo bouclé matériellement en C++ (`source.loop = true`)
   * pour garantir zéro setTimeout et zéro coupure en voiture / Bluetooth.
   */
  _getLofiDrumLoopBuffer() {
    if (this.synthLoopBuffers.has('lofi-drum-loop')) {
      return this.synthLoopBuffers.get('lofi-drum-loop');
    }

    const sr = this.ctx.sampleRate;
    const eighthSec = 0.441; // 68 BPM
    const barDuration = eighthSec * 8; // 3.528 s
    const totalSamples = Math.floor(sr * barDuration);
    const buffer = this.ctx.createBuffer(2, totalSamples, sr);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    let stepCursor = 0;
    for (let pos = 0; pos < 8; pos++) {
      const startSample = Math.floor(stepCursor * sr);

      // 1. Kick très rond et étouffé sur les temps 0, 3 (syncopé) et 4
      if (pos === 0 || pos === 3 || pos === 4) {
        const kickDur = 0.25;
        const kickSamples = Math.floor(kickDur * sr);
        const attackSamples = Math.max(1, Math.floor(0.008 * sr));
        const peakAmp = pos === 3 ? 0.26 : 0.38;
        let phase = 0;

        for (let s = 0; s < kickSamples; s++) {
          const t = s / sr;
          const freq = 42 + (115 - 42) * Math.exp(-t / 0.035);
          phase += (2 * Math.PI * freq) / sr;
          const env =
            s < attackSamples
              ? peakAmp * (s / attackSamples)
              : peakAmp * Math.pow(0.001, (s - attackSamples) / (kickSamples - attackSamples));
          const val = Math.sin(phase) * env;
          const idx = (startSample + s) % totalSamples;
          left[idx] += val;
          right[idx] += val;
        }
      }

      // 2. Snare / Rimshot feutré très doux sur les temps 2 et 6
      if (pos === 2 || pos === 6) {
        const rimDur = 0.095;
        const rimSamples = Math.floor(rimDur * sr);
        const attackSamples = Math.max(1, Math.floor(0.005 * sr));
        let phase = 0;
        let lpState = 0;

        for (let s = 0; s < rimSamples; s++) {
          const t = s / sr;
          const freq = 110 + (240 - 110) * Math.exp(-t / 0.025);
          phase += (2 * Math.PI * freq) / sr;
          const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
          const noise = (Math.random() * 2 - 1) * 0.35;
          lpState = lpState * 0.88 + (tri + noise) * 0.12;
          const env =
            s < attackSamples
              ? 0.22 * (s / attackSamples)
              : 0.22 * Math.pow(0.001, (s - attackSamples) / (rimSamples - attackSamples));
          const val = lpState * env;
          const idx = (startSample + s) % totalSamples;
          left[idx] += val * 0.96;
          right[idx] += val * 1.04;
        }
      }

      // 3. Brosse / Shaker feutré discret sur chaque croche avec swing J Dilla
      const hatDur = 0.045;
      const hatSamples = Math.floor(hatDur * sr);
      const hatAttack = Math.max(1, Math.floor(0.004 * sr));
      const hatPeak = pos % 2 === 1 ? 0.035 : 0.02;
      let bpState1 = 0;
      let bpState2 = 0;

      for (let s = 0; s < hatSamples; s++) {
        const white = Math.random() * 2 - 1;
        bpState1 = bpState1 * 0.72 + white * 0.28;
        const hp = white - bpState1;
        bpState2 = bpState2 * 0.55 + hp * 0.45;
        const env =
          s < hatAttack
            ? hatPeak * (s / hatAttack)
            : hatPeak * Math.pow(0.001, (s - hatAttack) / (hatSamples - hatAttack));
        const val = bpState2 * env;
        const idx = (startSample + s) % totalSamples;
        left[idx] += val * 0.9;
        right[idx] += val * 1.1;
      }

      stepCursor += pos % 2 === 0 ? eighthSec * 1.12 : eighthSec * 0.88;
    }

    this.synthLoopBuffers.set('lofi-drum-loop', buffer);
    return buffer;
  }

  _createMuffledLofiBeat(destinationNode) {
    // 1. Léger grain chaleureux de disque vinyle en arrière-plan
    const vinylFilter = this.ctx.createBiquadFilter();
    vinylFilter.type = 'bandpass';
    vinylFilter.frequency.setValueAtTime(1400, this.ctx.currentTime);
    vinylFilter.Q.setValueAtTime(1.5, this.ctx.currentTime);
    const vinylGain = this.ctx.createGain();
    vinylGain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    vinylFilter.connect(vinylGain);
    vinylGain.connect(destinationNode);
    const vinylNoise = this._createColoredNoise('pink', vinylFilter);

    // 2. Boucle rythmique Lo-Fi 100% matérielle C++ (zéro setTimeout !)
    const drumSource = this.ctx.createBufferSource();
    drumSource.buffer = this._getLofiDrumLoopBuffer();
    drumSource.loop = true;
    drumSource.connect(destinationNode);
    drumSource.start(0);

    return {
      stop: () => {
        vinylNoise.stop();
        try {
          drumSource.stop();
          drumSource.disconnect();
          vinylFilter.disconnect();
          vinylGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 9. Marimba & Vibraphone feutré (Gamme Pentatonique Universelle) :
   * Notes boisées et rondes jouées avec des mailloches en laine douce.
   */
  _createWarmMarimbaVibraphone(destinationNode) {
    let active = true;
    let timer = null;
    const pentatonic = [0.75, 0.8333, 1.0, 1.125, 1.25, 1.5, 1.6667, 2.0];
    let nextMalletTime = this.ctx.currentTime;

    const scheduleMallets = () => {
      if (!active || !this.ctx) return;
      const currentTime = this.ctx.currentTime;
      if (nextMalletTime < currentTime) {
        nextMalletTime = currentTime + 0.02;
      }

      const root = this.getHarmonicRootFreq();
      while (nextMalletTime < currentTime + 4.5) {
        const start = nextMalletTime;
        const freq = root * pentatonic[Math.floor(Math.random() * pentatonic.length)];
        const dur = 1.9;

        const oscFund = this.ctx.createOscillator();
        const oscHarm4 = this.ctx.createOscillator();
        const harmGain = this.ctx.createGain();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        oscFund.type = 'sine';
        oscFund.frequency.setValueAtTime(freq, start);

        oscHarm4.type = 'sine';
        oscHarm4.frequency.setValueAtTime(freq * 4, start);
        harmGain.gain.setValueAtTime(0.09, start);
        harmGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.28, start + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime((Math.random() - 0.5) * 0.85, start);

        oscFund.connect(env);
        oscHarm4.connect(harmGain);
        harmGain.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        oscFund.onended = () => {
          try {
            oscFund.disconnect();
            oscHarm4.disconnect();
            harmGain.disconnect();
            env.disconnect();
            pan.disconnect();
          } catch (_) {}
        };

        oscFund.start(start);
        oscHarm4.start(start);
        oscFund.stop(start + dur + 0.05);
        oscHarm4.stop(start + 0.2);

        nextMalletTime += [0.48, 0.72, 0.96, 1.44][Math.floor(Math.random() * 4)];
      }

      timer = setTimeout(scheduleMallets, 900);
    };

    scheduleMallets();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  /**
   * 10. Sub-Bass Pulsation (60 BPM — 1 battement par seconde) :
   * 100% matériel C++ via oscillateur continu modulé par LFO 1.0 Hz (zéro setTimeout, zéro saccade Bluetooth).
   */
  _createHeartbeatSubBass(destinationNode) {
    const now = this.ctx.currentTime;
    let subFreq = this.getHarmonicRootFreq() * 0.25;
    if (subFreq < 48) subFreq *= 2;

    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const pulseLfo = this.ctx.createOscillator();
    const pulseDepth = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(subFreq, now);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(110, now);

    // Pulsation 60 BPM (1.0 Hz) continue sur le thread audio C++
    env.gain.setValueAtTime(0.22, now);
    pulseLfo.type = 'sine';
    pulseLfo.frequency.setValueAtTime(1.0, now);
    pulseDepth.gain.setValueAtTime(0.19, now);

    pulseLfo.connect(pulseDepth);
    pulseDepth.connect(env.gain);

    osc.connect(lp);
    lp.connect(env);
    env.connect(destinationNode);

    osc.start(now);
    pulseLfo.start(now);

    return {
      stop: () => {
        try {
          osc.stop();
          pulseLfo.stop();
          osc.disconnect();
          pulseLfo.disconnect();
          pulseDepth.disconnect();
          lp.disconnect();
          env.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 11. Carillons Koshi (4 Éléments — Gamme Pentatonique Universelle) :
   * Produit de vrais accords cristallins harmoniques (Terre, Eau, Air, Feu)
   * qui se marient magnifiquement avec le Handpan et tous les fonds musicaux.
   */
  _createKoshiElementalChimes(destinationNode) {
    let active = true;
    let timer = null;
    let elemIdx = 0;

    // 4 accords élémentaires 100% pentatoniques (Terre, Eau, Air, Feu)
    const elementalChords = [
      [1.0, 1.25, 1.5, 2.0], // Terra
      [1.125, 1.5, 1.6667, 2.25], // Aqua
      [1.25, 1.5, 2.0, 2.5], // Aria
      [1.0, 1.5, 1.6667, 2.0] // Ignis
    ];

    const playKoshiChord = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const chord = elementalChords[elemIdx++ % elementalChords.length];

      chord.forEach((ratio, idx) => {
        const t = now + idx * (0.22 + Math.random() * 0.14);
        const freq = root * ratio * 2.0;
        const dur = 3.8;

        const oscFund = this.ctx.createOscillator();
        const oscOver = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        oscFund.type = 'sine';
        oscFund.frequency.setValueAtTime(freq, t);

        oscOver.type = 'sine';
        oscOver.frequency.setValueAtTime(freq * 2.0, t);
        overGain.gain.setValueAtTime(0.06, t);
        overGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);

        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.16, t + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        pan.pan.setValueAtTime((idx - 1.5) * 0.45, t);

        oscFund.connect(env);
        oscOver.connect(overGain);
        overGain.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        oscFund.start(t);
        oscOver.start(t);
        oscFund.stop(t + dur + 0.05);
        oscOver.stop(t + 1.0);
      });

      timer = setTimeout(playKoshiChord, 3800 + Math.random() * 2400);
    };

    playKoshiChord();

    return {
      stop: () => {
        active = false;
        if (timer) clearTimeout(timer);
      }
    };
  }

  // =========================================================================
  // 5. LECTEUR DE BOUCLES STUDIO HQ & GÉNÉRATEURS NATURE/COCON HYBRIDES
  // =========================================================================

  async _ensureStudioBufferLoaded(id) {
    if (this.decodedBuffers.has(id)) {
      return this.decodedBuffers.get(id);
    }
    const def = this.catalog[id];
    if (!def || this.missingFiles.has(id)) return null;

    const validUrl = await this._checkFileAvailable(def.src, def.altSrc);
    if (!validUrl) {
      this.missingFiles.add(id);
      return null;
    }
    try {
      const response = await fetch(validUrl);
      const arrayBuffer = await response.arrayBuffer();
      const rawBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      const seamlessBuffer = this._bakeSeamlessLoopBuffer(rawBuffer);
      this.decodedBuffers.set(id, seamlessBuffer);
      return seamlessBuffer;
    } catch (_) {
      this.missingFiles.add(id);
      return null;
    }
  }

  /**
   * Pré-synthétise un buffer stéréo bouclable de 10s contenant les gouttes sourdes sur toile de tente.
   * Élimine 100% des timers JavaScript rapides (45ms) et garantit zéro saccade en voiture / Bluetooth.
   */
  _getCanvasDropsBuffer() {
    if (this.synthLoopBuffers.has('canvas-drops')) {
      return this.synthLoopBuffers.get('canvas-drops');
    }
    const sr = this.ctx.sampleRate;
    const duration = 10;
    const len = sr * duration;
    const buffer = this.ctx.createBuffer(2, len, sr);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    let cursorSec = 0.02;
    while (cursorSec < duration) {
      const startSample = Math.floor(cursorSec * sr);
      const baseFreq = 135 + Math.random() * 145;
      const fStart = baseFreq * 1.35;
      const fEnd = baseFreq * 0.72;
      const dropDur = 0.055;
      const dropSamples = Math.floor(dropDur * sr);
      const attackSamples = Math.max(1, Math.floor(0.005 * sr));
      const amp = 0.09 + Math.random() * 0.12;

      const pan = Math.max(-1, Math.min(1, (Math.random() - 0.5) * 1.5));
      const angle = ((pan + 1) * Math.PI) / 4;
      const gainL = Math.cos(angle);
      const gainR = Math.sin(angle);

      let phase = 0;
      for (let s = 0; s < dropSamples; s++) {
        const progress = s / dropSamples;
        const freq = fStart * Math.pow(fEnd / fStart, Math.min(1, s / (0.045 * sr)));
        phase += (2 * Math.PI * freq) / sr;

        let env = 0;
        if (s < attackSamples) {
          env = amp * (s / attackSamples);
        } else {
          const decayProg = (s - attackSamples) / (dropSamples - attackSamples);
          env = amp * Math.pow(0.001, decayProg);
        }

        const sampleVal = Math.sin(phase) * env;
        const idx = (startSample + s) % len;
        left[idx] += sampleVal * gainL;
        right[idx] += sampleVal * gainR;
      }

      cursorSec += 0.045 + Math.random() * 0.11;
    }

    this.synthLoopBuffers.set('canvas-drops', buffer);
    return buffer;
  }

  /**
   * Pré-synthétise un buffer stéréo bouclable de 10s contenant les gouttes larges sur feuilles tropicales.
   * Fonctionne à 100% sur le thread C++ Web Audio sans aucun setTimeout pendant la lecture.
   */
  _getTropicalLeafDropsBuffer() {
    if (this.synthLoopBuffers.has('tropical-drops')) {
      return this.synthLoopBuffers.get('tropical-drops');
    }
    const sr = this.ctx.sampleRate;
    const duration = 10;
    const len = sr * duration;
    const buffer = this.ctx.createBuffer(2, len, sr);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    let cursorSec = 0.03;
    while (cursorSec < duration) {
      const startSample = Math.floor(cursorSec * sr);
      const dropFreq = 260 + Math.random() * 380;
      const dropDur = 0.075;
      const dropSamples = Math.floor(dropDur * sr);
      const attackSamples = Math.max(1, Math.floor(0.006 * sr));
      const peakSamples = Math.floor(0.028 * sr);
      const amp = 0.11 + Math.random() * 0.08;

      const pan = Math.max(-1, Math.min(1, (Math.random() - 0.5) * 1.6));
      const angle = ((pan + 1) * Math.PI) / 4;
      const gainL = Math.cos(angle);
      const gainR = Math.sin(angle);

      let phase = 0;
      for (let s = 0; s < dropSamples; s++) {
        let freq;
        if (s < peakSamples) {
          const p = s / peakSamples;
          freq = dropFreq * (0.85 + 0.6 * p);
        } else {
          const p = (s - peakSamples) / (dropSamples - peakSamples);
          freq = dropFreq * (1.45 - 0.75 * p);
        }
        phase += (2 * Math.PI * freq) / sr;

        let env = 0;
        if (s < attackSamples) {
          env = amp * (s / attackSamples);
        } else {
          const decayProg = (s - attackSamples) / (dropSamples - attackSamples);
          env = amp * Math.pow(0.001, decayProg);
        }

        const sampleVal = (Math.sin(phase) + 0.25 * Math.sin(phase * 2)) * env;
        const idx = (startSample + s) % len;
        left[idx] += sampleVal * gainL;
        right[idx] += sampleVal * gainR;
      }

      cursorSec += 0.065 + Math.random() * 0.14;
    }

    this.synthLoopBuffers.set('tropical-drops', buffer);
    return buffer;
  }

  async _createNatureSynthGenerator(synthType, destinationNode) {
    switch (synthType) {
      case 'rain-tent':
        return await this._createRainOnTent(destinationNode);
      case 'distant-thunder':
        return this._createDistantThunder(destinationNode);
      case 'tropical-rain':
        return await this._createTropicalRain(destinationNode);
      case 'underwater-abyss':
        return await this._createUnderwaterAbyss(destinationNode);
      case 'pine-wind':
        return this._createPineWind(destinationNode);
      case 'blizzard':
        return this._createMountainBlizzard(destinationNode);
      case 'singing-ice':
        return await this._createSingingIceLake(destinationNode);
      case 'cat-purr':
        return this._createCatPurr(destinationNode);
      case 'summer-night':
        return this._createSummerNightCrickets(destinationNode);
      case 'forest-birds':
        return this._createMorningForestBirds(destinationNode);
      case 'coffee-shop':
        return this._createCozyCoffeeShop(destinationNode);
      case 'night-train':
        return this._createNightTrainRails(destinationNode);
      case 'wind-chimes':
        return this._createBambooMetalWindChimes(destinationNode);
      default:
        return this._createColoredNoise('pink', destinationNode);
    }
  }

  /**
   * 1. Pluie sur une tente / vitre :
   * Son mat, sourd et ultra-sécurisant (effet « cocon » immédiat).
   * Filtre le vrai fichier rain.ogg (ou bruit rose/brun) à travers la résonance acoustique
   * d'une toile de tente tendue (160–340 Hz) + gouttes sourdes feutrées sur la toile.
   */
  async _createRainOnTent(destinationNode) {
    const stopCallbacks = [];

    // Filtre acoustique "intérieur de tente" (coupe les aigus sifflants, renforce le mat 180-320 Hz)
    const tentLowpass = this.ctx.createBiquadFilter();
    tentLowpass.type = 'lowpass';
    tentLowpass.frequency.setValueAtTime(340, this.ctx.currentTime);
    tentLowpass.Q.setValueAtTime(0.85, this.ctx.currentTime);

    const canvasBody = this.ctx.createBiquadFilter();
    canvasBody.type = 'peaking';
    canvasBody.frequency.setValueAtTime(175, this.ctx.currentTime);
    canvasBody.Q.setValueAtTime(1.1, this.ctx.currentTime);
    canvasBody.gain.setValueAtTime(5.5, this.ctx.currentTime);

    tentLowpass.connect(canvasBody);
    canvasBody.connect(destinationNode);

    const rainBuffer = await this._ensureStudioBufferLoaded('rain');
    if (rainBuffer) {
      const loopInst = this._startSeamlessBufferLoop(rainBuffer, tentLowpass);
      stopCallbacks.push(loopInst.stop);
    }

    // Lit continu de bruit brun/rose mat pour densifier l'effet cocon
    const warmBed = this._createColoredNoise('brown', tentLowpass);
    stopCallbacks.push(warmBed.stop);

    // Gouttes sourdes qui tapent la toile de tente (boucle matérielle C++ 100% fluide, zéro setTimeout)
    const dropsSrc = this.ctx.createBufferSource();
    dropsSrc.buffer = this._getCanvasDropsBuffer();
    dropsSrc.loop = true;
    dropsSrc.connect(tentLowpass);
    dropsSrc.start(0, Math.random() * 8.0);
    stopCallbacks.push(() => {
      try {
        dropsSrc.stop();
        dropsSrc.disconnect();
      } catch (_) {}
    });

    return {
      stop: () => {
        stopCallbacks.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
        try {
          tentLowpass.disconnect();
          canvasBody.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 2. Orage lointain (Grondements sourds 40–100 Hz) :
   * AUCUN éclair sec qui fait sursauter ! Uniquement le roulement grave et feutré
   * du tonnerre au loin (entre 40 et 100 Hz), qui se marie merveilleusement avec le bruit brun.
   */
  _createDistantThunder(destinationNode) {
    let active = true;
    let rumbleTimer = null;
    const activeNodes = new Set();

    // Tapis atmosphérique grave très doux (45–80 Hz)
    const bedFilter = this.ctx.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.frequency.setValueAtTime(78, this.ctx.currentTime);
    const bedGain = this.ctx.createGain();
    bedGain.gain.setValueAtTime(0.32, this.ctx.currentTime);
    bedFilter.connect(bedGain);
    bedGain.connect(destinationNode);

    const brownBed = this._createColoredNoise('brown', bedFilter);
    const sharedBrownBuf = this._getSharedNoiseBuffer('brown');

    const triggerRollingThunder = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const rollDuration = 6.0 + Math.random() * 3.5;

      // Utilise le buffer de bruit brun partagé (zéro allocation CPU en cours de lecture)
      const src = this.ctx.createBufferSource();
      src.buffer = sharedBrownBuf;
      src.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(52 + Math.random() * 28, now); // 52–80 Hz
      bandpass.Q.setValueAtTime(0.9, now);

      const safetyLowpass = this.ctx.createBiquadFilter();
      safetyLowpass.type = 'lowpass';
      safetyLowpass.frequency.setValueAtTime(102, now); // Coupe tout au-dessus de 100 Hz

      // Onde sub-grave de résonance nuageuse (46–68 Hz)
      const subOsc = this.ctx.createOscillator();
      subOsc.type = 'sine';
      const startFreq = 58 + Math.random() * 18;
      subOsc.frequency.setValueAtTime(startFreq, now);
      subOsc.frequency.exponentialRampToValueAtTime(38, now + rollDuration);

      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.28, now);

      // Enveloppe lente à double vague (roulement lointain progressif, zéro attaque brusque)
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.65, now + rollDuration * 0.28);
      env.gain.linearRampToValueAtTime(0.32, now + rollDuration * 0.48);
      env.gain.linearRampToValueAtTime(0.52, now + rollDuration * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, now + rollDuration);

      const pan = this.ctx.createStereoPanner();
      const startPan = (Math.random() - 0.5) * 1.2;
      pan.pan.setValueAtTime(startPan, now);
      pan.pan.linearRampToValueAtTime(-startPan * 0.6, now + rollDuration);

      src.connect(bandpass);
      bandpass.connect(safetyLowpass);
      subOsc.connect(subGain);
      subGain.connect(safetyLowpass);

      safetyLowpass.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      src.start(now, Math.random() * 6.0);
      subOsc.start(now);
      src.stop(now + rollDuration + 0.1);
      subOsc.stop(now + rollDuration + 0.1);

      activeNodes.add(src);
      activeNodes.add(subOsc);
      src.onended = () => activeNodes.delete(src);
      subOsc.onended = () => activeNodes.delete(subOsc);

      rumbleTimer = setTimeout(triggerRollingThunder, 6500 + Math.random() * 6500);
    };

    triggerRollingThunder();

    return {
      stop: () => {
        active = false;
        if (rumbleTimer) clearTimeout(rumbleTimer);
        brownBed.stop();
        activeNodes.forEach((n) => {
          try {
            n.stop();
            n.disconnect();
          } catch (_) {}
        });
        try {
          bedFilter.disconnect();
          bedGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 3. Pluie tropicale / Forêt humide :
   * Une pluie plus dense et chaude, avec de grosses gouttes qui tombent sur de larges feuilles.
   */
  async _createTropicalRain(destinationNode) {
    const stopCallbacks = [];

    const warmCanopyFilter = this.ctx.createBiquadFilter();
    warmCanopyFilter.type = 'lowpass';
    warmCanopyFilter.frequency.setValueAtTime(1350, this.ctx.currentTime);

    const humidityBody = this.ctx.createBiquadFilter();
    humidityBody.type = 'peaking';
    humidityBody.frequency.setValueAtTime(420, this.ctx.currentTime);
    humidityBody.Q.setValueAtTime(0.9, this.ctx.currentTime);
    humidityBody.gain.setValueAtTime(4.0, this.ctx.currentTime);

    warmCanopyFilter.connect(humidityBody);
    humidityBody.connect(destinationNode);

    const rainBuffer = await this._ensureStudioBufferLoaded('rain');
    if (rainBuffer) {
      const loopInst = this._startSeamlessBufferLoop(rainBuffer, warmCanopyFilter);
      stopCallbacks.push(loopInst.stop);
    } else {
      const pinkInst = this._createColoredNoise('pink', warmCanopyFilter);
      stopCallbacks.push(pinkInst.stop);
    }

    // Grosses gouttes chaudes sur larges feuilles (boucle matérielle C++ sans aucun setTimeout)
    const leafDropsSrc = this.ctx.createBufferSource();
    leafDropsSrc.buffer = this._getTropicalLeafDropsBuffer();
    leafDropsSrc.loop = true;

    const leafFilter = this.ctx.createBiquadFilter();
    leafFilter.type = 'lowpass';
    leafFilter.frequency.setValueAtTime(950, this.ctx.currentTime);

    leafDropsSrc.connect(leafFilter);
    leafFilter.connect(destinationNode);
    if (this.reverbNode) leafFilter.connect(this.reverbNode);

    leafDropsSrc.start(0, Math.random() * 8.0);
    stopCallbacks.push(() => {
      try {
        leafDropsSrc.stop();
        leafDropsSrc.disconnect();
        leafFilter.disconnect();
      } catch (_) {}
    });

    return {
      stop: () => {
        stopCallbacks.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
        try {
          warmCanopyFilter.disconnect();
          humidityBody.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 4. Profondeurs sous-marines (Abysses) :
   * Un son sourd, feutré, avec quelques bulles lentes. Exceptionnel pour couper totalement du monde extérieur.
   */
  async _createUnderwaterAbyss(destinationNode) {
    let active = true;
    let bubbleTimer = null;
    const now = this.ctx.currentTime;
    const stopCallbacks = [];

    // Filtre hydrophone sous-marin très feutré (< 165 Hz) modulé par un courant marin lent
    const abyssFilter = this.ctx.createBiquadFilter();
    abyssFilter.type = 'lowpass';
    abyssFilter.frequency.setValueAtTime(135, now);
    abyssFilter.Q.setValueAtTime(1.8, now);

    const currentLfo = this.ctx.createOscillator();
    const currentDepth = this.ctx.createGain();
    currentLfo.type = 'sine';
    currentLfo.frequency.setValueAtTime(0.08, now);
    currentDepth.gain.setValueAtTime(45, now);
    currentLfo.connect(currentDepth);
    currentDepth.connect(abyssFilter.frequency);
    currentLfo.start(now);

    // Bourdonnement sub-aquatique profond (54 Hz)
    const subDrone = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subDrone.type = 'sine';
    subDrone.frequency.setValueAtTime(54, now);
    subGain.gain.setValueAtTime(0.24, now);
    subDrone.connect(subGain);
    subGain.connect(destinationNode);
    subDrone.start(now);

    abyssFilter.connect(destinationNode);

    const wavesBuffer = await this._ensureStudioBufferLoaded('waves');
    if (wavesBuffer) {
      const waveLoop = this._startSeamlessBufferLoop(wavesBuffer, abyssFilter);
      stopCallbacks.push(waveLoop.stop);
    }
    const brownBed = this._createColoredNoise('brown', abyssFilter);
    stopCallbacks.push(brownBed.stop);

    // Bulles sous-marines lentes et feutrées
    const triggerSlowAbyssBubble = () => {
      if (!active || !this.ctx) return;
      const t = this.ctx.currentTime;
      const count = 1 + Math.floor(Math.random() * 3);

      for (let i = 0; i < count; i++) {
        const start = t + i * (0.18 + Math.random() * 0.22);
        const dur = 0.14 + Math.random() * 0.1;
        const base = 130 + Math.random() * 140;

        const osc = this.ctx.createOscillator();
        const lowpass = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        const pan = this.ctx.createStereoPanner();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 2.1, start + dur);

        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(380, start);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(0.12, start + dur * 0.25);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        pan.pan.setValueAtTime((Math.random() - 0.5) * 1.2, start);

        osc.connect(lowpass);
        lowpass.connect(env);
        env.connect(pan);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        osc.start(start);
        osc.stop(start + dur + 0.02);
      }

      bubbleTimer = setTimeout(triggerSlowAbyssBubble, 2400 + Math.random() * 3600);
    };

    triggerSlowAbyssBubble();

    return {
      stop: () => {
        active = false;
        if (bubbleTimer) clearTimeout(bubbleTimer);
        stopCallbacks.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
        try {
          currentLfo.stop();
          subDrone.stop();
          currentLfo.disconnect();
          subDrone.disconnect();
          abyssFilter.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 5. Vent dans les pins / Feuilles d'automne :
   * Un souffle doux et organique (proche du bruit rose) qui traverse les aiguilles de pins.
   */
  _createPineWind(destinationNode) {
    const now = this.ctx.currentTime;

    const filterPine = this.ctx.createBiquadFilter();
    filterPine.type = 'bandpass';
    filterPine.frequency.setValueAtTime(420, now);
    filterPine.Q.setValueAtTime(1.6, now);

    const filterLeaves = this.ctx.createBiquadFilter();
    filterLeaves.type = 'lowpass';
    filterLeaves.frequency.setValueAtTime(680, now);

    const lfo1 = this.ctx.createOscillator();
    const lfo1Depth = this.ctx.createGain();
    lfo1.type = 'sine';
    lfo1.frequency.setValueAtTime(0.09, now);
    lfo1Depth.gain.setValueAtTime(210, now);
    lfo1.connect(lfo1Depth);
    lfo1Depth.connect(filterPine.frequency);

    const lfo2 = this.ctx.createOscillator();
    const lfo2Depth = this.ctx.createGain();
    lfo2.type = 'sine';
    lfo2.frequency.setValueAtTime(0.05, now);
    lfo2Depth.gain.setValueAtTime(0.55, now);

    const panner = this.ctx.createStereoPanner();
    lfo2.connect(lfo2Depth);
    lfo2Depth.connect(panner.pan);

    const outGain = this.ctx.createGain();
    outGain.gain.setValueAtTime(0.75, now);

    filterPine.connect(filterLeaves);
    filterLeaves.connect(panner);
    panner.connect(outGain);
    outGain.connect(destinationNode);

    const pinkBed = this._createColoredNoise('pink', filterPine);
    lfo1.start(now);
    lfo2.start(now);

    return {
      stop: () => {
        pinkBed.stop();
        try {
          lfo1.stop();
          lfo2.stop();
          lfo1.disconnect();
          lfo2.disconnect();
          filterPine.disconnect();
          filterLeaves.disconnect();
          outGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 6. Blizzard / Vent d'altitude :
   * Plus sifflant et isolant, génial à mixer avec un feu de cheminée pour l'effet « chalet en haute montagne ».
   */
  _createMountainBlizzard(destinationNode) {
    const now = this.ctx.currentTime;

    // 1. Grondement sourd du vent contre les parois du chalet
    const lowWindFilter = this.ctx.createBiquadFilter();
    lowWindFilter.type = 'lowpass';
    lowWindFilter.frequency.setValueAtTime(240, now);
    lowWindFilter.connect(destinationNode);
    const brownWind = this._createColoredNoise('brown', lowWindFilter);

    // 2. Sifflement d'altitude résonant à deux rafales croisées
    const whistleA = this.ctx.createBiquadFilter();
    whistleA.type = 'bandpass';
    whistleA.frequency.setValueAtTime(640, now);
    whistleA.Q.setValueAtTime(4.8, now);

    const whistleB = this.ctx.createBiquadFilter();
    whistleB.type = 'bandpass';
    whistleB.frequency.setValueAtTime(920, now);
    whistleB.Q.setValueAtTime(5.5, now);

    const lfoA = this.ctx.createOscillator();
    const depthA = this.ctx.createGain();
    lfoA.type = 'sine';
    lfoA.frequency.setValueAtTime(0.12, now);
    depthA.gain.setValueAtTime(280, now);
    lfoA.connect(depthA);
    depthA.connect(whistleA.frequency);

    const lfoB = this.ctx.createOscillator();
    const depthB = this.ctx.createGain();
    lfoB.type = 'sine';
    lfoB.frequency.setValueAtTime(0.075, now);
    depthB.gain.setValueAtTime(340, now);
    lfoB.connect(depthB);
    depthB.connect(whistleB.frequency);

    const whistleGain = this.ctx.createGain();
    whistleGain.gain.setValueAtTime(0.48, now);

    whistleA.connect(whistleGain);
    whistleB.connect(whistleGain);
    whistleGain.connect(destinationNode);
    if (this.reverbNode) whistleGain.connect(this.reverbNode);

    const pinkWind = this._createColoredNoise('pink', whistleA);
    const pinkWind2 = this._createColoredNoise('pink', whistleB);

    lfoA.start(now);
    lfoB.start(now);

    return {
      stop: () => {
        brownWind.stop();
        pinkWind.stop();
        pinkWind2.stop();
        try {
          lfoA.stop();
          lfoB.stop();
          lfoA.disconnect();
          lfoB.disconnect();
          whistleA.disconnect();
          whistleB.disconnect();
          whistleGain.disconnect();
          lowWindFilter.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 7. Glace qui chante / Banquise qui craque :
   * Le son des lacs gelés : vibrations graves sous la glace + chants de dispersion acoustique
   * quasi-spatiaux + petits craquements cristallins (ice.ogg), hypnotique avec des nappes de synthé.
   */
  async _createSingingIceLake(destinationNode) {
    let active = true;
    let singTimer = null;
    const stopCallbacks = [];

    // 1. Vrais craquements cristallins du fichier ice.ogg
    const iceBuffer = await this._ensureStudioBufferLoaded('ice');
    if (iceBuffer) {
      const iceGain = this.ctx.createGain();
      iceGain.gain.setValueAtTime(0.55, this.ctx.currentTime);
      iceGain.connect(destinationNode);
      const iceLoop = this._startSeamlessBufferLoop(iceBuffer, iceGain);
      stopCallbacks.push(iceLoop.stop);
    }

    // 2. Résonance sous-glaciaire grave (vibration de la banquise 58 Hz)
    const subIce = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subIce.type = 'sine';
    subIce.frequency.setValueAtTime(58, this.ctx.currentTime);
    subGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    subIce.connect(subGain);
    subGain.connect(destinationNode);
    subIce.start(this.ctx.currentTime);

    // 3. "Chant des lacs gelés" (ondes de flexion dispersives caractéristiques de la glace)
    const triggerIceSong = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dur = 1.4 + Math.random() * 1.8;

      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();

      const startFreq = 480 + Math.random() * 520;
      const endFreq = 95 + Math.random() * 90;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14, now + dur * 0.2);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      pan.pan.setValueAtTime((Math.random() - 0.5) * 1.5, now);

      osc.connect(env);
      env.connect(pan);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
          pan.disconnect();
        } catch (_) {}
      };
      osc.start(now);
      osc.stop(now + dur + 0.05);

      singTimer = setTimeout(triggerIceSong, 2600 + Math.random() * 4200);
    };

    triggerIceSong();

    return {
      stop: () => {
        active = false;
        if (singTimer) clearTimeout(singTimer);
        stopCallbacks.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
        try {
          subIce.stop();
          subIce.disconnect();
          subGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 8. Ronronnement de chat (25 à 50 Hz) :
   * Sa vibration régulière (fondamentale 27.5 Hz + harmonique 55 Hz) modulée par un cycle
   * respiratoire félin naturel agit comme un calmant physique direct.
   */
  _createCatPurr(destinationNode) {
    const now = this.ctx.currentTime;

    // Fondamentale laryngée (27.5 Hz) + 2e harmonique (55 Hz) + timbre doux (82.5 Hz)
    const oscFund = this.ctx.createOscillator();
    const oscHarm2 = this.ctx.createOscillator();
    const oscHarm3 = this.ctx.createOscillator();

    oscFund.type = 'sine';
    oscFund.frequency.setValueAtTime(27.5, now);

    oscHarm2.type = 'triangle';
    oscHarm2.frequency.setValueAtTime(55.0, now);

    oscHarm3.type = 'sine';
    oscHarm3.frequency.setValueAtTime(82.5, now);

    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    const g3 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.52, now);
    g2.gain.setValueAtTime(0.32, now);
    g3.gain.setValueAtTime(0.12, now);

    const purrBodyFilter = this.ctx.createBiquadFilter();
    purrBodyFilter.type = 'lowpass';
    purrBodyFilter.frequency.setValueAtTime(135, now);

    // Cycle respiratoire du chat (~0.26 Hz = 3.8 secondes par inspiration/expiration)
    const breathLfo = this.ctx.createOscillator();
    const breathDepth = this.ctx.createGain();
    breathLfo.type = 'sine';
    breathLfo.frequency.setValueAtTime(0.26, now);
    breathDepth.gain.setValueAtTime(0.22, now);

    // Micro-vibration du ronronnement (27.5 Hz AM)
    const flutterLfo = this.ctx.createOscillator();
    const flutterDepth = this.ctx.createGain();
    flutterLfo.type = 'sine';
    flutterLfo.frequency.setValueAtTime(27.5, now);
    flutterDepth.gain.setValueAtTime(0.14, now);

    const masterPurrGain = this.ctx.createGain();
    masterPurrGain.gain.setValueAtTime(0.55, now);

    breathLfo.connect(breathDepth);
    breathDepth.connect(masterPurrGain.gain);
    flutterLfo.connect(flutterDepth);
    flutterDepth.connect(masterPurrGain.gain);

    // Souffle chaud feutré de la respiration féline
    const breathFilter = this.ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(210, now);
    breathFilter.Q.setValueAtTime(1.8, now);
    const breathNoiseGain = this.ctx.createGain();
    breathNoiseGain.gain.setValueAtTime(0.14, now);
    breathFilter.connect(breathNoiseGain);
    breathNoiseGain.connect(masterPurrGain);

    const softNoise = this._createColoredNoise('pink', breathFilter);

    oscFund.connect(g1);
    oscHarm2.connect(g2);
    oscHarm3.connect(g3);
    g1.connect(purrBodyFilter);
    g2.connect(purrBodyFilter);
    g3.connect(purrBodyFilter);
    purrBodyFilter.connect(masterPurrGain);
    masterPurrGain.connect(destinationNode);

    oscFund.start(now);
    oscHarm2.start(now);
    oscHarm3.start(now);
    breathLfo.start(now);
    flutterLfo.start(now);

    return {
      stop: () => {
        softNoise.stop();
        try {
          oscFund.stop();
          oscHarm2.stop();
          oscHarm3.stop();
          breathLfo.stop();
          flutterLfo.stop();
          oscFund.disconnect();
          oscHarm2.disconnect();
          oscHarm3.disconnect();
          masterPurrGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 9. Nuit d'été (Grillons et cigales douces) :
   * Chœur de grillons pré-synthétisé dans un buffer stéréo de 12s bouclé matériellement en C++ (`source.loop = true`).
   * Élimine 100% des timers JavaScript pendant la lecture en voiture / Bluetooth.
   */
  _getSummerCricketsBuffer() {
    if (this.synthLoopBuffers.has('summer-crickets')) {
      return this.synthLoopBuffers.get('summer-crickets');
    }

    const sr = this.ctx.sampleRate;
    const duration = 12.0;
    const totalSamples = Math.floor(sr * duration);
    const buffer = this.ctx.createBuffer(2, totalSamples, sr);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    let cursorSec = 0.08;
    while (cursorSec < duration - 0.25) {
      const baseFreq = 3250 + (Math.random() - 0.5) * 260;
      const panPos = Math.max(-1, Math.min(1, (Math.random() - 0.5) * 1.4));
      const angle = ((panPos + 1) * Math.PI) / 4;
      const gainL = Math.cos(angle);
      const gainR = Math.sin(angle);
      const pulses = 3 + Math.floor(Math.random() * 2);

      for (let p = 0; p < pulses; p++) {
        const pulseStartSample = Math.floor((cursorSec + p * 0.042) * sr);
        const pulseSamples = Math.floor(0.032 * sr);
        const attackSamples = Math.max(1, Math.floor(0.008 * sr));
        let phase = 0;

        for (let s = 0; s < pulseSamples; s++) {
          phase += (2 * Math.PI * baseFreq) / sr;
          const env =
            s < attackSamples
              ? 0.055 * (s / attackSamples)
              : 0.055 * Math.pow(0.001, (s - attackSamples) / (pulseSamples - attackSamples));
          const val = Math.sin(phase) * env;
          const idx = (pulseStartSample + s) % totalSamples;
          left[idx] += val * gainL;
          right[idx] += val * gainR;
        }
      }

      cursorSec += 0.38 + Math.random() * 0.48;
    }

    this.synthLoopBuffers.set('summer-crickets', buffer);
    return buffer;
  }

  _createSummerNightCrickets(destinationNode) {
    const now = this.ctx.currentTime;

    // 1. Tiédeur nocturne & cigales lointaines très douces
    const nightAirFilter = this.ctx.createBiquadFilter();
    nightAirFilter.type = 'bandpass';
    nightAirFilter.frequency.setValueAtTime(2600, now);
    nightAirFilter.Q.setValueAtTime(3.2, now);

    const warmthLowpass = this.ctx.createBiquadFilter();
    warmthLowpass.type = 'lowpass';
    warmthLowpass.frequency.setValueAtTime(3400, now);

    const airLfo = this.ctx.createOscillator();
    const airDepth = this.ctx.createGain();
    airLfo.type = 'sine';
    airLfo.frequency.setValueAtTime(0.18, now);
    airDepth.gain.setValueAtTime(0.06, now);

    const airGain = this.ctx.createGain();
    airGain.gain.setValueAtTime(0.1, now);
    airLfo.connect(airDepth);
    airDepth.connect(airGain.gain);

    nightAirFilter.connect(warmthLowpass);
    warmthLowpass.connect(airGain);
    airGain.connect(destinationNode);

    const nightBed = this._createColoredNoise('pink', nightAirFilter);
    airLfo.start(now);

    // 2. Chœur de grillons doux (boucle matérielle C++ 100% fluide, zéro setTimeout)
    const mellowFilter = this.ctx.createBiquadFilter();
    mellowFilter.type = 'lowpass';
    mellowFilter.frequency.setValueAtTime(3600, now);
    mellowFilter.connect(destinationNode);
    if (this.reverbNode) mellowFilter.connect(this.reverbNode);

    const cricketSource = this.ctx.createBufferSource();
    cricketSource.buffer = this._getSummerCricketsBuffer();
    cricketSource.loop = true;
    cricketSource.connect(mellowFilter);
    cricketSource.start(0, Math.random() * 6.0);

    return {
      stop: () => {
        nightBed.stop();
        try {
          cricketSource.stop();
          cricketSource.disconnect();
          airLfo.stop();
          airLfo.disconnect();
          nightAirFilter.disconnect();
          warmthLowpass.disconnect();
          airGain.disconnect();
          mellowFilter.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 10. Oiseaux de forêt au matin :
   * Chants doux et espacés (merle mélodieux, rouge-gorge, coucou au loin)
   * plutôt qu'une volière trop aiguë fatigante.
   */
  _createMorningForestBirds(destinationNode) {
    let active = true;
    let birdTimer = null;

    const triggerGentleBird = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime((Math.random() - 0.5) * 1.5, now);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      const choice = Math.random();

      if (choice < 0.36) {
        // 1. Coucou au loin ("Cou-cou" doux à la tierce mineure descendante : 660 Hz -> 528 Hz)
        const notes = [
          { freq: 659.25, offset: 0, dur: 0.24, amp: 0.11 },
          { freq: 528.0, offset: 0.34, dur: 0.36, amp: 0.095 }
        ];
        notes.forEach((n) => {
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.freq, now + n.offset);
          env.gain.setValueAtTime(0.0001, now + n.offset);
          env.gain.linearRampToValueAtTime(n.amp, now + n.offset + 0.035);
          env.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
          osc.connect(env);
          env.connect(pan);
          osc.start(now + n.offset);
          osc.stop(now + n.offset + n.dur + 0.02);
        });
      } else if (choice < 0.72) {
        // 2. Merle mélodieux (phrase flûtée grave et ronde entre 1050 Hz et 1550 Hz)
        const phraseNotes = 3 + Math.floor(Math.random() * 2);
        for (let i = 0; i < phraseNotes; i++) {
          const start = now + i * 0.24;
          const dur = 0.19;
          const f1 = 1050 + Math.random() * 420;
          const f2 = 1150 + Math.random() * 450;

          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f1, start);
          osc.frequency.exponentialRampToValueAtTime(f2, start + dur);

          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(0.09, start + 0.03);
          env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

          osc.connect(env);
          env.connect(pan);
          osc.start(start);
          osc.stop(start + dur + 0.02);
        }
      } else {
        // 3. Rouge-gorge doux au loin (petite goutte mélodique liquide)
        const steps = 3;
        for (let i = 0; i < steps; i++) {
          const start = now + i * 0.15;
          const dur = 0.12;
          const base = 1650 + i * 140;

          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base, start);
          osc.frequency.exponentialRampToValueAtTime(base * 0.88, start + dur);

          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(0.065, start + 0.02);
          env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

          osc.connect(env);
          env.connect(pan);
          osc.start(start);
          osc.stop(start + dur + 0.02);
        }
      }

      // Espacement naturel (3.2 à 6.5 secondes de calme entre les chants)
      birdTimer = setTimeout(triggerGentleBird, 3200 + Math.random() * 3400);
    };

    triggerGentleBird();

    return {
      stop: () => {
        active = false;
        if (birdTimer) clearTimeout(birdTimer);
      }
    };
  }

  /**
   * 11. Brouhaha de café feutré (Coffee Shop) :
   * Un murmure lointain de conversations incompréhensibles avec un léger tintement de tasses.
   * Stimule la concentration sans se sentir seul.
   */
  _createCozyCoffeeShop(destinationNode) {
    let active = true;
    let cupTimer = null;
    const now = this.ctx.currentTime;
    const stopNodes = [];

    // 4 flux de formants vocaux syllabiques feutrés (240 Hz - 780 Hz) = murmure humain indistinct et chaud
    const formantCenters = [260, 390, 540, 710];
    const masterMurmur = this.ctx.createBiquadFilter();
    masterMurmur.type = 'lowpass';
    masterMurmur.frequency.setValueAtTime(880, now);
    masterMurmur.connect(destinationNode);

    const pinkSource = this._createColoredNoise('pink', masterMurmur);

    formantCenters.forEach((center, idx) => {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(center, now);
      bp.Q.setValueAtTime(2.6, now);

      const syllabicLfo = this.ctx.createOscillator();
      const syllabicDepth = this.ctx.createGain();
      syllabicLfo.type = 'sine';
      syllabicLfo.frequency.setValueAtTime(1.8 + idx * 0.65, now);
      syllabicDepth.gain.setValueAtTime(75, now);
      syllabicLfo.connect(syllabicDepth);
      syllabicDepth.connect(bp.frequency);

      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime((idx - 1.5) * 0.45, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);

      const voiceBed = this._createColoredNoise('pink', bp);
      bp.connect(g);
      g.connect(pan);
      pan.connect(masterMurmur);

      syllabicLfo.start(now);
      stopNodes.push(() => {
        voiceBed.stop();
        syllabicLfo.stop();
        syllabicLfo.disconnect();
        bp.disconnect();
      });
    });

    // Tintements délicats de tasses en porcelaine et petites cuillères au loin
    const triggerPorcelainClink = () => {
      if (!active || !this.ctx) return;
      const t = this.ctx.currentTime;

      const base = 1850 + Math.random() * 650;
      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime((Math.random() - 0.5) * 1.3, t);
      pan.connect(destinationNode);
      if (this.reverbNode) pan.connect(this.reverbNode);

      [1.0, 2.38].forEach((ratio, idx) => {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio, t);

        const dur = idx === 0 ? 0.14 : 0.06;
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(idx === 0 ? 0.045 : 0.02, t + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        osc.connect(env);
        env.connect(pan);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });

      cupTimer = setTimeout(triggerPorcelainClink, 4500 + Math.random() * 6500);
    };

    triggerPorcelainClink();

    return {
      stop: () => {
        active = false;
        if (cupTimer) clearTimeout(cupTimer);
        pinkSource.stop();
        stopNodes.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
        try {
          masterMurmur.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 12. Train de nuit sur les rails :
   * Le « ta-dam, ta-dam » régulier et sourd d'un wagon-lit, pré-synthétisé dans une boucle matérielle
   * C++ (`source.loop = true`) de 6.6 secondes (4 cycles de 1.65s) sans aucun setTimeout.
   */
  _getNightTrainRailsBuffer() {
    if (this.synthLoopBuffers.has('night-train-rails')) {
      return this.synthLoopBuffers.get('night-train-rails');
    }

    const sr = this.ctx.sampleRate;
    const cycleSec = 1.65;
    const numCycles = 4;
    const totalSamples = Math.floor(sr * cycleSec * numCycles);
    const buffer = this.ctx.createBuffer(2, totalSamples, sr);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const beats = [
      { offset: 0.0, freq: 86, amp: 0.28, panL: 1.02, panR: 0.94 }, // "ta-"
      { offset: 0.17, freq: 71, amp: 0.34, panL: 0.96, panR: 1.02 }, // "-dam"
      { offset: 0.72, freq: 82, amp: 0.19, panL: 0.94, panR: 1.02 }, // bogie arrière "ta-"
      { offset: 0.89, freq: 68, amp: 0.23, panL: 1.02, panR: 0.96 } // "-dam"
    ];

    for (let c = 0; c < numCycles; c++) {
      const cycleStartSec = c * cycleSec;
      beats.forEach((b) => {
        const startSample = Math.floor((cycleStartSec + b.offset) * sr);
        const thumpDur = 0.115;
        const thumpSamples = Math.floor(thumpDur * sr);
        const attackSamples = Math.max(1, Math.floor(0.012 * sr));
        let phase = 0;
        let lpState = 0;

        for (let s = 0; s < thumpSamples; s++) {
          const t = s / sr;
          const freq = 42 + (b.freq - 42) * Math.exp(-t / 0.035);
          phase += (2 * Math.PI * freq) / sr;
          const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
          lpState = lpState * 0.82 + tri * 0.18;
          const env =
            s < attackSamples
              ? b.amp * (s / attackSamples)
              : b.amp * Math.pow(0.001, (s - attackSamples) / (thumpSamples - attackSamples));
          const val = lpState * env;
          const idx = (startSample + s) % totalSamples;
          left[idx] += val * b.panL;
          right[idx] += val * b.panR;
        }
      });
    }

    this.synthLoopBuffers.set('night-train-rails', buffer);
    return buffer;
  }

  _createNightTrainRails(destinationNode) {
    const now = this.ctx.currentTime;

    // 1. Roulement continu et sourd de l'intérieur du wagon-lit (60-140 Hz)
    const cabinLowpass = this.ctx.createBiquadFilter();
    cabinLowpass.type = 'lowpass';
    cabinLowpass.frequency.setValueAtTime(145, now);

    const swayLfo = this.ctx.createOscillator();
    const swayDepth = this.ctx.createGain();
    swayLfo.type = 'sine';
    swayLfo.frequency.setValueAtTime(0.35, now); // Bercement lent de la suspension
    swayDepth.gain.setValueAtTime(32, now);
    swayLfo.connect(swayDepth);
    swayDepth.connect(cabinLowpass.frequency);

    const cabinGain = this.ctx.createGain();
    cabinGain.gain.setValueAtTime(0.65, now);
    cabinLowpass.connect(cabinGain);
    cabinGain.connect(destinationNode);

    const cabinBrown = this._createColoredNoise('brown', cabinLowpass);
    swayLfo.start(now);

    // 2. Le fameux « ta-dam... ta-dam... » régulier et sourd des joints de rails (100% boucle C++ matérielle)
    const railSource = this.ctx.createBufferSource();
    railSource.buffer = this._getNightTrainRailsBuffer();
    railSource.loop = true;
    railSource.connect(destinationNode);
    railSource.start(0);

    return {
      stop: () => {
        cabinBrown.stop();
        try {
          railSource.stop();
          railSource.disconnect();
          swayLfo.stop();
          swayLfo.disconnect();
          cabinLowpass.disconnect();
          cabinGain.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * 13. Carillons éoliens (Bambou & Métal doux) :
   * Quelques notes pentatoniques aléatoires portées par le vent, auto-accordées
   * à la fréquence sacrée active.
   */
  _createBambooMetalWindChimes(destinationNode) {
    let active = true;
    let chimeTimer = null;
    const pentatonicRatios = [1.0, 1.125, 1.25, 1.5, 1.6667, 2.0, 2.25, 2.5];

    const triggerChimeGust = () => {
      if (!active || !this.ctx) return;
      const now = this.ctx.currentTime;
      const root = this.getHarmonicRootFreq();
      const notesInGust = 1 + Math.floor(Math.random() * 3);

      for (let i = 0; i < notesInGust; i++) {
        const start = now + i * (0.16 + Math.random() * 0.28);
        const ratio = pentatonicRatios[Math.floor(Math.random() * pentatonicRatios.length)];
        const isBamboo = Math.random() < 0.45;

        const pan = this.ctx.createStereoPanner();
        pan.pan.setValueAtTime((Math.random() - 0.5) * 1.4, start);
        pan.connect(destinationNode);
        if (this.reverbNode) pan.connect(this.reverbNode);

        if (isBamboo) {
          // Carillon en bambou creux (son boisé chaud et court)
          const freq = root * ratio * 1.5;
          const osc = this.ctx.createOscillator();
          const bp = this.ctx.createBiquadFilter();
          const env = this.ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, start);

          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(freq, start);
          bp.Q.setValueAtTime(4.0, start);

          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(0.18, start + 0.006);
          env.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

          osc.connect(bp);
          bp.connect(env);
          env.connect(pan);
          osc.start(start);
          osc.stop(start + 0.45);
        } else {
          // Carillon en métal doux (Koshi / tube résonant cristallin mais feutré)
          const freq = root * ratio * 2.0;
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const env = this.ctx.createGain();

          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(freq, start);
          osc2.frequency.setValueAtTime(freq * 2.756, start);

          const g2 = this.ctx.createGain();
          g2.gain.setValueAtTime(0.04, start);
          g2.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);

          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(0.14, start + 0.012);
          env.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);

          osc1.connect(env);
          osc2.connect(g2);
          g2.connect(env);
          env.connect(pan);

          osc1.start(start);
          osc2.start(start);
          osc1.stop(start + 2.7);
          osc2.stop(start + 0.45);
        }
      }

      chimeTimer = setTimeout(triggerChimeGust, 2400 + Math.random() * 3800);
    };

    triggerChimeGust();

    return {
      stop: () => {
        active = false;
        if (chimeTimer) clearTimeout(chimeTimer);
      }
    };
  }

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
          const rawBuffer = await this.ctx.decodeAudioData(arrayBuffer);
          const seamlessBuffer = this._bakeSeamlessLoopBuffer(rawBuffer);
          this.decodedBuffers.set(def.id, seamlessBuffer);
          this.missingFiles.delete(def.id);
          return this._startSeamlessBufferLoop(seamlessBuffer, destinationNode);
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

  /**
   * Charge (avec cache LRU plafonné à 2 pistes pour préserver la RAM mobile en voiture)
   * une vraie musique Zen libre de droits et injecte en temps réel un « Passage d'Onde »
   * neuronal 100% matériel C++ (style Brain.fm / Endel) :
   * 1. Accordage naturel 432 Hz véritable (`playbackRate = 432 / 440`, zéro artefact de phase)
   * 2. Modulation spectrale douce du filtre harmonique à la fréquence de l'onde (Alpha/Silva/Schumann/Thêta/Delta)
   * 3. Pulsation d'amplitude isochrone veloutée (fonctionne aussi bien sur les haut-parleurs de voiture qu'au casque)
   * 4. Bercement spatial bilatéral gauche-droite lent + sous-porteuse binaurale chaude
   */
  async _loadZenMusicBuffer(def) {
    if (this.zenMusicBuffers.has(def.id)) {
      const existing = this.zenMusicBuffers.get(def.id);
      // Rafraîchit l'ordre LRU
      this.zenMusicBuffers.delete(def.id);
      this.zenMusicBuffers.set(def.id, existing);
      return existing;
    }

    const response = await fetch(def.src);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const rawBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    const seamlessBuffer = this._bakeSeamlessLoopBuffer(rawBuffer, 2.4);

    // Éviction LRU : garde au maximum 2 longues pistes musicales décodées en RAM
    if (this.zenMusicBuffers.size >= 2) {
      for (const oldestKey of this.zenMusicBuffers.keys()) {
        if (!this.activeNodes.has(oldestKey)) {
          this.zenMusicBuffers.delete(oldestKey);
          break;
        }
      }
    }

    this.zenMusicBuffers.set(def.id, seamlessBuffer);
    return seamlessBuffer;
  }

  async _createZenMusicWithWave(def, destinationNode) {
    let audioBuffer = null;
    try {
      audioBuffer = await this._loadZenMusicBuffer(def);
    } catch (_) {
      this.missingFiles.add(def.id);
      const fallback = this._createAmbientPad(destinationNode);
      return { ...fallback, isFallback: true };
    }

    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.loop = true;

    // 1. Filtre harmonique sculpté par l'onde cérébrale (entraînement neuronal spectral)
    const waveFilter = this.ctx.createBiquadFilter();
    waveFilter.type = 'lowpass';
    waveFilter.Q.setValueAtTime(0.85, now);

    const filterLfo = this.ctx.createOscillator();
    const filterDepth = this.ctx.createGain();
    filterLfo.type = 'sine';
    filterLfo.connect(filterDepth);
    filterDepth.connect(waveFilter.frequency);

    // 2. Modulation d'amplitude isochrone douce (efficace même sur haut-parleurs auto !)
    const ampGate = this.ctx.createGain();
    const ampLfo = this.ctx.createOscillator();
    const ampDepth = this.ctx.createGain();
    ampLfo.type = 'sine';
    ampLfo.connect(ampDepth);
    ampDepth.connect(ampGate.gain);

    // 3. Bercement stéréo bilatéral lent (gauche <-> droite apaisant)
    const spatialPan = this.ctx.createStereoPanner();
    const spatialLfo = this.ctx.createOscillator();
    const spatialDepth = this.ctx.createGain();
    spatialLfo.type = 'sine';
    spatialLfo.connect(spatialDepth);
    spatialDepth.connect(spatialPan.pan);

    // Légère réverbération soyeuse pour lier l'ondulation
    const reverbSend = this.ctx.createGain();
    reverbSend.gain.setValueAtTime(0.18, now);

    source.connect(waveFilter);
    waveFilter.connect(ampGate);
    ampGate.connect(spatialPan);
    spatialPan.connect(destinationNode);
    if (this.reverbNode) {
      spatialPan.connect(reverbSend);
      reverbSend.connect(this.reverbNode);
    }

    // 4. Sous-lit binaural chaud accordé (subtil au casque, imperceptiblement rond en voiture)
    const binLeft = this.ctx.createOscillator();
    const binRight = this.ctx.createOscillator();
    const panL = this.ctx.createStereoPanner();
    const panR = this.ctx.createStereoPanner();
    const binBus = this.ctx.createGain();

    binLeft.type = 'sine';
    binRight.type = 'sine';
    panL.pan.setValueAtTime(-1, now);
    panR.pan.setValueAtTime(1, now);

    binLeft.connect(panL);
    panL.connect(binBus);
    binRight.connect(panR);
    panR.connect(binBus);
    binBus.connect(destinationNode);

    const applyConfig = (cfg, rampSec = 0.18) => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const modeDef = ZEN_WAVE_MODES[cfg.mode] || ZEN_WAVE_MODES['alpha-10'];
      const amt = cfg.mode === 'pure' ? 0 : Math.max(0, Math.min(1, cfg.intensity));
      const targetRate = cfg.tune432 ? 432 / 440 : 1.0;

      source.playbackRate.cancelScheduledValues(t);
      source.playbackRate.setValueAtTime(source.playbackRate.value, t);
      source.playbackRate.linearRampToValueAtTime(targetRate, t + rampSec);

      const cutoff = amt > 0 ? modeDef.baseCutoff + (1 - amt) * 2600 : 14000;
      waveFilter.frequency.cancelScheduledValues(t);
      waveFilter.frequency.setValueAtTime(waveFilter.frequency.value || cutoff, t);
      waveFilter.frequency.linearRampToValueAtTime(cutoff, t + rampSec);

      const beat = Math.max(0.5, modeDef.beatFreq || 8.0);
      filterLfo.frequency.setValueAtTime(beat, t);
      ampLfo.frequency.setValueAtTime(beat, t);

      filterDepth.gain.cancelScheduledValues(t);
      filterDepth.gain.setValueAtTime(filterDepth.gain.value, t);
      filterDepth.gain.linearRampToValueAtTime(modeDef.filterSweep * amt, t + rampSec);

      const modAmp = modeDef.ampDepth * amt;
      ampGate.gain.cancelScheduledValues(t);
      ampGate.gain.setValueAtTime(ampGate.gain.value || 1.0, t);
      ampGate.gain.linearRampToValueAtTime(1.0 - modAmp * 0.85, t + rampSec);

      ampDepth.gain.cancelScheduledValues(t);
      ampDepth.gain.setValueAtTime(ampDepth.gain.value, t);
      ampDepth.gain.linearRampToValueAtTime(modAmp, t + rampSec);

      spatialLfo.frequency.setValueAtTime(modeDef.panRate || 0.08, t);
      spatialDepth.gain.cancelScheduledValues(t);
      spatialDepth.gain.setValueAtTime(spatialDepth.gain.value, t);
      spatialDepth.gain.linearRampToValueAtTime(modeDef.panWidth * amt, t + rampSec);

      const carrier = (modeDef.carrierFreq || 108.0) * (cfg.tune432 ? 1.0 : 440 / 432);
      binLeft.frequency.setValueAtTime(carrier, t);
      binRight.frequency.setValueAtTime(carrier + (modeDef.beatFreq || 0), t);

      binBus.gain.cancelScheduledValues(t);
      binBus.gain.setValueAtTime(binBus.gain.value || 0.0001, t);
      binBus.gain.linearRampToValueAtTime(Math.max(0.0001, modeDef.subAmp * amt), t + rampSec);
    };

    // Initialisation immédiate sans rampe
    applyConfig(this.zenWaveConfig, 0.02);

    source.start(now);
    filterLfo.start(now);
    ampLfo.start(now);
    spatialLfo.start(now);
    binLeft.start(now);
    binRight.start(now);

    return {
      isFallback: false,
      updateWave: (newCfg) => applyConfig(newCfg, 0.18),
      stop: () => {
        try {
          source.stop();
          filterLfo.stop();
          ampLfo.stop();
          spatialLfo.stop();
          binLeft.stop();
          binRight.stop();
          source.disconnect();
          filterLfo.disconnect();
          ampLfo.disconnect();
          spatialLfo.disconnect();
          binLeft.disconnect();
          binRight.disconnect();
          waveFilter.disconnect();
          ampGate.disconnect();
          spatialPan.disconnect();
          reverbSend.disconnect();
          binBus.disconnect();
        } catch (_) {}
      }
    };
  }

  /**
   * Pré-calcule une seule fois en mémoire le fondu enchaîné (crossfade C1-continu en cosinus)
   * entre la fin et le début d'un AudioBuffer.
   * Permet ensuite d'utiliser un unique `AudioBufferSourceNode` avec `source.loop = true`
   * géré à 100% par le thread matériel C++ Web Audio (zéro setTimeout, zéro micro-coupure en voiture !).
   */
  _bakeSeamlessLoopBuffer(rawBuffer, maxFadeSec = 1.8) {
    const numChannels = rawBuffer.numberOfChannels;
    const sampleRate = rawBuffer.sampleRate;
    const totalSamples = rawBuffer.length;
    const fadeSamples = Math.min(
      Math.floor(sampleRate * maxFadeSec),
      Math.floor(totalSamples * 0.22)
    );

    if (fadeSamples < 128 || totalSamples <= fadeSamples * 2) {
      return rawBuffer;
    }

    const loopLength = totalSamples - fadeSamples;
    const seamless = this.ctx.createBuffer(numChannels, loopLength, sampleRate);

    for (let ch = 0; ch < numChannels; ch++) {
      const src = rawBuffer.getChannelData(ch);
      const dst = seamless.getChannelData(ch);

      // Zone 1 [0 .. fadeSamples - 1] : transition douce entre la fin [totalSamples - fadeSamples ..] et le début [0 ..]
      for (let i = 0; i < fadeSamples; i++) {
        const alpha = i / fadeSamples;
        const wIn = 0.5 - 0.5 * Math.cos(Math.PI * alpha);
        const wOut = 1.0 - wIn;
        dst[i] = src[totalSamples - fadeSamples + i] * wOut + src[i] * wIn;
      }

      // Zone 2 [fadeSamples .. loopLength - 1] : copie directe
      // À la jonction loopLength - 1 -> 0, dst[loopLength - 1] = src[totalSamples - fadeSamples - 1]
      // et dst[0] = src[totalSamples - fadeSamples], soit deux échantillons consécutifs exacts !
      for (let i = fadeSamples; i < loopLength; i++) {
        dst[i] = src[i];
      }
    }

    return seamless;
  }

  _startSeamlessBufferLoop(audioBuffer, destinationNode) {
    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.loop = true;
    source.connect(destinationNode);
    source.start(0);

    return {
      isFallback: false,
      stop: () => {
        try {
          source.stop();
          source.disconnect();
        } catch (_) {}
      }
    };
  }

  // =========================================================================
  // 6. ARCHITECTURE LECTURE ÉCRAN ÉTEINT / VEILLE & BLUETOOTH VOITURE (A2DP / CARPLAY / ANDROID AUTO)
  // =========================================================================

  /**
   * Génère un flux WAV PCM 16-bit STÉRÉO à 44100 Hz (standard CD / Bluetooth A2DP automobile)
   * de 24 secondes avec un micro-dither thermique triangulaire (±2 LSB, -84 dB, inaudible).
   * Pourquoi 44100 Hz Stéréo au lieu de 8000 Hz Mono ?
   * En voiture (Bluetooth A2DP, CarPlay, Android Auto), un flux <audio> à 8000 Hz Mono est
   * interprété comme un flux téléphonique mains-libres (profil HFP/SCO) et entre en conflit
   * de rééchantillonnage permanent avec l'AudioContext stéréo 44.1/48 kHz, provoquant des
   * saccades continues ! En 44.1 kHz Stéréo, les deux flux partagent le même pipeline A2DP.
   */
  _initBackgroundPersistence() {
    const sampleRate = 44100;
    const numChannels = 2;
    const seconds = 20;
    const numFrames = sampleRate * seconds;
    const dataBytes = numFrames * numChannels * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true); // Stéréo (2 canaux) compatible A2DP
    view.setUint32(24, sampleRate, true); // 44100 Hz
    view.setUint32(28, sampleRate * numChannels * 2, true); // ByteRate
    view.setUint16(32, numChannels * 2, true); // BlockAlign (4 octets)
    view.setUint16(34, 16, true); // 16-bit
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    // Dither thermique TPDF ±24 LSB à moyenne nulle (zéro DC offset) :
    // Avec audio.volume = 0.05, l'amplitude finale est ±1.2 LSB (-86 dBFS) :
    // 1. 100% inaudible à l'oreille (aucun grondement dans le subwoofer de la voiture)
    // 2. Strictement non-nul après quantification 16-bit pour que le détecteur de silence
    //    d'iOS/Android ne suspende JAMAIS le flux toutes les secondes en Bluetooth !
    const pcm = new Int16Array(buffer, 44, numFrames * numChannels);
    const fadeFrames = 4096;
    for (let f = 0; f < numFrames; f++) {
      let env = 1.0;
      if (f < fadeFrames) {
        env = 0.5 - 0.5 * Math.cos((Math.PI * f) / fadeFrames);
      } else if (f >= numFrames - fadeFrames) {
        env = 0.5 - 0.5 * Math.cos((Math.PI * (numFrames - 1 - f)) / fadeFrames);
      }
      const ditherL = Math.round((Math.random() - Math.random()) * 24 * env);
      const ditherR = Math.round((Math.random() - Math.random()) * 24 * env);
      pcm[f * 2] = ditherL === 0 ? 2 : ditherL;
      pcm[f * 2 + 1] = ditherR === 0 ? -2 : ditherR;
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
    audio.volume = 0.05;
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

/**
 * Moteur Audio-Guidé "Yeux Fermés" (100% Web Audio API)
 * Fonctionne seul ou superposé aux mix sonores en cours de lecture :
 * - Souffle / Vague respiratoire (Bruit rose filtré passe-bas : 180 Hz -> 750 Hz à l'inspi, 750 Hz -> 140 Hz à l'expi)
 * - Drone harmonique doux pendant les phases d'apnée (rétention)
 * - Clochette cristalline de transition à chaque phase (528 Hz inspi, 432 Hz apnée, 396 Hz expi)
 * - Bol chantant de fin de séance avec fondu sonore doux
 */
export class BreathingAudioGuide {
  constructor(soundEngine) {
    this.engine = soundEngine;
    this.isEnabled = true;
    this.guideVolume = 0.65;
    this.isRunning = false;

    this.masterGuideGain = null;
    this.breathNoiseInstance = null;
    this.breathFilter = null;
    this.breathWaveGain = null;
    this.holdDroneOsc1 = null;
    this.holdDroneOsc2 = null;
    this.holdDroneGain = null;
  }

  async start() {
    await this.engine.initContext();
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    if (!this.engine.isGlobalPlaying) {
      this.engine.isGlobalPlaying = true;
      this.engine._rampGain(this.engine.masterGain.gain, this.engine.userMasterVolume, 0.25);
    }
    this.engine._startBackgroundKeepAlive();

    if (this.isRunning) {
      this.stop(0.05);
    }

    this.isRunning = true;

    this.masterGuideGain = ctx.createGain();
    this.masterGuideGain.gain.setValueAtTime(this.isEnabled ? this.guideVolume : 0.0001, now);
    this.masterGuideGain.connect(this.engine.compressor);

    // 1. Souffle / Vague respiratoire (Bruit rose doux -> BiquadFilterNode passe-bas)
    this.breathFilter = ctx.createBiquadFilter();
    this.breathFilter.type = 'lowpass';
    this.breathFilter.frequency.setValueAtTime(180, now);
    this.breathFilter.Q.setValueAtTime(1.3, now);

    this.breathWaveGain = ctx.createGain();
    this.breathWaveGain.gain.setValueAtTime(0.0001, now);

    this.breathFilter.connect(this.breathWaveGain);
    this.breathWaveGain.connect(this.masterGuideGain);

    this.breathNoiseInstance = this.engine._createColoredNoise('pink', this.breathFilter);

    // 2. Léger drone harmonique stable pour les phases d'apnée (rétention)
    const root = 216; // Sous-octave de 432 Hz
    this.holdDroneOsc1 = ctx.createOscillator();
    this.holdDroneOsc2 = ctx.createOscillator();
    this.holdDroneGain = ctx.createGain();

    this.holdDroneOsc1.type = 'sine';
    this.holdDroneOsc2.type = 'triangle';
    this.holdDroneOsc1.frequency.setValueAtTime(root, now);
    this.holdDroneOsc2.frequency.setValueAtTime(root * 1.5, now);

    const droneLowpass = ctx.createBiquadFilter();
    droneLowpass.type = 'lowpass';
    droneLowpass.frequency.setValueAtTime(360, now);

    this.holdDroneGain.gain.setValueAtTime(0.0001, now);

    this.holdDroneOsc1.connect(droneLowpass);
    this.holdDroneOsc2.connect(droneLowpass);
    droneLowpass.connect(this.holdDroneGain);
    this.holdDroneGain.connect(this.masterGuideGain);
    if (this.engine.reverbNode) {
      this.holdDroneGain.connect(this.engine.reverbNode);
    }

    this.holdDroneOsc1.start(now);
    this.holdDroneOsc2.start(now);
  }

  setEnabled(enabled) {
    this.isEnabled = Boolean(enabled);
    if (this.masterGuideGain && this.engine.ctx) {
      this.engine._rampGain(
        this.masterGuideGain.gain,
        this.isEnabled ? this.guideVolume : 0.0001,
        0.18
      );
    }
  }

  setVolume(vol) {
    this.guideVolume = Math.max(0, Math.min(1, Number(vol)));
    if (this.masterGuideGain && this.engine.ctx && this.isEnabled) {
      this.engine._rampGain(this.masterGuideGain.gain, this.guideVolume, 0.12);
    }
  }

  /**
   * Déclenche la vague sonore et la clochette correspondant à la phase respiratoire :
   * - 'inhale'      : ouvre le filtre de 180 Hz à 750 Hz + clochette 528 Hz
   * - 'inhale1'     : 1re inspi du soupir physiologique (180 Hz -> 560 Hz) + clochette 528 Hz
   * - 'inhale2'     : 2e reprise haute du soupir (560 Hz -> 820 Hz) + clochette 660 Hz
   * - 'holdFull'    : maintient le drone harmonique stable + clochette 432 Hz
   * - 'exhale'      : referme le filtre de 750 Hz à 140 Hz + clochette 396 Hz
   * - 'holdEmpty'   : maintient le drone harmonique calme + clochette 432 Hz
   */
  triggerPhase(phaseType, durationSeconds) {
    if (!this.isRunning || !this.engine.ctx) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const dur = Math.max(0.2, durationSeconds);

    // 1. Clochette cristalline de transition
    if (phaseType === 'inhale' || phaseType === 'inhale1') {
      this._playTransitionChime(528.0, 0.2);
    } else if (phaseType === 'inhale2') {
      this._playTransitionChime(660.0, 0.16);
    } else if (phaseType === 'holdFull' || phaseType === 'holdEmpty') {
      this._playTransitionChime(432.0, 0.15);
    } else if (phaseType === 'exhale') {
      this._playTransitionChime(396.0, 0.2);
    }

    // 2. Sculpture du souffle et du drone
    if (!this.breathFilter || !this.breathWaveGain || !this.holdDroneGain) return;

    this.breathFilter.frequency.cancelScheduledValues(now);
    this.breathWaveGain.gain.cancelScheduledValues(now);
    this.holdDroneGain.gain.cancelScheduledValues(now);

    const currentFreq = Math.max(120, this.breathFilter.frequency.value || 180);
    this.breathFilter.frequency.setValueAtTime(currentFreq, now);
    this.breathWaveGain.gain.setValueAtTime(Math.max(0.0001, this.breathWaveGain.gain.value), now);
    this.holdDroneGain.gain.setValueAtTime(Math.max(0.0001, this.holdDroneGain.gain.value), now);

    if (phaseType === 'inhale') {
      this.holdDroneGain.gain.linearRampToValueAtTime(0.02, now + 0.35);
      this.breathFilter.frequency.setValueAtTime(180, now);
      this.breathFilter.frequency.exponentialRampToValueAtTime(750, now + dur);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.38, now + dur * 0.75);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.22, now + dur);
    } else if (phaseType === 'inhale1') {
      this.holdDroneGain.gain.linearRampToValueAtTime(0.02, now + 0.25);
      this.breathFilter.frequency.setValueAtTime(180, now);
      this.breathFilter.frequency.exponentialRampToValueAtTime(560, now + dur);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.32, now + dur * 0.85);
    } else if (phaseType === 'inhale2') {
      this.breathFilter.frequency.setValueAtTime(560, now);
      this.breathFilter.frequency.exponentialRampToValueAtTime(820, now + dur);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.42, now + dur * 0.75);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.24, now + dur);
    } else if (phaseType === 'exhale') {
      this.holdDroneGain.gain.linearRampToValueAtTime(0.015, now + 0.4);
      this.breathFilter.frequency.setValueAtTime(750, now);
      this.breathFilter.frequency.exponentialRampToValueAtTime(140, now + dur);
      this.breathWaveGain.gain.linearRampToValueAtTime(0.32, now + 0.3);
      this.breathWaveGain.gain.exponentialRampToValueAtTime(0.025, now + dur);
    } else if (phaseType === 'holdFull' || phaseType === 'holdEmpty') {
      // Phase d'apnée : apaise le bruit de souffle et maintient le léger drone harmonique stable
      this.breathWaveGain.gain.linearRampToValueAtTime(0.015, now + 0.35);
      this.breathFilter.frequency.exponentialRampToValueAtTime(260, now + 0.5);
      this.holdDroneGain.gain.linearRampToValueAtTime(0.14, now + 0.45);
      this.holdDroneGain.gain.setValueAtTime(0.14, now + Math.max(0.5, dur - 0.3));
    }
  }

  _playTransitionChime(freq, peakAmp = 0.18) {
    if (!this.engine.ctx || !this.masterGuideGain) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const dur = 1.45;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const env = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.05, now);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakAmp, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(this.masterGuideGain);
    if (this.engine.reverbNode) {
      env.connect(this.engine.reverbNode);
    }

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + 0.4);
  }

  playCompletionBowl() {
    if (!this.engine.ctx) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const bowlFreqs = [432.0, 648.0, 864.0];

    const bowlMaster = ctx.createGain();
    bowlMaster.gain.setValueAtTime(this.isEnabled ? this.guideVolume : 0.4, now);
    bowlMaster.connect(this.engine.compressor);
    if (this.engine.reverbNode) {
      bowlMaster.connect(this.engine.reverbNode);
    }

    bowlFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const dur = 5.5 - idx * 0.8;
      const amp = 0.24 / (idx + 1);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(env);
      env.connect(bowlMaster);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });
  }

  stop(fadeSeconds = 0.6) {
    if (!this.isRunning) return;
    this.isRunning = false;

    const ctx = this.engine.ctx;
    const masterRef = this.masterGuideGain;
    const noiseRef = this.breathNoiseInstance;
    const d1 = this.holdDroneOsc1;
    const d2 = this.holdDroneOsc2;

    if (ctx && masterRef) {
      const now = ctx.currentTime;
      masterRef.gain.cancelScheduledValues(now);
      masterRef.gain.setValueAtTime(masterRef.gain.value, now);
      masterRef.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
    }

    setTimeout(() => {
      try {
        if (noiseRef) noiseRef.stop();
        if (d1) {
          d1.stop();
          d1.disconnect();
        }
        if (d2) {
          d2.stop();
          d2.disconnect();
        }
        if (masterRef) masterRef.disconnect();
      } catch (_) {}
    }, Math.ceil(fadeSeconds * 1000) + 40);

    if (this.engine.activeNodes.size === 0) {
      this.engine.isGlobalPlaying = false;
      this.engine._stopBackgroundKeepAlive();
    }
  }
}
