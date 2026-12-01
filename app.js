/**
 * app.js
 * Contrôleur UI Mobile-First : Carrousel latéral d'ambiances, Carte explicative dynamique,
 * Méthode Silva (10 Hz & 7.5 Hz), Fonds Musicaux Auto-Accordés & Maintien en veille
 */

import { SoundEngine, ZEN_WAVE_MODES } from './audio-engine.js';

const STORAGE_KEYS = {
  USER_NAME: 'aether_user_name_v1',
  FAVORITE_MIXES: 'aether_favorite_mixes_v4',
  MASTER_VOLUME: 'aether_master_volume_v1',
  ZEN_WAVE_CONFIG: 'aether_zen_wave_config_v1'
};

// Ambiances combinées avec noms épurés (sans Hz dans le bouton) + explication claire de leurs bienfaits
const DEFAULT_PRESET_MIXES = [
  {
    id: 'preset-jungle-zen-wave',
    emoji: '🌿',
    shortName: 'Jungle & Instant Zen',
    tag: 'Onde Silva 7,5 Hz',
    benefit: 'Idéal pour : Évasion profonde, vraie jungle & handpan modulé',
    description:
      'Combine la vraie musique « Instant Zen » (Tongue Drum & Cordes en 432 Hz traversée par l’onde Silva 7,5 Hz) avec un véritable enregistrement de Jungle Tropicale humide.',
    isBuiltin: true,
    waveMode: 'silva-75',
    mix: {
      'zen-that-zen-moment': 0.58,
      'real-jungle-rainforest': 0.46
    }
  },
  {
    id: 'preset-wild-dawn-harp',
    emoji: '🌅',
    shortName: 'Aube Sauvage & Harpe',
    tag: 'Onde Alpha 10 Hz',
    benefit: 'Idéal pour : Réveil doux, route sereine & clarté mentale',
    description:
      'Associe « Aurore à la Harpe & Flûte » (modulée en Onde Alpha 10 Hz • 432 Hz) à de vrais chants d’oiseaux enregistrés à l’aube en réserve naturelle et au vent réel dans les arbres.',
    isBuiltin: true,
    waveMode: 'alpha-10',
    mix: {
      'zen-morning-harp': 0.56,
      'real-birds-dawn': 0.46,
      'real-trees-wind': 0.3
    }
  },
  {
    id: 'preset-delta-deep-sleep',
    emoji: '🌌',
    shortName: 'Sommeil Delta Spatial',
    tag: 'Onde Delta 2,5 Hz',
    benefit: 'Idéal pour : Endormissement rapide & nuit réparatrice',
    description:
      'Plonge le grand drone « Base Tranquillité » sous une vague neuronale Delta (2,5 Hz) accompagnée d’un véritable étang nocturne de Dordogne.',
    isBuiltin: true,
    waveMode: 'delta-25',
    mix: {
      'zen-tranquility-base': 0.58,
      'real-night-pond-frogs': 0.38
    }
  },
  {
    id: 'preset-lake-loon-schumann',
    emoji: '🦌',
    shortName: 'Grand Lac & Orage',
    tag: 'Schumann 7,83 Hz',
    benefit: 'Idéal pour : Ancrage terrestre & grands espaces sauvages',
    description:
      'Mariez « Paysage Fluide » (traversé par la Résonance de Schumann 7,83 Hz) au chant réel du Huard sur le lac de Yellowstone et à la pluie d’orage sauvage.',
    isBuiltin: true,
    waveMode: 'schumann-783',
    mix: {
      'zen-fluidscape': 0.54,
      'real-lake-loon': 0.4,
      'real-wild-thunder': 0.44
    }
  },
  {
    id: 'preset-tent-storm',
    emoji: '⛺',
    shortName: 'Tempête sous la Tente',
    tag: 'Effet Cocon',
    benefit: 'Idéal pour : Dormir profondément bien au chaud à l’abri',
    description:
      'La combinaison signature : Pluie sourde sur une tente (70 %) + Orage lointain sans éclairs secs (30 %) + Feu de cheminée qui crépite (50 %) pour la sensation immédiate d’être à l’abri pendant la tempête.',
    isBuiltin: true,
    mix: {
      'rain-tent': 0.7,
      'distant-thunder': 0.3,
      'fire': 0.5
    }
  },
  {
    id: 'preset-om-sanctuary',
    emoji: '🕉️',
    shortName: 'Sanctuaire Tibétain',
    tag: 'Ancrage & Lâcher-prise',
    benefit: 'Idéal pour : Calmer le mental & méditer profondément',
    description:
      'Associe le chant diphonique OM des moines tibétains aux vibrations des bols 7 métaux, du gong et d’un vrai feu de cheminée pour créer un cocon de sécurité intérieure.',
    isBuiltin: true,
    mix: {
      'tibetan-om': 0.5,
      'tibetan-bowls': 0.45,
      'therapeutic-gong': 0.35,
      'fire': 0.42
    }
  },
  {
    id: 'preset-silva-mind',
    emoji: '🧠',
    shortName: 'Méthode Silva',
    tag: 'Moi Intérieur',
    benefit: 'Idéal pour : Introspection, visualisation & subconscient',
    description:
      'Utilise la pulsation Alpha Silva (10 Hz) combinée à l’onde subconsciente (7,5 Hz), une nappe lumineuse et un ruisseau doux pour descendre au « niveau de base » et travailler sur son Moi intérieur.',
    isBuiltin: true,
    mix: {
      'silva-alpha': 0.38,
      'silva-theta': 0.24,
      'ambient-pad': 0.38,
      'river': 0.32
    }
  },
  {
    id: 'preset-chalet-guitar',
    emoji: '🎸',
    shortName: 'Soirée au Chalet',
    tag: 'Guitare & Feu',
    benefit: 'Idéal pour : Se détendre le soir & préparer le sommeil',
    description:
      'Guitare acoustique en fingerpicking lent (50 %), Feu qui crépite (55 %), Pluie sur la tente (45 %) et Sub-Bass pulsant à 60 BPM comme un cœur au repos.',
    isBuiltin: true,
    mix: {
      'acoustic-guitar': 0.5,
      'fire': 0.55,
      'rain-tent': 0.45,
      'heartbeat-sub': 0.34
    }
  },
  {
    id: 'preset-lofi-study',
    emoji: '🎧',
    shortName: 'Studio Lo-Fi & Code',
    tag: 'Focus & Devoirs',
    benefit: 'Idéal pour : Coder, étudier ou travailler dans sa bulle',
    description:
      'Beat Lo-Fi feutré avec grain vinyle (48 %), accords de Piano Rhodes Chill (48 %), Marimba doux (34 %) et Pluie sur la vitre (40 %).',
    isBuiltin: true,
    mix: {
      'lofi-beat': 0.48,
      'music-rhodes': 0.48,
      'warm-marimba': 0.34,
      'rain-tent': 0.4
    }
  },
  {
    id: 'preset-native-spirit',
    emoji: '🪈',
    shortName: 'Souffle Amérindien',
    tag: 'Air & Espace',
    benefit: 'Idéal pour : Respiration profonde & voyage intérieur',
    description:
      'Flûte amérindienne boisée (48 %), Drone Soundscape (45 %), Carillons Koshi 4 éléments (38 %) et Ruisseau de montagne (42 %).',
    isBuiltin: true,
    mix: {
      'native-flute': 0.48,
      'drone-pad': 0.45,
      'koshi-chimes': 0.38,
      'river': 0.42
    }
  },
  {
    id: 'preset-mountain-chalet',
    emoji: '🏔️',
    shortName: 'Chalet d’Altitude',
    tag: 'Haute Montagne',
    benefit: 'Idéal pour : S’isoler du froid & relâcher la pression',
    description:
      'Le blizzard sifflant d’altitude souffle dehors tandis que vous êtes blotti près d’un feu qui crépite avec le ronronnement calmant d’un chat (25–50 Hz).',
    isBuiltin: true,
    mix: {
      'blizzard': 0.48,
      'fire': 0.62,
      'cat-purr': 0.45
    }
  },
  {
    id: 'preset-cozy-focus',
    emoji: '☕',
    shortName: 'Café & Train de Nuit',
    tag: 'Cocon & Focus',
    benefit: 'Idéal pour : Travailler, étudier ou lire sans se sentir seul',
    description:
      'Le murmure feutré d’un Coffee Shop avec ses tasses au loin, bercé par le « ta-dam, ta-dam » sourd d’un train de nuit et la pluie sur la vitre.',
    isBuiltin: true,
    mix: {
      'coffee-shop': 0.46,
      'night-train': 0.48,
      'rain-tent': 0.45
    }
  },
  {
    id: 'preset-forest-dawn',
    emoji: '🌲',
    shortName: 'Aube en Forêt',
    tag: 'Fraîcheur & Calme',
    benefit: 'Idéal pour : Méditation matinale, lecture & clarté',
    description:
      'L’eau vive d’un ruisseau de montagne, le souffle doux du vent dans les pins, quelques chants espacés de merle et coucou au loin et des carillons de bambou.',
    isBuiltin: true,
    mix: {
      'river': 0.48,
      'pine-wind': 0.4,
      'forest-birds': 0.36,
      'wind-chimes': 0.32
    }
  },
  {
    id: 'preset-abyss-ice',
    emoji: '🌊',
    shortName: 'Abysses & Banquise',
    tag: 'Isolation Totale',
    benefit: 'Idéal pour : Couper totalement du monde extérieur',
    description:
      'Plongez dans le son sourd et feutré des profondeurs sous-marines mêlé au chant hypnotique des lacs gelés et aux accords lents d’Odyssée Ambient.',
    isBuiltin: true,
    mix: {
      'underwater-abyss': 0.6,
      'singing-ice': 0.42,
      'music-odyssey': 0.45
    }
  },
  {
    id: 'preset-528-miracle',
    emoji: '✨',
    shortName: 'Miracle & Cœur',
    tag: 'Harmonie & Amour',
    benefit: 'Idéal pour : Apaiser le stress & ouvrir le cœur',
    description:
      'Enveloppe la fréquence 528 Hz (réduction du cortisol) dans des arpèges de harpe céleste, des chœurs éthérés et le murmure d’un ruisseau.',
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
    emoji: '🌌',
    shortName: 'Odyssée Céleste',
    tag: 'Détente Absolue',
    benefit: 'Idéal pour : Déconnecter après une longue journée',
    description:
      'Mariez l’accord naturel 432 Hz avec de lents accords Ambient, quelques notes de piano feutré et une nuit d’été bercée par les grillons.',
    isBuiltin: true,
    mix: {
      'freq-432': 0.28,
      'music-odyssey': 0.48,
      'ambient-piano': 0.4,
      'summer-night': 0.36
    }
  },
  {
    id: 'preset-174-strings',
    emoji: '🎻',
    shortName: 'Soin & Réconfort',
    tag: 'Corps & Douceur',
    benefit: 'Idéal pour : Relâcher les tensions physiques',
    description:
      'Un ensemble de violoncelles chaleureux et de handpan accordés sur la fréquence de sécurité (174 Hz), bercés par le ressac lent des vagues sur les galets.',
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
    emoji: '🎋',
    shortName: 'Jardin de Kyoto',
    tag: 'Sérénité Zen',
    benefit: 'Idéal pour : Paix intérieure & contemplation',
    description:
      'Les cordes pincées du Koto japonais et la flûte en bambou dialoguent avec les carillons éoliens et une pluie tropicale chaude sur les feuilles.',
    isBuiltin: true,
    mix: {
      'solfeggio-639': 0.25,
      'music-kyoto': 0.48,
      'wind-chimes': 0.34,
      'tropical-rain': 0.42
    }
  },
  {
    id: 'preset-asmr-tingles',
    emoji: '🫧',
    shortName: 'Frissons ASMR',
    tag: 'Détente Sensorielle',
    benefit: 'Idéal pour : Déclencher le relâchement nerveux & le sommeil',
    description:
      'Tapotements doux sur le bois, pages de livre tournées lentement, pas feutrés dans la neige fraîche et ronronnement de chat.',
    isBuiltin: true,
    mix: {
      'asmr-tapping': 0.46,
      'asmr-pages': 0.42,
      'snow': 0.38,
      'cat-purr': 0.35
    }
  }
];

const TILE_ICONS = {
  'white-noise': `<svg viewBox="0 0 24 24"><path d="M2 12h2m4 0h2m4 0h2m4 0h2M6 8v8m4-12v16m4-10v4m4-8v12"/></svg>`,
  'pink-noise': `<svg viewBox="0 0 24 24"><path d="M4 14c2-4 4-4 6 0s4 4 6 0 4-4 4 0"/><path d="M4 18c2-3 4-3 6 0s4 3 6 0 4-3 4 0"/></svg>`,
  'brown-noise': `<svg viewBox="0 0 24 24"><path d="M3 17c3-6 6-6 9 0s6 6 9 0"/><path d="M3 11c3-4 6-4 9 0s6 4 9 0"/></svg>`,
  'green-noise': `<svg viewBox="0 0 24 24"><path d="M12 3c4.5 4 7 8 7 12a7 7 0 1 1-14 0c0-4 2.5-8 7-12z"/><path d="M12 10v9"/></svg>`,
  'grey-noise': `<svg viewBox="0 0 24 24"><path d="M3 8c4 5 14 5 18 0"/><path d="M3 16c4-5 14-5 18 0"/><line x1="3" y1="12" x2="21" y2="12" stroke-dasharray="2 2"/></svg>`,
  'violet-noise': `<svg viewBox="0 0 24 24"><polyline points="3 18 9 13 15 9 21 4"/><polyline points="3 20 12 14 21 8"/></svg>`,
  'silva-alpha': `<svg viewBox="0 0 24 24"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/><circle cx="12" cy="12" r="3.5"/></svg>`,
  'silva-theta': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="4"/></svg>`,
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
  'native-flute': `<svg viewBox="0 0 24 24"><line x1="3" y1="21" x2="21" y2="3"/><circle cx="9" cy="15" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="15" cy="9" r="1"/><path d="M18 3c2 0 3 1 3 3"/></svg>`,
  'shakuhachi': `<svg viewBox="0 0 24 24"><path d="M6 21L18 3"/><line x1="9" y1="16" x2="12" y2="18"/><line x1="13" y1="10" x2="16" y2="12"/><circle cx="11" cy="13" r="1"/></svg>`,
  'harmonium-shruti': `<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="7" y1="14" x2="17" y2="14"/></svg>`,
  'acoustic-guitar': `<svg viewBox="0 0 24 24"><path d="m11.9 12.1 4.514-4.514"/><path d="M20.1 2.3a1 1 0 0 0-1.4 0l-1.114 1.114A2 2 0 0 0 17 4.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 17.828 7h1.344a2 2 0 0 0 1.414-.586L21.7 5.3a1 1 0 0 0 0-1.4z"/><circle cx="9" cy="15" r="5"/></svg>`,
  'postrock-guitar': `<svg viewBox="0 0 24 24"><circle cx="9" cy="15" r="4"/><path d="M12 12 20 4"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 3"/></svg>`,
  'guzheng-koto': `<svg viewBox="0 0 24 24"><rect x="2" y="8" width="20" height="8" rx="2"/><line x1="5" y1="10" x2="19" y2="10"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="14" x2="19" y2="14"/></svg>`,
  'chill-arp': `<svg viewBox="0 0 24 24"><polyline points="3 17 8 11 13 15 21 6"/><polyline points="16 6 21 6 21 11"/></svg>`,
  'lofi-beat': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 6v2m0 8v2"/></svg>`,
  'warm-marimba': `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="3" height="14" rx="1"/><rect x="8" y="6" width="3" height="12" rx="1"/><rect x="13" y="7" width="3" height="10" rx="1"/><rect x="18" y="8" width="3" height="8" rx="1"/></svg>`,
  'heartbeat-sub': `<svg viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  'koshi-chimes': `<svg viewBox="0 0 24 24"><path d="M12 2v4"/><rect x="7" y="6" width="10" height="12" rx="2"/><line x1="10" y1="18" x2="10" y2="22"/><line x1="14" y1="18" x2="14" y2="22"/></svg>`,
  'rain-tent': `<svg viewBox="0 0 24 24"><polygon points="12 4 2 20 22 20 12 4"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="8" y1="2" x2="6" y2="6"/><line x1="16" y1="2" x2="14" y2="6"/></svg>`,
  'distant-thunder': `<svg viewBox="0 0 24 24"><path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9"/><path d="M4 19c3-1.5 6 1.5 9 0s5-1.5 7 0"/></svg>`,
  'tropical-rain': `<svg viewBox="0 0 24 24"><path d="M17 3c-6 0-11 5-11 11 0 3 2 5 5 5 6 0 11-5 11-11 0-3-2-5-5-5z"/><path d="M6 19L19 6"/><circle cx="8" cy="8" r="1.5"/></svg>`,
  'underwater-abyss': `<svg viewBox="0 0 24 24"><circle cx="9" cy="15" r="3"/><circle cx="15" cy="9" r="2"/><circle cx="14" cy="18" r="1.5"/><path d="M2 5c3-2 6 2 9 0s6-2 11 0"/></svg>`,
  'pine-wind': `<svg viewBox="0 0 24 24"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/></svg>`,
  'blizzard': `<svg viewBox="0 0 24 24"><path d="M2 8h15a3 3 0 1 0-3-3"/><path d="M2 12h18a3 3 0 1 1-3 3"/><path d="M2 16h10a3 3 0 1 1-3 3"/><circle cx="6" cy="5" r="1"/><circle cx="18" cy="19" r="1"/></svg>`,
  'singing-ice': `<svg viewBox="0 0 24 24"><polygon points="12 2 19 9 12 22 5 9 12 2"/><path d="M2 15c3-2 6 2 9 0s6-2 11 0"/></svg>`,
  'cat-purr': `<svg viewBox="0 0 24 24"><path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3.1-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5z"/></svg>`,
  'summer-night': `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><circle cx="18" cy="5" r="1"/><circle cx="15" cy="8" r="1"/></svg>`,
  'forest-birds': `<svg viewBox="0 0 24 24"><path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/></svg>`,
  'coffee-shop': `<svg viewBox="0 0 24 24"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>`,
  'night-train': `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><circle cx="8" cy="15" r="1"/><circle cx="16" cy="15" r="1"/><path d="m8 18-2 3"/><path d="m16 18 2 3"/></svg>`,
  'wind-chimes': `<svg viewBox="0 0 24 24"><path d="M4 4h16"/><line x1="7" y1="4" x2="7" y2="16"/><line x1="11" y1="4" x2="11" y2="20"/><line x1="15" y1="4" x2="15" y2="14"/><line x1="18" y1="4" x2="18" y2="18"/></svg>`,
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
  'ice': `<svg viewBox="0 0 24 24"><polygon points="12 2 19 9 12 22 5 9 12 2"/><line x1="5" y1="9" x2="19" y2="9"/></svg>`,
  'zen-that-zen-moment': `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="13" rx="9" ry="5"/><circle cx="12" cy="11" r="2"/><path d="M4 7c4-3 12-3 16 0"/></svg>`,
  'zen-ethereal-relaxation': `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12c3-4 6 4 9 0s6 4 9 0"/></svg>`,
  'zen-kalimba-dream': `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="4"/><line x1="8" y1="3" x2="8" y2="12"/><line x1="11" y1="3" x2="11" y2="15"/><line x1="14" y1="3" x2="14" y2="14"/><line x1="17" y1="3" x2="17" y2="11"/><circle cx="12" cy="17" r="2"/></svg>`,
  'zen-meditation-impromptu': `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="9" y1="5" x2="9" y2="19"/><line x1="15" y1="5" x2="15" y2="19"/><path d="M7 3c3-1.5 7 1.5 10 0"/></svg>`,
  'zen-morning-harp': `<svg viewBox="0 0 24 24"><path d="M6 3v18c6 0 12-4 12-12 0-3-2-6-6-6H6z"/><line x1="10" y1="4" x2="10" y2="19"/><line x1="14" y1="5" x2="14" y2="16"/></svg>`,
  'zen-fluidscape': `<svg viewBox="0 0 24 24"><path d="M2 9c4-4 8 4 12 0s6-4 8 0"/><path d="M2 15c4-4 8 4 12 0s6-4 8 0"/><circle cx="12" cy="5" r="1.5"/></svg>`,
  'zen-tranquility-base': `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><circle cx="18" cy="5" r="1.5"/></svg>`,
  'zen-cylinder-five': `<svg viewBox="0 0 24 24"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2"/><circle cx="12" cy="12" r="3"/></svg>`,
  'real-birds-dawn': `<svg viewBox="0 0 24 24"><path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><circle cx="6" cy="6" r="2.5"/></svg>`,
  'real-jungle-rainforest': `<svg viewBox="0 0 24 24"><path d="M17 3c-6 0-11 5-11 11 0 3 2 5 5 5 6 0 11-5 11-11 0-3-2-5-5-5z"/><path d="M6 19L19 6"/></svg>`,
  'real-night-crickets': `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><path d="M15 6l2 2m0-2-2 2"/></svg>`,
  'real-wild-thunder': `<svg viewBox="0 0 24 24"><path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9"/><polyline points="13 11 9 17 15 17 11 23"/></svg>`,
  'real-trees-wind': `<svg viewBox="0 0 24 24"><path d="M12 3 5 14h14L12 3z"/><path d="M12 9 6 19h12L12 9z"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
  'real-night-pond-frogs': `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="9" ry="4"/><circle cx="9" cy="10" r="2"/><circle cx="15" cy="10" r="2"/></svg>`,
  'real-lake-loon': `<svg viewBox="0 0 24 24"><path d="M2 18c3-2 6 2 9 0s6-2 11 0"/><path d="M7 14c0-3 2-5 5-5l3-3c1 0 2 1 1 2l-2 2c2 1 3 2 3 4H7z"/></svg>`
};

// Les 8 Programmes de Cohérence Cardiaque & Respiration
const BREATHING_PROGRAMS = [
  {
    id: 'equilibre-365',
    name: '1. Équilibre 365',
    cadence: '5 - 0 - 5 - 0',
    desc: 'Recentrage & baisse du cortisol',
    phases: [
      { type: 'inhale', label: 'Inspirez...', duration: 5, fromScale: 0.56, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez...', duration: 5, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'relax-devoirs',
    name: '2. Relaxation & Devoirs',
    cadence: '4 - 0 - 6 - 0',
    desc: 'Anti-stress & retour au calme',
    phases: [
      { type: 'inhale', label: 'Inspirez...', duration: 4, fromScale: 0.56, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez...', duration: 6, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'box-4444',
    name: '3. Respiration Carrée (Box)',
    cadence: '4 - 4 - 4 - 4',
    desc: 'Focus intense & clarté mentale',
    phases: [
      { type: 'inhale', label: 'Inspirez...', duration: 4, fromScale: 0.56, toScale: 1.0 },
      { type: 'holdFull', label: 'Bloquez (plein)...', duration: 4, fromScale: 1.0, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez...', duration: 4, fromScale: 1.0, toScale: 0.56 },
      { type: 'holdEmpty', label: 'Poumons vides...', duration: 4, fromScale: 0.56, toScale: 0.56 }
    ]
  },
  {
    id: 'sommeil-478',
    name: '4. Sommeil 4-7-8',
    cadence: '4 - 7 - 8 - 0',
    desc: 'Endormissement rapide profond',
    phases: [
      { type: 'inhale', label: 'Inspirez...', duration: 4, fromScale: 0.56, toScale: 1.0 },
      { type: 'holdFull', label: 'Bloquez...', duration: 7, fromScale: 1.0, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez longuement...', duration: 8, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'soupir-sos',
    name: '5. Soupir Physiologique SOS',
    cadence: '2+1 - 0 - 6 - 0',
    desc: 'Double inspi • Urgence anti-panique',
    phases: [
      { type: 'inhale1', label: '1re Inspiration (80%)...', duration: 2, fromScale: 0.56, toScale: 0.85 },
      { type: 'inhale2', label: '2e Inspi haute (100%) !', duration: 1, fromScale: 0.85, toScale: 1.0 },
      { type: 'exhale', label: 'Soupirez lentement...', duration: 6, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'triangle-silva',
    name: '6. Triangle Silva / Yoga',
    cadence: '4 - 4 - 4 - 0',
    desc: 'Descente en ondes Alpha',
    phases: [
      { type: 'inhale', label: 'Inspirez...', duration: 4, fromScale: 0.56, toScale: 1.0 },
      { type: 'holdFull', label: 'Retenez (Alpha)...', duration: 4, fromScale: 1.0, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez...', duration: 4, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'coherence-ados',
    name: '7. Cohérence Ados / Douce',
    cadence: '3 - 0 - 4 - 0',
    desc: 'Rythme naturel sans forcer',
    phases: [
      { type: 'inhale', label: 'Inspirez doux...', duration: 3, fromScale: 0.56, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez doux...', duration: 4, fromScale: 1.0, toScale: 0.56 }
    ]
  },
  {
    id: 'boost-energie',
    name: '8. Boost d’Énergie',
    cadence: '6 - 0 - 4 - 0',
    desc: 'Réveil & dynamisme matinal',
    phases: [
      { type: 'inhale', label: 'Inspirez amplement...', duration: 6, fromScale: 0.56, toScale: 1.0 },
      { type: 'exhale', label: 'Expirez tonique...', duration: 4, fromScale: 1.0, toScale: 0.56 }
    ]
  }
];

class ZenApp {
  constructor() {
    this.engine = new SoundEngine(() => this.syncUI());
    this.timerInterval = null;
    this.timerRemainingSeconds = 0;
    this.selectedTimerMinutes = 0;
    this.activePresetId = null;

    // État du module de Cohérence Cardiaque
    this.selectedBreathProgId = BREATHING_PROGRAMS[0].id;
    this.selectedBreathDurationMins = 5;
    this.isBreathingActive = false;
    this.breathRafId = null;
    this.breathSessionStartMs = 0;
    this.breathPhaseIndex = 0;
    this.breathPhaseStartMs = 0;

    this.init();
  }

  async init() {
    this.loadSavedMasterVolume();
    this.loadSavedZenWaveConfig();
    this.renderGreeting();
    this.renderCategorizedGrids();
    this.renderZenWaveStudio();
    this.renderProfilesAndMixes();
    this.renderBreathingPrograms();
    this.enableCarouselDragScroll();
    this.bindEvents();
    this.registerServiceWorker();

    await this.engine.probeNatureFiles();
    this.syncUI();
  }

  loadSavedZenWaveConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ZEN_WAVE_CONFIG);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.mode && ZEN_WAVE_MODES[parsed.mode]) {
        this.engine.zenWaveConfig.mode = parsed.mode;
      }
      if (typeof parsed.intensity === 'number') {
        this.engine.zenWaveConfig.intensity = Math.max(0, Math.min(1, parsed.intensity));
      }
      if (typeof parsed.tune432 === 'boolean') {
        this.engine.zenWaveConfig.tune432 = parsed.tune432;
      }
    } catch (_) {}
  }

  saveZenWaveConfig() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.ZEN_WAVE_CONFIG,
        JSON.stringify(this.engine.zenWaveConfig)
      );
    } catch (_) {}
  }

  renderZenWaveStudio() {
    const grid = document.getElementById('zen-wave-modes-grid');
    const titleEl = document.getElementById('zen-wave-active-title');
    const descEl = document.getElementById('zen-wave-active-desc');
    const slider = document.getElementById('zen-wave-intensity');
    const pct = document.getElementById('zen-wave-intensity-pct');
    const tuneToggle = document.getElementById('zen-tune-432-toggle');

    const cfg = this.engine.zenWaveConfig;
    const activeMode = ZEN_WAVE_MODES[cfg.mode] || ZEN_WAVE_MODES['alpha-10'];

    if (grid) {
      grid.innerHTML = '';
      Object.values(ZEN_WAVE_MODES).forEach((m) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `zen-wave-mode-btn ${m.id === cfg.mode ? 'is-active' : ''}`;
        btn.textContent = m.shortLabel;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(m.id === cfg.mode));
        btn.addEventListener('click', () => {
          this.engine.setZenWaveMode(m.id);
          this.saveZenWaveConfig();
          this.renderZenWaveStudio();
          this.showToast(`${m.shortLabel} appliqué aux musiques Zen`);
        });
        grid.appendChild(btn);
      });
    }

    if (titleEl) titleEl.textContent = activeMode.title;
    if (descEl) descEl.textContent = activeMode.desc;

    const intensityPct = Math.round(cfg.intensity * 100);
    if (slider && document.activeElement !== slider) {
      slider.value = String(intensityPct);
      slider.disabled = cfg.mode === 'pure';
    }
    if (pct) {
      pct.textContent = cfg.mode === 'pure' ? 'Off' : `${intensityPct}%`;
    }
    if (tuneToggle) {
      tuneToggle.checked = Boolean(cfg.tune432);
    }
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
      'zen-music': document.getElementById('zen-music-container'),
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

    const roleBadgeHtml = item.roleBadge
      ? `<span class="missing-badge">${item.roleBadge}</span>`
      : `<span class="missing-badge" data-missing-badge="${item.id}" hidden>Studio HQ</span>`;

    article.innerHTML = `
      <div class="tile-top">
        <div class="tile-icon-wrap">
          ${iconSvg}
        </div>
        <div class="tile-badges">
          <div class="equalizer-bars" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          ${roleBadgeHtml}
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
      this.updateMixInsightCard();
    });

    article.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        article.click();
      }
    });

    return article;
  }

  // =========================================================================
  // CARROUSEL LATÉRAL D'AMBIANCES & CARTE EXPLICATIVE SOUS LE CARROUSEL
  // =========================================================================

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

    const defaultName = `Mon Mix`;
    const name = window.prompt('Nom court de votre ambiance favorite :', defaultName);
    if (!name || !name.trim()) return;

    const desc =
      window.prompt(
        'Petite note sur son usage (ex: Méditation du soir, Lecture, Sommeil) :',
        'Création personnelle sur-mesure'
      ) || 'Création personnelle sur-mesure';

    const custom = this.getCustomFavorites();
    const newFav = {
      id: `fav-${Date.now()}`,
      emoji: '⭐',
      shortName: name.trim(),
      tag: 'Favori',
      benefit: 'Ambiance personnalisée',
      description: desc.trim(),
      isBuiltin: false,
      mix: snapshot
    };
    custom.unshift(newFav);
    this.saveCustomFavorites(custom);
    this.activePresetId = newFav.id;
    this.renderProfilesAndMixes();
    this.updateMixInsightCard();
    this.showToast(`Ambiance « ${newFav.shortName} » enregistrée`);
  }

  deleteCustomFavorite(id) {
    const custom = this.getCustomFavorites().filter((item) => item.id !== id);
    this.saveCustomFavorites(custom);
    if (this.activePresetId === id) {
      this.activePresetId = null;
    }
    this.renderProfilesAndMixes();
    this.updateMixInsightCard();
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
      // 1. Carte épurée dans le carrousel horizontal du haut (sans Hz dans le nom)
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `profile-pill ${this.activePresetId === preset.id ? 'is-active' : ''}`;
      pill.innerHTML = `
        <div class="pill-top-line">
          <span class="pill-emoji">${preset.emoji || '✨'}</span>
          <span class="pill-tag">${preset.tag || 'Mix'}</span>
          ${
            !preset.isBuiltin
              ? `<span class="delete-fav" data-delete-id="${preset.id}" title="Supprimer">×</span>`
              : ''
          }
        </div>
        <div class="pill-title">${preset.shortName || preset.name}</div>
      `;

      pill.addEventListener('click', async (e) => {
        const deleteTarget = e.target.closest('[data-delete-id]');
        if (deleteTarget) {
          e.stopPropagation();
          this.deleteCustomFavorite(preset.id);
          return;
        }
        this.activePresetId = preset.id;
        if (preset.waveMode && ZEN_WAVE_MODES[preset.waveMode]) {
          this.engine.setZenWaveMode(preset.waveMode);
          this.saveZenWaveConfig();
          this.renderZenWaveStudio();
        }
        await this.engine.applyMix(preset.mix);
        this.renderProfilesAndMixes();
        this.updateMixInsightCard();
        this.showToast(`${preset.emoji || '✨'} ${preset.shortName || preset.name}`);
      });

      profilesBar.appendChild(pill);

      // 2. Carte complète dans l'onglet 6 (Minuteur & Guide)
      const row = document.createElement('div');
      row.className = 'preset-row';
      row.innerHTML = `
        <div class="preset-info">
          <div class="preset-name">${preset.emoji || '✨'} ${preset.shortName || preset.name} • <small>${preset.tag || ''}</small></div>
          <div class="preset-desc-small">${preset.description || ''}</div>
          <div class="preset-recipe">${this.formatMixRecipe(preset.mix)}</div>
        </div>
        <span class="preset-play-badge">
          ${this.activePresetId === preset.id ? 'Actif' : 'Lancer'}
        </span>
      `;
      row.addEventListener('click', async () => {
        this.activePresetId = preset.id;
        if (preset.waveMode && ZEN_WAVE_MODES[preset.waveMode]) {
          this.engine.setZenWaveMode(preset.waveMode);
          this.saveZenWaveConfig();
          this.renderZenWaveStudio();
        }
        await this.engine.applyMix(preset.mix);
        this.renderProfilesAndMixes();
        this.updateMixInsightCard();
        this.showToast(`${preset.emoji || '✨'} ${preset.shortName || preset.name}`);
      });

      savedMixesList.appendChild(row);
    });
  }

  /**
   * Met à jour la carte d'explication sous le carrousel :
   * Affiche à quoi sert l'ambiance sélectionnée (ou décrit le mix personnalisé en cours).
   */
  updateMixInsightCard() {
    const badgeEl = document.getElementById('mix-insight-badge');
    const benefitEl = document.getElementById('mix-insight-benefit');
    const descEl = document.getElementById('mix-insight-desc');
    const tracksEl = document.getElementById('mix-insight-tracks');
    if (!badgeEl || !descEl || !tracksEl) return;

    const allMixes = this.getAllMixes();
    const activePreset = allMixes.find((p) => p.id === this.activePresetId);

    if (activePreset) {
      badgeEl.textContent = `${activePreset.emoji || '✨'} ${activePreset.shortName || activePreset.name}`;
      benefitEl.textContent = activePreset.benefit || activePreset.tag || 'Ambiance active';
      descEl.textContent = activePreset.description || '';
      tracksEl.innerHTML = Object.entries(activePreset.mix)
        .map(([id, vol]) => {
          const name = this.engine.catalog[id]?.name || id;
          return `<span class="mix-track-chip">${name} • ${Math.round(vol * 100)}%</span>`;
        })
        .join('');
      return;
    }

    // Si l'utilisateur a sélectionné ses propres tuiles manuellement
    if (this.engine.activeNodes.size > 0) {
      badgeEl.textContent = '🎛️ Mix Personnalisé en cours';
      benefitEl.textContent = `${this.engine.activeNodes.size} source${
        this.engine.activeNodes.size > 1 ? 's' : ''
      } active${this.engine.activeNodes.size > 1 ? 's' : ''}`;
      descEl.textContent =
        'Vous écoutez votre propre combinaison. Vous pouvez ajuster chaque volume ou toucher « Sauver ce mix » en haut à droite pour la mémoriser.';
      tracksEl.innerHTML = Array.from(this.engine.activeNodes.entries())
        .map(([id, entry]) => {
          const name = this.engine.catalog[id]?.name || id;
          return `<span class="mix-track-chip">${name} • ${Math.round(
            entry.targetVolume * 100
          )}%</span>`;
        })
        .join('');
      return;
    }

    // Aucun son actif
    badgeEl.textContent = '✨ Choisissez une ambiance ci-dessus';
    benefitEl.textContent = 'Glissez latéralement ↔';
    descEl.textContent =
      'Touchez l’une des cartes ci-dessus (Sanctuaire Tibétain, Méthode Silva, Miracle & Cœur, Jardin de Kyoto...) pour lancer la combinaison et afficher ici ses bienfaits.';
    tracksEl.innerHTML = '';
  }

  /**
   * Permet de faire glisser le carrousel horizontal aussi bien au doigt sur mobile
   * qu'avec la souris ou la molette sur ordinateur.
   */
  enableCarouselDragScroll() {
    const carousel = document.getElementById('profiles-bar');
    if (!carousel) return;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    carousel.addEventListener('mousedown', (e) => {
      isDown = true;
      startX = e.pageX - carousel.offsetLeft;
      scrollLeft = carousel.scrollLeft;
    });
    carousel.addEventListener('mouseleave', () => {
      isDown = false;
    });
    carousel.addEventListener('mouseup', () => {
      isDown = false;
    });
    carousel.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - carousel.offsetLeft;
      const walk = (x - startX) * 1.6;
      carousel.scrollLeft = scrollLeft - walk;
    });

    // Molette verticale convertie en défilement horizontal sur le carrousel
    carousel.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          carousel.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );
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
      ? `${activeNodes.size} source${activeNodes.size > 1 ? 's' : ''} • Audio Arrière-Plan Actif`
      : activeNodes.size > 0
      ? 'Mix en pause'
      : 'Moteur Audio Prêt';

    document.querySelectorAll('.sound-tile').forEach((tile) => {
      const id = tile.dataset.soundId;
      const def = this.engine.catalog[id];
      const activeEntry = activeNodes.get(id);
      const isLoading = this.engine.loadingSounds.has(id);
      const isTileActive = Boolean(activeEntry);

      tile.classList.toggle('is-active', isTileActive);
      tile.classList.toggle('is-loading', isLoading);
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

    const hasZenMusicActive = Array.from(activeNodes.keys()).some(
      (id) => this.engine.catalog[id]?.kind === 'zen-music'
    );

    if (this.engine.loadingSounds.size > 0 && activeNodes.size === 0) {
      dockTitle.textContent = 'Chargement haute définition...';
      dockSubtitle.textContent = 'Préparation de la boucle audio sans couture';
    } else if (activeNodes.size === 0) {
      dockTitle.textContent = 'Aucune piste active';
      dockSubtitle.textContent = 'Choisissez une ambiance en haut ou touchez plusieurs tuiles';
    } else {
      const names = Array.from(activeNodes.keys()).map(
        (id) => this.engine.catalog[id]?.name || id
      );
      const waveCfg = this.engine.zenWaveConfig;
      const waveLabel = ZEN_WAVE_MODES[waveCfg.mode]?.shortLabel || '';
      const zenSuffix = hasZenMusicActive
        ? ` • ${waveLabel}${waveCfg.tune432 ? ' (432 Hz)' : ''}`
        : '';

      dockTitle.textContent = names.join(' + ');
      dockSubtitle.textContent = isPlaying
        ? `${activeNodes.size} piste${activeNodes.size > 1 ? 's' : ''}${zenSuffix} • Vol. ${Math.round(
            this.engine.userMasterVolume * 100
          )}%`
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

    this.updateMixInsightCard();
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

    const forceUpdateBtn = document.getElementById('force-update-btn');
    if (forceUpdateBtn) {
      forceUpdateBtn.addEventListener('click', () => this.forceUpdateApp());
    }
    const cardForceUpdateBtn = document.getElementById('card-force-update-btn');
    if (cardForceUpdateBtn) {
      cardForceUpdateBtn.addEventListener('click', () => this.forceUpdateApp());
    }

    const openBrowserBtn = document.getElementById('open-browser-btn');
    if (openBrowserBtn) {
      openBrowserBtn.addEventListener('click', () => this.openOrCopyBrowserLink());
    }
    const cardCopyLinkBtn = document.getElementById('card-copy-link-btn');
    if (cardCopyLinkBtn) {
      cardCopyLinkBtn.addEventListener('click', () => this.openOrCopyBrowserLink());
    }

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

    const zenIntensitySlider = document.getElementById('zen-wave-intensity');
    const zenIntensityPct = document.getElementById('zen-wave-intensity-pct');
    if (zenIntensitySlider) {
      zenIntensitySlider.addEventListener('input', (e) => {
        const val = Number(e.target.value) / 100;
        if (zenIntensityPct) zenIntensityPct.textContent = `${Math.round(val * 100)}%`;
        this.engine.setZenWaveIntensity(val);
        this.saveZenWaveConfig();
      });
    }

    const zenTune432Toggle = document.getElementById('zen-tune-432-toggle');
    if (zenTune432Toggle) {
      zenTune432Toggle.addEventListener('change', (e) => {
        this.engine.setZenTune432(e.target.checked);
        this.saveZenWaveConfig();
        this.showToast(
          e.target.checked
            ? '✨ Diapason naturel 432 Hz activé sur les musiques Zen'
            : '🎵 Diapason standard 440 Hz activé'
        );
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
          this.updateMixInsightCard();
          this.showToast(`${defaultPreset.emoji} ${defaultPreset.shortName} démarré`);
        } else {
          await this.engine.toggleGlobalPlayPause();
        }
      });

    document.getElementById('dock-stop-btn').addEventListener('click', () => {
      this.activePresetId = null;
      this.engine.stopAll();
      this.setSleepTimer(0);
      this.renderProfilesAndMixes();
      this.updateMixInsightCard();
      this.showToast('Mix réinitialisé');
    });

    document.querySelectorAll('[data-minutes]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.minutes);
        this.setSleepTimer(mins);
      });
    });

    // Événements du module Cohérence Cardiaque & Respiration
    document.querySelectorAll('[data-breath-mins]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedBreathDurationMins = Number(btn.dataset.breathMins);
        document.querySelectorAll('[data-breath-mins]').forEach((b) => {
          b.classList.toggle(
            'is-active',
            Number(b.dataset.breathMins) === this.selectedBreathDurationMins
          );
        });
        if (!this.isBreathingActive) {
          this.updateBreathIdleLabels();
        }
      });
    });

    const breathAudioToggle = document.getElementById('breath-audio-toggle');
    if (breathAudioToggle) {
      breathAudioToggle.addEventListener('change', (e) => {
        this.engine.breathingGuide.setEnabled(e.target.checked);
      });
    }

    const breathVolSlider = document.getElementById('breath-guide-volume');
    const breathVolPct = document.getElementById('breath-guide-vol-pct');
    if (breathVolSlider) {
      breathVolSlider.addEventListener('input', (e) => {
        const val = Number(e.target.value) / 100;
        if (breathVolPct) breathVolPct.textContent = `${Math.round(val * 100)}%`;
        this.engine.breathingGuide.setVolume(val);
      });
    }

    const breathStartBtn = document.getElementById('breath-start-btn');
    if (breathStartBtn) {
      breathStartBtn.addEventListener('click', () => {
        if (this.isBreathingActive) {
          this.stopBreathingSession(false);
        } else {
          this.startBreathingSession();
        }
      });
    }
  }

  // =========================================================================
  // MODULE COHÉRENCE CARDIAQUE & RESPIRATION (ANIMATION rAF + GUIDAGE AUDIO)
  // =========================================================================

  getSelectedBreathingProgram() {
    return (
      BREATHING_PROGRAMS.find((p) => p.id === this.selectedBreathProgId) ||
      BREATHING_PROGRAMS[0]
    );
  }

  renderBreathingPrograms() {
    const grid = document.getElementById('breath-programs-grid');
    if (!grid) return;
    grid.innerHTML = '';

    BREATHING_PROGRAMS.forEach((prog) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `breath-prog-card ${
        prog.id === this.selectedBreathProgId ? 'is-active' : ''
      }`;
      btn.innerHTML = `
        <div class="breath-prog-top">
          <span class="breath-prog-name">${prog.name}</span>
          <span class="breath-prog-cadence">${prog.cadence}</span>
        </div>
        <div class="breath-prog-desc">${prog.desc}</div>
      `;

      btn.addEventListener('click', () => {
        this.selectedBreathProgId = prog.id;
        this.renderBreathingPrograms();
        if (this.isBreathingActive) {
          this.startBreathingSession();
        } else {
          this.updateBreathIdleLabels();
        }
      });

      grid.appendChild(btn);
    });

    this.updateBreathIdleLabels();
  }

  updateBreathIdleLabels() {
    const prog = this.getSelectedBreathingProgram();
    const labelEl = document.getElementById('breath-phase-label');
    const timerEl = document.getElementById('breath-phase-timer');
    const counterEl = document.getElementById('breath-session-counter');
    const wrapEl = document.getElementById('breath-sphere-wrap');

    if (labelEl) labelEl.textContent = 'Prêt à respirer';
    if (timerEl) timerEl.textContent = `${prog.phases[0].duration}.0s`;
    if (counterEl) {
      const durText =
        this.selectedBreathDurationMins > 0
          ? `${this.selectedBreathDurationMins} min`
          : 'Infini';
      counterEl.textContent = `Séance : ${durText} • ${prog.name.replace(/^\d+\.\s*/, '')}`;
    }
    if (wrapEl) {
      wrapEl.style.setProperty('--sphere-scale', '0.62');
    }
  }

  async startBreathingSession() {
    if (this.breathRafId) {
      cancelAnimationFrame(this.breathRafId);
      this.breathRafId = null;
    }

    const prog = this.getSelectedBreathingProgram();
    this.isBreathingActive = true;
    this.breathSessionStartMs = performance.now();
    this.breathPhaseIndex = 0;
    this.breathPhaseStartMs = this.breathSessionStartMs;

    const startBtn = document.getElementById('breath-start-btn');
    if (startBtn) {
      startBtn.classList.add('is-running');
      startBtn.innerHTML = `<span>⏹️ Arrêter la séance de respiration</span>`;
    }

    await this.engine.breathingGuide.start();
    const firstPhase = prog.phases[0];
    this.engine.breathingGuide.triggerPhase(firstPhase.type, firstPhase.duration);

    const tick = (nowMs) => {
      if (!this.isBreathingActive) return;

      const totalElapsedSec = (nowMs - this.breathSessionStartMs) / 1000;
      const maxSeconds =
        this.selectedBreathDurationMins > 0 ? this.selectedBreathDurationMins * 60 : Infinity;

      if (totalElapsedSec >= maxSeconds) {
        this.stopBreathingSession(true);
        return;
      }

      const activeProg = this.getSelectedBreathingProgram();
      let currentPhase = activeProg.phases[this.breathPhaseIndex];
      let phaseElapsedSec = (nowMs - this.breathPhaseStartMs) / 1000;

      if (phaseElapsedSec >= currentPhase.duration) {
        this.breathPhaseIndex = (this.breathPhaseIndex + 1) % activeProg.phases.length;
        this.breathPhaseStartMs = nowMs;
        currentPhase = activeProg.phases[this.breathPhaseIndex];
        phaseElapsedSec = 0;
        this.engine.breathingGuide.triggerPhase(currentPhase.type, currentPhase.duration);
      }

      const progress = Math.max(0, Math.min(1, phaseElapsedSec / currentPhase.duration));
      // Courbe sinusoïdale douce pour l'expansion/contraction
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      let scale =
        currentPhase.fromScale + (currentPhase.toScale - currentPhase.fromScale) * eased;

      // Légère pulsation cardiaque organique pendant les phases de rétention (apnée)
      if (currentPhase.type === 'holdFull' || currentPhase.type === 'holdEmpty') {
        scale += Math.sin(phaseElapsedSec * Math.PI * 2.2) * 0.022;
      }

      const wrapEl = document.getElementById('breath-sphere-wrap');
      const labelEl = document.getElementById('breath-phase-label');
      const timerEl = document.getElementById('breath-phase-timer');
      const counterEl = document.getElementById('breath-session-counter');

      if (wrapEl) {
        wrapEl.style.setProperty('--sphere-scale', scale.toFixed(4));
      }
      if (labelEl) {
        labelEl.textContent = currentPhase.label;
      }
      if (timerEl) {
        const remainingPhase = Math.max(0, currentPhase.duration - phaseElapsedSec);
        timerEl.textContent = `${remainingPhase.toFixed(1)}s`;
      }
      if (counterEl) {
        if (maxSeconds < Infinity) {
          const remTotal = Math.max(0, Math.ceil(maxSeconds - totalElapsedSec));
          const mins = Math.floor(remTotal / 60);
          const secs = remTotal % 60;
          counterEl.textContent = `Restant : ${String(mins).padStart(2, '0')}:${String(
            secs
          ).padStart(2, '0')} • ${activeProg.name.replace(/^\d+\.\s*/, '')}`;
        } else {
          const elap = Math.floor(totalElapsedSec);
          const mins = Math.floor(elap / 60);
          const secs = elap % 60;
          counterEl.textContent = `En cours : ${String(mins).padStart(2, '0')}:${String(
            secs
          ).padStart(2, '0')} • Infini`;
        }
      }

      this.breathRafId = requestAnimationFrame(tick);
    };

    this.breathRafId = requestAnimationFrame(tick);
  }

  stopBreathingSession(completedNaturally = false) {
    this.isBreathingActive = false;
    if (this.breathRafId) {
      cancelAnimationFrame(this.breathRafId);
      this.breathRafId = null;
    }

    if (completedNaturally) {
      this.engine.breathingGuide.playCompletionBowl();
      this.engine.breathingGuide.stop(1.2);
      this.showToast('Séance de cohérence cardiaque terminée ✨');
    } else {
      this.engine.breathingGuide.stop(0.4);
    }

    const startBtn = document.getElementById('breath-start-btn');
    if (startBtn) {
      startBtn.classList.remove('is-running');
      startBtn.innerHTML = `<span>🌬️ Démarrer la séance de respiration</span>`;
    }

    this.updateBreathIdleLabels();
    this.syncUI();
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

  getCanonicalAppUrl() {
    if (
      window.location.hostname.includes('github.io') ||
      window.location.protocol.startsWith('http')
    ) {
      return `${window.location.origin}${window.location.pathname}`;
    }
    return 'https://intelecotech-jerome.github.io/zen-audio-pwa/';
  }

  async forceUpdateApp() {
    this.showToast('🔄 Mise à jour en cours (vidage du cache)...');
    const label = document.getElementById('update-btn-label');
    if (label) label.textContent = 'Mise à jour...';

    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch (_) {}

    const cleanBase = `${window.location.origin}${window.location.pathname}`;
    window.location.replace(`${cleanBase}?v=${Date.now()}`);
  }

  async openOrCopyBrowserLink() {
    const url = this.getCanonicalAppUrl();

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        this.showToast('📋 Lien copié ! Collez-le dans Safari / Chrome');
      }
    } catch (_) {}

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Aether — Relaxation & Fréquences',
          text: 'Lien direct pour ouvrir Aether dans le navigateur :',
          url
        });
        return;
      } catch (_) {}
    }

    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (_) {
      window.prompt('Copiez ce lien direct pour l’ouvrir dans votre navigateur :', url);
    }
  }

  registerServiceWorker() {
    const linkEl = document.getElementById('direct-browser-link');
    if (linkEl && window.location.protocol.startsWith('http')) {
      const url = this.getCanonicalAppUrl();
      linkEl.href = url;
      linkEl.textContent = url;
    }

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      window.addEventListener('load', async () => {
        try {
          const reg = await navigator.serviceWorker.register('./sw.js', {
            updateViaCache: 'none'
          });
          reg.update().catch(() => {});

          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });

          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                const btn = document.getElementById('force-update-btn');
                const label = document.getElementById('update-btn-label');
                if (btn) btn.classList.add('has-update');
                if (label) label.textContent = 'Nouvelle version !';
                this.showToast('✨ Nouvelle mise à jour prête ! Touchez « Mise à jour » en haut.');
              }
            });
          });
        } catch (_) {}
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.zenApp = new ZenApp();
});
