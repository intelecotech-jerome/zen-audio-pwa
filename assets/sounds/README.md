# Dossier des Boucles Audio (`/assets/sounds/`)

Déposez vos fichiers audio `.mp3` ou `.ogg` dans ce dossier pour activer la lecture des enregistrements haute fidélité dans l'onglet **Nature & ASMR** :

- `rain.mp3` (ou `rain.ogg`) : Pluie douce
- `waves.mp3` (ou `waves.ogg`) : Vagues océaniques
- `snow.mp3` (ou `snow.ogg`) : Craquement de neige
- `ice.mp3` (ou `ice.ogg`) : Glace qui craque
- `fire.mp3` (ou `fire.ogg`) : Feu de cheminée

> **Note technique :**
> - Lorsqu'un fichier est présent, `SoundEngine` le décode via `AudioContext.decodeAudioData()` et applique un **Seamless Loop avec Crossfade automatique** (double `AudioBufferSourceNode` superposés en fondu croisé aux extrémités de la boucle) pour éliminer toute coupure.
> - Si un fichier est absent, l'interface affiche un badge **"Fichier manquant (Synthèse)"** sur la tuile correspondante et bascule automatiquement sur un générateur procédural Web Audio API (pluie procédurale, houle modulée, pas feutrés dans la neige, résonance cristalline ou crépitement de foyer) afin que l'application reste 100% fonctionnelle.

