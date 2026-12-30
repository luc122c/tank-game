# Icon selection

Selected 2026-12-29. Preset avatar icons are extracted from **Game Icons** via the Iconify icon-data package `@iconify-json/game-icons@1.2.4`.

| Local location | Icon set | Creator | Source | Licence | Processing |
|----------------|----------|---------|--------|---------|------------|
| `app/data/avatars.ts` (inline SVG paths) | Game Icons (4,134 icons, 512×512 viewBox) | Lorc, Delapouite, Carl Olsen, sbed | https://game-icons.net/ (Iconify set page: https://icon-sets.iconify.design/game-icons/) | **CC BY 3.0** (`https://creativecommons.org/licenses/by/3.0/`, full text in `public/licenses/CC-BY-3.0.txt`) | Eight icons exported as SVG path data and recoloured for avatar tiles |

## Icons used

| Avatar id | Game Icons name | Author | Iconify id | Source |
|-----------|-----------------|--------|------------|--------|
| `bolt` | power-lightning | Lorc | `game-icons:power-lightning` | https://game-icons.net/1x1/lorc/power-lightning.html |
| `gear` | cog | Lorc | `game-icons:cog` | https://game-icons.net/1x1/lorc/cog.html |
| `star` | round-star | Delapouite | `game-icons:round-star` | https://game-icons.net/1x1/delapouite/round-star.html |
| `shield` | shield | sbed | `game-icons:shield` | https://game-icons.net/1x1/sbed/shield.html |
| `antenna` | robot-antennas | Delapouite | `game-icons:robot-antennas` | https://game-icons.net/1x1/delapouite/robot-antennas.html |
| `flame` | flame | Carl Olsen | `game-icons:flame` | https://game-icons.net/1x1/carl-olsen/flame.html |
| `wrench` | wrench | sbed | `game-icons:wrench` | https://game-icons.net/1x1/sbed/wrench.html |
| `chevron` | upgrade | Delapouite | `game-icons:upgrade` | https://game-icons.net/1x1/delapouite/upgrade.html |
| touch D-pad arrows | plain-arrow | Delapouite | `game-icons:plain-arrow` | https://game-icons.net/1x1/delapouite/plain-arrow.html |

## Licence evidence and attribution

- Iconify collection metadata (`https://api.iconify.design/collections?prefix=game-icons`) lists author **GameIcons** and licence **CC BY 3.0**.
- Game Icons upstream licence: https://github.com/game-icons/icons/blob/master/license.txt
- Attribution, individual authors, icon titles and source links are in `app/data/credits.ts` (`game-icons`) and rendered on `/credits`; `/credits` links the CC BY 3.0 full text.
- `app/data/touchIcons.ts` stores the `plain-arrow` path locally; `app/components/game/TouchControls.vue` rotates it for Forward/Left/Right/Reverse while keeping the words as `aria-label`s.
- Iconify itself (framework/tooling) is MIT and is only used as a build/source catalog here; no runtime Iconify package or API request is shipped. `app/data/avatars.ts` contains only the eight selected path strings, recoloured to match the site palette.

## Icons considered but not used

- **Solar** (`https://icon-sets.iconify.design/solar/`, CC BY 4.0) was reviewed and liked, but Game Icons was chosen for its stronger arcade silhouettes.
- Original hand-drawn avatar paths (CC BY 4.0) were replaced by the Game Icons set.
