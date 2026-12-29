# Findings from the research

Researched 2026-12-28. Source numbers in brackets point to [sources.md](sources.md). Items labelled **Proposal** are our interpretation for the new game, not facts about *Tank! Tank! Tank!*.

## 1. There are two different games to study

*Tank! Tank! Tank!* is a 2009 arcade third-person tank shooter from Namco Bandai, ported to Wii U in 2012 [S1][S2][S3]. Most modern reviews, high-resolution screenshots and "story mode" descriptions concern the Wii U port. The arcade original is the better model for pick-up-and-play spectacle; the Wii U version is useful mainly for enemy designs, additional settings and a list of pitfalls to avoid.

**Arcade original (2009)**

- Runs on Namco System ES1 hardware and uses a sit-down cabinet with a tall, vertical monitor, steering wheel with fire buttons, forward/reverse pedals, a camera for player faces ("NamCam"), and pneumatic seat/wheel feedback [S2][S3][S4][S6].
- Up to four players, linked across cabinets; Arcade Heroes' cabinet had two seats per cabinet [S4].
- Three modes: fight huge enemies together, free-for-all, and team battle [S2][S4].
- Arcade co-op stage updates rotated enemies: the 2010 update introduced Bee-Bots and Octo-Giant and alternated them monthly with the original Arachnos spiders and Red Dragon [S5].
- Arcade reviewers praised the fast, frantic action, the spectacle of destruction, the motion cabinet, the weapon variety and the ease of understanding it [S4][S5]. Several called the content short, but that mattered less in an arcade setting [S4].

**Wii U port (2012)**

- Adds a story mode, extra tanks, tank upgrades, medal-gated progression, offline/local multiplayer, maps such as beach, canyon, volcano and moon base, and the asymmetric "My Kong" mode [S1][S8][S15][S20].
- The core loop remains: drive a tank, auto-target monsters, shoot, pick up temporary weapons, and clear a timed mission [S9][S11][S12].
- Reviews were mostly negative: repetitive missions, shallow content, slow tank handling, automatic aiming that sometimes picks the wrong target, a random weapon-drop system, and a grind that forces repeated missions with different tanks [S9][S10][S11][S12][S13][S14].
- The "sluggish tank" and "wrong target" complaints are especially relevant to our control design [S10][S12].

## 2. Arcade co-op structure: a small location with three escalating missions

A detailed Japanese arcade player's guide from 2012 lists the co-op stage choices as:

1. City (市街地, *shigaichi*)
2. Ruins (遺跡, *iseki*)
3. Industrial complex (コンビナート, *konbināto*)
4. "Super strong" hard mode (メチャつよ) [S17][S18]

The guide describes three missions per location [S17][S18]:

| Mission | Typical goal | Examples from the guide |
|---------|--------------|-------------------------|
| 1 | Destroy 100 small robots within the time limit | City: 100 spider robots; ruins: 100 centipede robots; industrial complex: 100 bee robots [S19][S21][S22] |
| 2 | Defeat a single large mid-boss | City: Red Dragon; ruins: Griffon (golden bird); industrial complex: Giant Octopus [S21][S23][S24] |
| 3 | Defeat several large bosses, then a final boss | City: 2 Building Robots → 3 Building Robots → Building Robot King; ruins: 2 fire Titans → 3 ice Titans → King Titan [S20][S25] |

Key details from the guide and gameplay footage:

- **Mission 1 is the warm-up.** Enemies keep spawning from roughly predictable locations; killing marked red enemies triggers chain explosions; the player learns where enemies appear while shooting them [S19][S21][S22]. The city capture shows a "quota 100" counter alongside the timer [S29].
- **Mission 2 introduces a real boss.** The normal cannon is not enough; the player needs dropped heavy weapons. The boss has a visible health bar and can grab or bite the tank. In the Griffon fight the arena has little depth: backing up quickly hits a wall [S21][S23].
- **Mission 3 is a boss rush** with waves of large enemies followed by a stronger variant. The arena is mostly a flat combat floor backed by scenery; the city has buildings but the ruins have fewer, making the Titan fight slightly easier [S20][S25].
- **The clock is the pressure.** The guide says next-mission progress requires finishing with at least 10 seconds left; clearing with 10 seconds or less ends the run. Time does not carry over between missions [S17][S23]. A late city boss fight is described as starting at 150 seconds, with the player hoping to have 50–60 seconds left when the final boss appears [S20]. These numbers are the player's observations, not an official balance sheet.
- **Death costs time, not the run.** The guide says the tank respawns repeatedly, so losing a life mostly costs clock time [S18].
- **There is a special mission.** The operator's manual says co-op normally consists of two missions and activates a special mission if both are cleared with high scores [S3, §7-2-1]. A later arcade video shows a city special mission card, "TEAM UP / DOWN THE BUILDROIDS / IN 150 SECONDS", followed by waves of building bosses [S27]. These accounts differ from the three-mission guide; the most likely explanation is software revisions or regional/update differences, because the arcade received updates over time [S5]. **We should not treat any single mission count as universal.**

**What a "level" means in the original.** A co-op stage is a small, self-contained arena tied to one themed backdrop. It is not an open city to explore. City and ruins differ mainly in scenery, destructible set pieces, small-enemy type and boss family [S17][S20][S27][S28][S29][S35].

## 3. Core mechanics

### Driving, aiming and camera

- Arcade controls: steering wheel turns the tank, one pedal drives forward, one reverses, and the wheel buttons fire. There is no separate aim control or weapon-select control [S2][S3][S4].
- The camera sits behind and above the tank, looking toward the enemy. On the vertical monitor the tank occupies the bottom of the frame and enemies fill the middle and upper frame [S3][S27][S29].
- Aiming is automatic with a large lock-on target circle; the player mostly steers the tank to line targets up and presses fire [S19][S21]. Players cannot manually switch lock-on target. The guide suggests backing up to bring enemies on top of buildings into the reticle [S19].
- The tank can drive forward/back and turn, with limited arena depth. On the Wii U, reviewers complained tanks turn slowly and that automatic aiming frustrates attempts to hit a chosen enemy [S10][S12]. This was less damaging on the arcade cabinet, where expectations and controls were different [S4].

### Weapons

The standard weapon is an unlimited tank cannon. Damaging or killing enemies releases temporary weapon pickups. Driving over a pickup replaces the current weapon; the guide says picking one up also restores a little health [S18][S21].

Weapons seen across arcade material, reviews and the guide:

| Weapon | Notes from sources |
|--------|--------------------|
| Tank cannon | Default unlimited shot [S18] |
| Machine gun | Rapid fire, limited ammunition [S18][S23] |
| Plasma bolt | Stuns enemies for a short time [S18]; listed on the flyer and by Arcade Heroes [S4][S6] |
| Multi-missile rack | Several missiles per pickup [S18]; flyer and Arcade Heroes [S4][S6] |
| Colossal missile | Single huge missile; huge damage and knocks giant bosses down [S18][S23]; flyer calls it "pretty much a nuke" [S4] |
| Mega-beam | Very high damage beam; rare drop in the Griffon mission [S18][S23] |
| Flamethrower | Short-range stream, appears in the ruins mission [S21] |
| Squirt gun | Joke weapon, not effective [S4] |

The guide gives approximate damage numbers (for example, Colossal Missile = 500, Mega-Beam = 800) and colour-coded pickup frames (machine gun yellow, multi-missile red, colossal missile purple, mega-beam blue) [S18][S23]. Treat the numbers as fan measurements, not official data. The guide also says collecting the same missile type stacks spare ammunition, while picking up a different type discards the old weapon's remaining ammo [S18]. Wii U reviews likewise criticise accidentally replacing a strong weapon with a weaker one [S10][S21].

### HUD and feedback

Visible in arcade captures and footage:

- Three-digit **timer** at the top of the screen [S8][S27][S29].
- **Quota / enemies remaining** counter at the bottom or top ("124", "191 → 100" in early footage) [S8][S27][S29].
- **HP bar** for the player's tank [S8][S29].
- **Lock-on reticle** around the targeted enemy [S8].
- **Player face/avatar icons** with health bars, inherited from the NamCam feature [S4][S6][S8]. A single-player web game does not need a camera, but a small tank emblem or callsign can fill the same readability role.
- **Boss health bar** across the top during boss fights [S27][S29].
- Bold **mission intro cards** ("MISSION II — Team up! Down the Red Dragon!") and a **results/score screen** after the run [S27][S29].

### Feel and presentation

- Arcade Heroes describes the arcade version as bright and colourful, running at 60 fps with plentiful particles, pieces of monsters and buildings thrown around, deep-looking craters, damaged tanks, and an excellent Colossal Missile effect [S4].
- The cabinet's vibration was a major part of the feel [S2][S4]. In a browser we cannot reproduce motion seats, but screen shake, hit flashes, hit-stop, recoil, controller rumble (where supported) and audio can carry a similar rhythm.
- The visual style is stylised, saturated arcade realism: bright blue skies, low-poly machinery, chunky silhouettes, grey-blue city blocks, green hero tank and red/purple/gold enemies. One Wii U reviewer compared its look to a Dreamcast game; the art is not trying to be photoreal [S12][S37].
- The tone is deliberately silly B-movie disaster: giant robot spiders, building-shaped robots, a golden griffin, a three-headed red dragon, a giant octopus, and joke weapons [S1][S4][S15][S17].

## 4. How the settings look

### City

Reference images: [city still](../reference-images/arcade-city-spiders-gamewatch-2009.jpg), [vertical capture](../reference-images/arcade-gameplay-city-spiders-arcadeheroes.jpg), [special mission sheet](../reference-images/arcade-city-special-mission-contact-sheet-ttt-channel.jpg), [versus sheet](../reference-images/arcade-versus-city-contact-sheet-rgm.jpg).

- A bright daytime grid of wide streets, crosswalks and pavements surrounded by mid-rise and high-rise blocks, shopfronts, signs and rooftop details [S8][S27][S29].
- Orange-and-black barricades and road markings frame the street [S8][S29].
- Destructible buildings break into large angular slabs; debris and dust fill the sky; the ground becomes cracked and cratered [S4][S29].
- After heavy destruction, parts of the arena read as a flat, open field of rubble with a few surviving towers on the skyline [S11][S27][S29].
- The signature bosses are "Building Robots" — skyscraper-like machines that punch towers and fire beams; the upgraded King can fire a rotating beam and is described as near one-hit lethal [S20][S35].
- In the special mission footage, the city is a modest intersection/plaza in front of a dense skyline; the boss fight takes place within that single block-sized space rather than across a whole city [S27].

### Ruins

Reference images: [Wii U griffin still, 4Gamer](../reference-images/wiiu-ruins-griffin-4gamer.jpg), [Nintendo Life still](../reference-images/wiiu-ruins-griffin-nintendolife.jpg), [arcade ruins contact sheet](../reference-images/arcade-ruins-contact-sheet-ttt-channel.jpg).

- A sandy or dusty open floor with patches of grass, low stone walls, rows of classical columns, broken masonry, scattered trees and rocky hills on the horizon [S35][S36].
- The arcade ruins video confirms much of the same broad look in the arcade version: a green/sandy arena, stone structures, trees and a golden winged boss, with later boss phases tinting the arena red [S28].
- The boss is the golden Griffon, which flies, hovers and dives toward the tank; the guide mentions wing projectiles that create damaging zones on the ground [S23].
- Small enemies are centipede robots; the mission 1 guide also mentions a flamethrower pickup appearing here [S21][S35].

### Other original settings

- **Industrial complex:** port/refinery backdrop, giant mechanical octopus with glowing teal suction rings, bee-robot swarms [S4][S5][S17][S24].
- **Wii U additions:** beach resort, wharf, mountain, canyon, volcano and moon-base stages, plus the mechanical T-Rex, kraken and others shown in reviews [S1][S14][S35][S20].

## 5. Lessons for our game

### What to keep

1. **Immediate readability.** One tank, one reticle, one obvious target. The player should understand the game in seconds.
2. **Escalation inside one place.** Swarm → mid-boss → final boss gives a compact level an arcade arc without needing a large map [S17][S20][S28].
3. **Over-the-top weapons as pickups.** Temporary power spikes create decisions about where to drive during a fight [S18].
4. **Destruction as a core reward, not decoration.** The city should visibly change as the fight goes on: chunks, dust, scars, collapsing set pieces [S4][S29].
5. **Strong silhouette and palette.** Bright player tank, grey city or warm ruins, high-contrast enemies and HUD.
6. **Short timed pressure with room for mastery.** A visible score/time result gives replay value without a long campaign.

### What to avoid

1. **Slow, frustrating tank handling**, especially turning that makes dodging impossible [S10].
2. **Opaque auto-aim that targets the wrong enemy** with no way to influence it [S10][S12].
3. **Tiny survival pressure disguised as fun.** In the original, fan guides describe late boss fights as requiring near-perfect pickup luck; on mobile that becomes frustrating [S20][S23].
4. **Grinding the same mission with different tanks to unlock the next one** [S11][S12].
5. **Spending our small scope on menus, upgrades, avatars or multiple modes before the core fight feels good.**

## 6. Proposals for our single PvE level (not yet decided)

These are starting points for discussion, not requirements.

- **Arena:** a compact walled district block or temple courtyard, roughly a few tank-lengths wide and deep, with a strong skyline/backdrop and 2–4 destructible landmarks. It is a "stage" in the arcade sense, not a roamable city.
- **Flow:** a short run of three beats — clear a small swarm under a timer → arm with a boss-killing pickup → defeat one large boss. This mirrors the arcade's three-mission structure in a single level, or the mid-boss/final-boss pattern in miniature.
- **Destruction:** make a few hero buildings and prop clusters break into cheap physics chunks; the rest is impact-reactive, with crater decals, dust, sparks and a progressively more ruined skyline. Full arena reshaping is expensive and should be a deliberate choice.
- **Controls:** left-side movement input, clear fire control, and either generous assisted aim or drag-to-aim; gamepad parity. Keep the tank's turn rate snappy on phone.
- **Weapons:** start with cannon; drop a rapid-fire weapon and one heavy boss-killer. Only two or three pickups are needed to capture the arcade's "grab the big gun" feeling.
- **Scope:** one tank, one arena theme, one swarm type, one boss, one weapon pickup loop, one win/lose/score loop. City and ruins are themes for the same arena framework, not separate engines.

## 7. Gaps and uncertainties

- We have not played the cabinet; findings come from footage, a player guide and secondary sources.
- Damage numbers, exact timers, mission counts and respawn rules are fan-observed or build-dependent. The operator's manual and the 2012 guide disagree on the number of co-op missions [S3][S17].
- Arcade ruins footage is low-resolution phone video filmed from a cabinet; the high-resolution ruins stills are from the Wii U version [S28][S35][S36].
- No CC0 asset audit, library licence audit or Three.js performance test has been done yet.
- The first setting (city vs. ruins), mission shape and control model remain open; see [decisions.md](../refinements/decisions.md).
