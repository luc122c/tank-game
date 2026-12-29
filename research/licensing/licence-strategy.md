# Licence strategy: what to use instead of CC0-only

Reviewed 2026-12-28. This is a practical recommendation, not legal advice.

## The requirements

- Assets may be **reused, remixed and redistributed**.
- We **can give credit**.
- The game is not intended to make money, but the licence should not create needless uncertainty if that changes.
- Applies to textures, 3D models, audio, UI and code, with a separate ledger for third-party files.

## Recommendation

Use a **CC0 + CC BY** pool for third-party assets and publish our own work under separate, simple licences:

| Part | Recommended licence | Why |
|------|---------------------|-----|
| Game code | **MIT** | Matches Three.js's MIT licence, is short/permissive, and allows reuse, modification and redistribution with the copyright notice. |
| Our original art, models, audio, writing and UI | **CC BY 4.0** (fallback: CC0 for small/trivial assets) | Anyone may reuse, remix and redistribute, including commercially, as long as they credit us and link the licence. Credit satisfies our preference; no share-alike complications. |
| Third-party assets | Accept **CC0 1.0**, **CC BY 4.0** and **CC BY 3.0** | All three allow reuse, remixing and redistribution in an open asset pack with at most an attribution obligation. Record the exact version. |

### Why CC BY 4.0 is the alternative to CC0

CC BY 4.0 lets anyone share (copy and redistribute in any medium or format) and adapt (remix, transform, build upon) the work for any purpose, even commercially. The conditions are modest:

1. Give appropriate credit (creator, copyright notice if supplied, title if supplied, source link).
2. Link to the licence.
3. Indicate whether changes were made.
4. Do not imply the creator endorses the project.
5. Do not apply legal/technical restrictions that stop others from exercising the licence.

Official deed: https://creativecommons.org/licenses/by/4.0/

That fits "we can give credit" directly, and it is friendlier to downstream remixing than a no-derivatives or non-commercial licence.

### Why not NonCommercial (CC BY-NC 4.0)

- "We do not plan to make money" is a product intention, not a legal definition. Ads, donations, grants, paid hosting, bundles, merchandise or a future commercial release can all raise the question of what counts as commercial.
- NC assets cannot be mixed into a derivative that is released under CC BY, because CC BY permits commercial use. This complicates an open asset pack.
- NC does not help us redistribute or remix any more than CC BY does. It only reduces who else may use the result.
- If the goal is a free, openly shareable game, CC BY or CC BY-SA is simpler than NC. Use NC only if keeping commercial use out is more important than easy mixing and redistribution.

### Why not NoDerivatives (CC BY-ND 4.0)

ND forbids sharing modified material. It fails the remix requirement (retexturing a model, cropping a texture or adjusting a mesh would all be adaptations). Avoid for game assets.

### CC BY vs CC BY-SA 4.0

CC BY-SA adds a ShareAlike condition: if you remix, transform or build on the material, your contribution must be released under the same licence. Official deed: https://creativecommons.org/licenses/by-sa/4.0/

- **Choose CC BY-SA for the project's own assets** only if keeping all derivatives open is the goal. It still allows reuse/remixing/redistribution and credit is given.
- **If mixing sources**, BY-SA is stricter: a modified BY-SA asset must remain BY-SA, while a CC BY-only release cannot absorb it without complying with BY-SA. Keep BY-SA assets in a separately labelled pack (or aim for an all-BY-SA asset pack).
- **Do not mix BY-SA and custom stock licences** (Pexels/Pixabay/Unsplash) in the same adapted asset; their conditions are not designed to interoperate.
- For this project, **CC BY 4.0 is the simpler default**; BY-SA is the deliberate "keep it open" variant.

### CC0's role

CC0 remains the easiest licence for third-party assets because it needs no credit and can be mixed into CC BY or CC BY-SA works. We can still credit CC0 creators voluntarily in `CREDITS.md`. A pool of CC0 + CC BY gives the widest choice of quality assets with manageable bookkeeping.

### Custom stock licences (Pexels, Pixabay, Unsplash)

These are fine for textures used *inside* a free game, but they are not open-content licences:

- They restrict selling or redistributing the raw image on its own, and some restrict compiling images into a competing service.
- If we publish an open asset pack or want others to extract and remix our raw textures, custom licences do not provide that freedom.
- They add per-image risk around trademarks, logos, people and artworks depicted in photographs.

So if "reuse, remix and redistribute" applies to the asset files themselves, prefer **CC0 / CC BY / CC BY-SA** sources. If it only applies to the finished game, Pexels/Pixabay/Unsplash can be allowed as a secondary convenience, with per-file records and a no-brands/logos rule.

## 3D models: same principle, stricter checks

3D model marketplaces mix licences more than photo sites. The same **CC0 + CC BY 4.0/3.0** rule works, but verify each model page before download.

### Accepted for an open, remixable asset pool

| Source | Licence evidence | Good for | Caveats |
|--------|------------------|----------|---------|
| [Kenney](https://kenney.nl/assets) | [Support FAQ](https://kenney.nl/support): all assets on asset pages are CC0; each asset page also shows the licence | Modular city kits, buildings, roads, vehicles, props, UI and audio | Stylish, toy-like low-poly look; combos of packs may need colour grading to match. Ideal for mobile. |
| [Quaternius](https://quaternius.com/) — **CC0-labelled packs only** | Each pack page states its licence. E.g. [Downtown City MegaKit](https://quaternius.com/packs/downtowncitymegakit.html) and [Animated Tanks Pack](https://quaternius.com/packs/animatedtanks.html) show CC0. | Stylized low-poly city pieces, tanks, robots, monsters | Quaternius also uses its own **Quaternius Asset License (QAL)** on some packs. QAL forbids redistributing the assets themselves (even modified) as an asset pack ([QAL text](https://quaternius.com/license.html)). That fails our raw-asset redistribution rule, so check the individual pack badge and avoid QAL packs. |
| [KayKit](https://kaylousberg.itch.io/) | Free pack pages state CC0 1.0, e.g. [Adventurers](https://kaylousberg.itch.io/kaykit-adventurers), [Character Animations](https://kaylousberg.itch.io/kaykit-character-animations) | Stylized low-poly characters, animation sets, modular medieval/fantasy props | Strongest for fantasy/dungeon content, not modern city blocks. The profile also sells paid bundles; verify each pack page. |
| [Poly Haven models](https://polyhaven.com/models) | [All assets CC0](https://polyhaven.com/license) | Props, rocks, vegetation, furniture, realistic scanned assets, plus textures/HDRIs | Mostly individual props rather than full game-ready city kits. Check polygon counts for mobile. |
| [ambientCG](https://ambientcg.com/) | [All assets CC0 1.0](https://ambientcg.com/license) | Mostly materials; a small number of 3D assets | Not a broad model library. |
| [Poly Pizza](https://poly.pizza/) | Per-model CC0 or CC BY; terms say downloaders must follow the model's Creative Commons licence ([terms](https://poly.pizza/docs/tos)) | Low-poly props from many creators | Per-model check required. Prefer CC0, then CC BY 3.0/4.0. Credit the creator. Avoid scraping/automated bulk download (site forbids it). |
| [Sketchfab](https://sketchfab.com/) downloadable models | Per-model Creative Commons or Standard licence ([download help](https://help.sketchfab.com/hc/en-us/articles/201368589-Downloading-3D-models)) | Any style, specific hero props | Must have download enabled. Choose only CC0 or CC BY (not NC/ND/SA unless deliberately accepted). The CC licence chosen at download time persists even if the author changes it later. Credit creator and Sketchfab. |
| [OpenGameArt](https://opengameart.org/) | Per-submission licence (CC0, CC BY, CC BY-SA, OGA-BY, GPL) | Community game art and audio | Read every submission page; skip NC/ND/GPL for the open pool. |
| [itch.io free 3D assets](https://itch.io/game-assets/free) | Per-creator licence; CC0 filter available under game assets | Low-poly packs, niche styles | Verify each pack page and included licence file; "free" alone is not enough. |

### Not recommended for an open, remixable asset pool

- **Quaternius Asset License packs:** usable inside a game, but you may not redistribute the (original or modified) assets as assets. That conflicts with sharing an open asset pack.
- **Sketchfab / Fab "Standard" or other royalty-free licences:** often permit use in a finished game but forbid distributing the raw model or a competing asset. Not open.
- **CC BY-NC, CC BY-ND, CC BY-NC-SA, CC BY-NC-ND:** fail commercial-freedom, remixing or redistribution goals.
- **GPL art packs:** GPL is a software licence; applying it to game art creates awkward distribution questions. Prefer CC licences for art.
- **"Free for personal use", "free with attribution", or unclear licence pages:** reject unless the exact terms clearly permit our use and redistribution.
- **Fan art or models of existing characters, vehicles, logos or franchises:** reject regardless of licence, because the uploader cannot license someone else's IP.

### Practical 3D pipeline and credit checklist

- Prefer **glTF/GLB** exports for Three.js. If a pack is FBX/OBJ/Blend only, convert it with Blender and record that conversion as a modification.
- Check the pack's own licence file, not just the download page. Some packs bundle textures, fonts or animations with separate notices.
- Keep a ledger entry per model or pack: `local file`, `title`, `creator`, `source URL`, `licence + version`, `licence evidence saved`, `changes made`, `used in`.
- A CC BY credit line should look like: *"Low Poly City Block" by Jane Doe, licensed under CC BY 4.0 (source link). Modified: retextured, combined into level geometry.* For CC BY 3.0 models include the title if supplied and link the 3.0 deed.
- Do not ship a downloaded pack wholesale if only one or two models are used; copy only the needed files and their licence text.
- **Mobile budget matters more than quantity.** Use 3D packs for the hero tank, the boss and a few standout props; build most buildings, roads and ruined blocks procedurally/from modular boxes. Instancing and shared materials will matter more than whether a model is CC0.

## Suggested project policy (pending user approval)

1. **Code:** MIT.
2. **Our original game assets:** CC BY 4.0, with a `CREDITS.md` naming the project and linking the licence. CC0 may be used for trivial assets.
3. **Third-party assets:** CC0, CC BY 4.0 or CC BY 3.0 by default. CC BY-SA 4.0 only as a deliberate exception with its own labelling. No NC, ND, GPL-art, QAL-style no-redistribution or unclear licences.
4. **Custom stock/marketplace licences** (Pexels, Pixabay, Unsplash, Sketchfab Standard, QAL): allowed only for finished-game use, not for the open asset pack, unless the policy is changed.
5. **Credit files:** `CREDITS.md` for people; `ASSET-LICENSES.md` or `assets/LICENSES.json` for machine-checkable provenance; include full licence text/links under `licenses/`.
6. **Reject:** logos/brands, identifiable people without releases, fan art, and anything copied from *Tank! Tank! Tank!*.
