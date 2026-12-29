# Stock texture source review

Reviewed 2026-12-28 against the sites' own licence pages. This review checks whether the suggested sources fit the project's stated rule: **game assets must be CC0**. It is not legal advice.

## Summary

Most of the suggested sites are **not CC0**. They offer their own free-to-use licences, which can be suitable for a game but have conditions and do not waive copyright. Several suggested entries are not texture sites at all.

| Site | What it is now | Licence status | Fits strict CC0 rule? | Notes for this project |
|------|----------------|----------------|------------------------|------------------------|
| [StockSnap](https://stocksnap.io/) | Photo site with a texture search (about 1,370 texture results) | States every image is **CC0 1.0** ([licence page](https://stocksnap.io/license)) | **Yes** | Best fit from the suggested list. Mostly photographic textures, not always seamless; inspect each image for logos, brands or people and crop/tile/grade before use. |
| [Pexels](https://www.pexels.com/) | Photos and videos; texture search | **Pexels License**, not CC0 ([licence](https://www.pexels.com/license/)) | No | Free for commercial use; attribution not required; modification allowed. Cannot sell unaltered copies, redistribute on stock/wallpaper sites, imply endorsement or use as a trademark. Users must still clear depicted brands/IP. |
| [Pixabay](https://pixabay.com/) | Photos, illustrations, vectors, video, audio | **Pixabay Content License**, not CC0 ([summary](https://pixabay.com/service/license-summary/)) | No | Free for commercial use; attribution not required; modification allowed. No standalone sale/distribution; trademark, logo and third-party-rights limits. Some older uploads may have been CC0, but that cannot be assumed from the site-wide licence today. |
| [Unsplash](https://unsplash.com/) | Photos | **Unsplash License**, not CC0 ([licence](https://unsplash.com/license)) | No | Broad, irrevocable copyright licence for commercial use; attribution not required. Cannot compile images to replicate a competing service; does not cover trademarks, logos or identifiable people/artworks in the frame. |
| [Stockio](https://stockio.com/) | Now a web-design/dev tools and article site, with resource lists | No stock-photo licence found; old `/license/` path returns 404 | No | Not a usable texture library. Its old stock-photo site is gone. |
| [Unminus](https://www.unminus.com/) | Now a **CC0 music** site | Music licence only ([licence link](https://www.unminus.com/license)) | N/A for textures | Not a texture source. Could be checked later for CC0 music, but that is outside the current city-texture task. |
| [unsample.net](https://unsample.net/) | Placeholder-image ZIP generator powered by Lorem Picsum | Random placeholder photos from the Picsum/Unsplash pipeline; no texture licence | No | Not a curated texture library. Useful only for throwaway mockups, not shipping game assets. |
| [Befonts](https://befonts.com/) | Font directory | **Mixed per-font licences**: personal use, commercial use, demo, open source, etc. ([terms](https://befonts.com/terms-of-use), [licence guide](https://befonts.com/licenses)) | No (by default) | Not a texture source. For strict CC0, use only a font whose own download includes a CC0/public-domain grant. Simpler: use system fonts or draw HUD lettering ourselves so there is no bundled font licence. |
| [Clipdad](https://www.clipdad.com/) | Site currently returns 404 | Historically advertised **CC BY 4.0** music | No | Not textures, not CC0, and not currently reachable. |
| [awesome-stock-resources](https://github.com/neutraltone/awesome-stock-resources) | Curated link list on GitHub | The **list itself** is CC0 1.0; linked sites have their own licences | Only as an index | Useful to discover sources, but its headings are not authoritative: it currently lists Pexels under "CC0-license" even though Pexels' licence is not CC0. Always verify at the destination. |
| Medium article on Unsample | Blog post about how unsample.net was built | N/A | No | Not a stock resource; likely included by mistake. |

## Better CC0-first sources found through the index

| Source | What it provides | Licence evidence | Why it is a good fit |
|--------|------------------|------------------|----------------------|
| [Poly Haven](https://polyhaven.com/textures) (formerly TextureHaven) | PBR textures (concrete, asphalt, brick, paving, metal, plaster, etc.), HDRIs and models | [All assets CC0](https://polyhaven.com/license) | Purpose-built seamless game textures, predictable resolutions, no attribution required. Strongest choice for city surfaces. |
| [ambientCG](https://ambientcg.com/) | PBR materials, including road, paving, brick, concrete and metal sets | [All assets CC0 1.0](https://ambientcg.com/license) | Large CC0 material library; explicit permission to include raw files in a game. |
| [StockSnap](https://stocksnap.io/) | CC0 photographs, including generic surface photos | [All images CC0 1.0](https://stocksnap.io/license) | Good for non-seamless accents (signs, weathered surfaces, skyline cut-outs) if checked per image. |
| Other CC0 categories in awesome-stock-resources | Photos, icons, patterns, video, sound | Each destination must be checked | Potential later sources for UI icons, sky/backdrop photos and audio; do not import anything without an item-level licence record. |

## Practical recommendation for the city level

1. **Keep strict CC0.** It matches the original requirement and keeps the asset ledger simple: every shipped file has a CC0 or public-domain source, or was authored for this project. Use Poly Haven and ambientCG for seamless PBR materials and StockSnap only for CC0 photographic accents.
2. **Do not use Pexels, Pixabay or Unsplash unless the CC0-only rule is relaxed.** Their licences permit many commercial game uses, so they are not dangerous in themselves; they simply are not CC0 and add attribution/condition tracking and third-party-rights checks.
3. **Avoid photo textures as the main surface treatment.** Low-poly city blocks look better and run faster on phones with a small set of tinted, seamless materials plus painted/vertex-colour details:
   - asphalt / road surface
   - pavement / concrete
   - brick or plaster facade
   - glass/window grid (can be shader- or geometry-based)
   - rusted or painted metal
   - crater/rubble or scorched-ground variant
4. **Phone budget.** Start at 512 px per material and use 1024 px only for hero surfaces. Export WebP (or KTX2/Basis if needed later). Keep normal maps optional; base colour + roughness and good lighting will carry the stylised look.
5. **Provenance record.** For every adopted texture, record: asset name, direct URL, author/site, licence name and snapshot date, any modifications made, and the exported file path. Store the licence text/screenshot where practical.
6. **No fonts needed.** Use a CSS system font stack (`system-ui`, `Arial Black`, etc.) or hand-built HUD lettering; system fonts are not bundled assets. If we later want a display font, choose one explicitly released under CC0/public domain and record its licence.

## Decision needed

The user's original rule is **CC0 only**, but the suggested list includes several custom-licence sites. Choose one:

- **Strict CC0 (recommended):** use StockSnap + Poly Haven + ambientCG and any other verified CC0 source.
- **Free-to-use expansion:** also allow Pexels/Pixabay/Unsplash under their own licences, with per-file records and no branded/logo-heavy images.
