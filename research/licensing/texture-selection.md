# City texture selection

Selected on 2026-12-29 from ambientCG (all ambientCG assets are released under the Creative Commons CC0 1.0 Universal public-domain dedication: https://docs.ambientcg.com/license/). No Pexels, Pixabay or Unsplash assets were used.

| Local file | ambientCG asset | Source page | Download used | Licence | Processing |
|------------|-----------------|-------------|---------------|---------|------------|
| `public/textures/asphalt.webp` | Asphalt 012 (`Asphalt012`) | https://ambientcg.com/view?id=Asphalt012 | https://ambientcg.com/get?file=Asphalt012_1K-JPG.zip (1K JPG) | CC0 1.0 (`https://creativecommons.org/publicdomain/zero/1.0/`) | `Asphalt012_1K-JPG_Color.jpg` cropped/fitted to 512×512 with Lanczos, converted to WebP quality 82; applied as tiling road material |
| `public/textures/concrete.webp` | Concrete 034 (`Concrete034`) | https://ambientcg.com/view?id=Concrete034 | https://ambientcg.com/get?file=Concrete034_1K-JPG.zip (1K JPG) | CC0 1.0 (`https://creativecommons.org/publicdomain/zero/1.0/`) | `Concrete034_1K-JPG_Color.jpg` cropped/fitted to 512×512 with Lanczos, converted to WebP quality 82; applied as tiling concrete/pavement material |
| `public/textures/facade.webp` | Facade 001 (`Facade001`) | https://ambientcg.com/view?id=Facade001 | https://ambientcg.com/get?file=Facade001_1K-JPG.zip (1K JPG) | CC0 1.0 (`https://creativecommons.org/publicdomain/zero/1.0/`) | `Facade001_1K-JPG_Color.jpg` cropped/fitted to 512×512 with Lanczos, converted to WebP quality 82; applied as tiling grey-blue building facade material |

## Licence evidence checked

- ambientCG API records for all three assets returned HTTP 200 with matching `assetId` values (`Asphalt012`, `Concrete034`, `Facade001`) and 1K JPG download entries.
- ambientCG's site states its assets are under a CC0 / Public Domain license (`https://ambientcg.com/view?id=Asphalt012` page text and `https://docs.ambientcg.com/license/`).
- Textures are attributed in `app/data/credits.ts` (category `texture`, licence `CC0-1.0`) and listed in the public licence/credits pages. CC0 does not require attribution, but provenance is recorded.
- Only the base colour maps were kept in the repository; the source ZIPs and other maps stay out of the repo. Full CC0 text is at `public/licenses/CC0-1.0.txt`.
