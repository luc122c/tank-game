# Credits and Licences pages — proposed content model

Status: agreed that both pages are required; detailed layout to be finalised in the design spec.

Two related Nuxt routes:

- `/credits` — human-readable thank-yous and attribution for people, projects and organisations.
- `/licences` — organised inventory of every library and asset used, with licence links and change notes.

Keeping them separate avoids turning the credits page into a wall of legal text, while still making the licence record complete and easy to audit.

## `/credits`

Grouped by contribution, for example:

- **Built with:** Nuxt, Vue, Three.js, Vite (linked to their projects).
- **3D models:** creator / pack name, linked to source; note modifications such as "retextured" or "combined into city blocks".
- **Textures and HDRIs:** creator / asset name, linked to source.
- **Audio and music:** creator / track or sound name.
- **Icons, fonts and UI:** creator and licence.
- **Special thanks:** playtesters, feedback, references that inspired the game (without implying endorsement).

Each entry can carry a short credit line, for example:

> "Low Poly City Block" by Jane Doe, licensed under CC BY 4.0. Modified: retextured and combined into level geometry.

## `/licences`

Organised by category, matching how the user asked for it:

1. **Game code and original work**
   - Project code — MIT (include copyright line and full licence text/link).
   - Original models, textures, audio, UI and writing — CC BY 4.0 (link to deed and full licence).
2. **Libraries and tools**
   - Table of package name, version, licence, copyright holder, and link to the package/licence. Start with Nuxt, Vue, Three.js, Vite and TypeScript; add any Nuxt modules, test tools or helpers actually shipped.
   - Include build-only tools such as TypeScript even though they do not ship in the browser bundle, clearly marked "build tooling".
3. **3D models**
   - One row per pack or model: local file/slug, title, creator, source URL, licence and version, changes made, where used.
   - Only CC0 / CC BY 4.0 / CC BY 3.0 by default; any accepted CC BY-SA item is clearly labelled as an exception.
4. **Textures and materials**
   - Same fields as models; include HDRIs/skyboxes if used.
   - Note whether an image was cropped, tiled, graded or used as a reference only.
5. **Audio and music**
   - Track/sound title, creator, source, licence/version, edited or looped, where used.
6. **Fonts, icons and UI resources**
   - Name, creator/source, licence. Prefer system fonts or self-made lettering to avoid font-licence obligations.
7. **Licence texts and evidence**
   - Store full licence texts under a `licenses/` folder (or as static text/Markdown) and link them from the page.
   - Keep provenance snapshots (licence URL, access date, author/title) with each adopted asset.

## Single source of truth

Use one machine-readable manifest, for example `app/data/credits.ts` (or JSON generated from an asset ledger), with entries shaped roughly as:

```ts
type CreditEntry = {
  id: string
  category: 'library' | 'model' | 'texture' | 'audio' | 'font-ui' | 'original'
  title: string
  creator?: string
  sourceUrl?: string
  licence: 'CC0-1.0' | 'CC-BY-4.0' | 'CC-BY-3.0' | 'MIT' | 'Apache-2.0' | string
  licenceUrl: string
  changes?: string
  usedIn?: string
  attributionText?: string
}
```

Both pages render from this manifest so an asset cannot appear in the game without an entry on both pages. A small build/test check should fail if a game asset or shipped dependency has no licence record. This is a design proposal; implementation details come after the spec is approved.

## Rules

- Reference images of *Tank! Tank! Tank!* stored in `/research/reference-images/` are **not** shipped and must not appear on the public credits page as game assets; they are internal research only.
- CC0 credits are optional legally, but we include them because the user wants a credits page.
- CC BY credits must include creator, source, licence link and an indication of changes.
- Only count assets actually used in the build; do not credit unused downloads.
- No logos, brand names or people from stock photography in shipped assets without checking rights.
- Keep a clear "last updated" date and app version on the licences page.
