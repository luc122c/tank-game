# Icon selection

Selected 2026-12-29. Preset avatar icons are extracted from **Game Icons** via the Iconify icon-data package `@iconify-json/game-icons@1.2.4`.

| Local location | Icon set | Creator | Source | Licence | Processing |
|----------------|----------|---------|--------|---------|------------|
| `app/data/avatars.ts` (inline SVG paths) | Game Icons (4,134 icons, 512×512 viewBox) | GameIcons contributors | https://game-icons.net/ (Iconify set page: https://icon-sets.iconify.design/game-icons/) | **CC BY 3.0** (`https://creativecommons.org/licenses/by/3.0/`, full text in `public/licenses/CC-BY-3.0.txt`) | Eight icons exported as SVG path data and recoloured for avatar tiles |

## Icons used

| Avatar id | Game Icons name | Iconify id |
|-----------|-----------------|------------|
| `bolt` | power-lightning | `game-icons:power-lightning` |
| `gear` | cog | `game-icons:cog` |
| `star` | round-star | `game-icons:round-star` |
| `shield` | shield | `game-icons:shield` |
| `antenna` | robot-antennas | `game-icons:robot-antennas` |
| `flame` | flame | `game-icons:flame` |
| `wrench` | wrench | `game-icons:wrench` |
| `chevron` | upgrade | `game-icons:upgrade` |

## Licence evidence and attribution

- Iconify collection metadata (`https://api.iconify.design/collections?prefix=game-icons`) lists author **GameIcons** and licence **CC BY 3.0**.
- Game Icons upstream licence: https://github.com/game-icons/icons/blob/master/license.txt
- Attribution and change note are in `app/data/credits.ts` (`game-icons`), rendered on `/credits`; `/licences` links the CC BY 3.0 full text.
- Iconify itself (framework/tooling) is MIT and is only used as a build/source catalog here; no runtime Iconify package or API request is shipped. `app/data/avatars.ts` contains only the eight selected path strings, recoloured to match the site palette.

## Icons considered but not used

- **Solar** (`https://icon-sets.iconify.design/solar/`, CC BY 4.0) was reviewed and liked, but Game Icons was chosen for its stronger arcade silhouettes.
- Original hand-drawn avatar paths (CC BY 4.0) were replaced by the Game Icons set.
