# 3D model selection

Selected 2026-12-29. Third-party models follow the project asset policy: CC0, CC BY 4.0 or CC BY 3.0 only, with provenance recorded.

| Local file | Model | Creator | Source page | Download | Licence | SHA-256 | Processing |
|------------|-------|---------|-------------|----------|---------|---------|------------|
| `public/models/quaternius-tank.glb` | Tank | Quaternius | https://poly.pizza/m/jWS1CLA0RO | https://static.poly.pizza/52977e64-f4b3-4845-9d44-fe50ec8154e3.glb | CC0 1.0 (`https://creativecommons.org/publicdomain/zero/1.0/`) | `1e46eaeef496c569f7b8e85aae8c49e113568d12c0f303e641b7a3d2e0b4b700` | Original 836,728-byte GLB (5 meshes, 5 untextured PBR materials, track animation clips). Used as the player/wingman tank. At runtime, meshes are baked to canonical metre scale, recoloured by material slot for player/wingman roles, and `Tank_Turret`/`Tank_Gun` are re-pivoted for auto-aim elevation/yaw; the original gun is swapped for original Rotary/Siege Rocket gun models while those weapons are equipped. |

## Licence evidence

- Poly Pizza model page lists creator **Quaternius**, **Public Domain (CC0 1.0)**, title **Tank** (checked 2026-12-29).
- Quaternius is credited in `app/data/credits.ts` (`model-quaternius-tank`); CC0 does not require attribution.
- The downloaded GLB is untextured and self-contained; no external texture files or animation clips are shipped separately.
- Source animations (`TankArmature|Tank_Forward`, etc.) are not used; movement/track motion stays procedural.

## Candidates not adopted

- **Kenney City Kit (Industrial)** (`https://kenney.nl/assets/city-kit-industrial`, CC0): deferred to the next phase for city buildings/props.
- Other CC0 tank models reviewed but not chosen: Quaternius Animated Tanks Pack (Poly Pizza bundle), Kenney City Kit detail tanks, tevy Main Battle Tank (63k tris, meshopt/KTX2).
