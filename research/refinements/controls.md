# Controls and auto-aim

Status: locked by user on 2026-12-28.

## Required behaviour

Player inputs are only:

1. Forward
2. Reverse
3. Left
4. Right
5. Fire

There is **no manual aiming and no target-switch button**. The cannon automatically pitches up and down, and locks onto enemies that fall inside a **narrow field in the centre of the view**. The player selects targets by driving/turning the tank to place them inside that central field, as in the arcade cabinet.

## Proposed mapping of the five actions

| Action | Keyboard | Gamepad | Touch |
|--------|----------|---------|-------|
| Forward | `W` / `↑` | Left stick up or D-pad up | Up segment of left D-pad |
| Reverse | `S` / `↓` | Left stick down or D-pad down | Down segment |
| Left (steer) | `A` / `←` | Left stick left or D-pad left | Left segment |
| Right (steer) | `D` / `→` | Left stick right or D-pad right | Right segment |
| Fire | `Space` / `J` / left-click | `A` or right trigger | Large button on the right |

- Pause: `Esc` / `P`; Start/Menu on a gamepad; small pause button on screen.
- Up/down drive the tank along its heading. Left/right steer the hull; the camera follows behind the tank, so steering sweeps the central lock field across the arena. This mirrors the original wheel + pedals arcade control better than strafing.
- Touch controls should therefore be a **four-way pad on the lower left and one large Fire button on the lower right**, not a twin-stick layout.
- On-screen controls are shown for touch devices; keyboard/gamepad prompts swap according to the last input method.

## Auto-aim and lock-on rules (proposed)

- Define the lock field as a narrow vertical strip in the middle of the screen (the "lock corridor"), projected into the 3D world, with a maximum range. A small bracket/reticle marks it.
- A target is eligible only if its aim point is inside the lock corridor and in range. Enemies outside it are ignored even if they are closer to the tank.
- When several enemies are eligible, prefer the one closest to the corridor's centre line; keep the current lock while it remains eligible (sticky) to avoid flicker. Bosses/mini-bosses use large aim spheres so they can still be locked near the edge of the corridor.
- The cannon turret traverses/pitches toward the locked aim point automatically, including up to enemies on rooftops, drones in the air and tall bosses. With no lock, the cannon returns to a neutral forward aim and shots travel straight ahead.
- Shots are fired only by the player's Fire input (no auto-fire). The reticle changes when a target is locked so the player can read whether a shot will home in on that target.
- No target cycling. No right-stick, mouse-aim or touch-drag aiming in the first version.

## Why this model

It is the closest match to the arcade original and removes the need for a second aiming input on mobile. It also keeps the original's positioning challenge: the narrow corridor and separate vertical tracking are what make moving the tank matter. The known risk is the original's occasional "wrong target locked" frustration; the sticky lock and narrow-but-readable corridor aim to reduce that without adding manual aiming.

## Open detail for tuning

- Exact corridor width, length, lock time and stickiness are tuning values set during playtesting, not fixed in the spec.
- Whether enemy projectiles can be shot or blocked is out of scope.
- Steering rate, tank speed and reverse speed are tuning values; turning must feel quicker and more responsive than the Wii U version criticised in research.
