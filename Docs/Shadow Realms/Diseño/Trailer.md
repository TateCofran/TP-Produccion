---
title: Gameplay trailer
tags: [shadow-realms, steam, marketing, trailer]
estado: "First cut done"
actualizado: 2026-12-25
---

# Gameplay trailer

60 seconds, 1920x1080, 60 fps, H.264 at 20 Mbps and AAC at 48 kHz. Real gameplay with the HUD visible. It has to be understood without sound, and the first 10 seconds have to explain the hook. See [[Store texts]] and [[Roadmap]].

The first cut is `Docs/Steam/shadow_realms_gameplay_trailer.mp4` (58 s). Raw clips are in `Captures/trailer`, out of git.

## Shots (original plan)

1. **0 to 4 s.** Mortal Realm. Three tiles fall and extend the road through the fog. Text: BUILD THE ROAD.
2. **4 to 6 s.** Realm switch: the ripple leaves the core and the board turns crimson.
3. **6 to 10 s.** Shadow Realm. Three turrets are placed next to that road and fire at the first goblins. Text: RAISE THE TURRETS.
4. **10 to 13 s.** Two quick switches with enemies on the road. Text: NEVER BOTH AT ONCE.
5. **13 to 21 s.** Zone 1 at x2. Road with fire and ice, a border that makes steam, a level up. Text: MAKE THE ROAD A WEAPON.
6. **21 to 28 s.** Zoom out, a golden border in the fog, the road reaches it and the reward opens. Then a red one, and its elite pack.
7. **28 to 34 s.** Modifier panel, a legendary card, and its effect on the board. Text: BREAK THE RULES.
8. **34 to 46 s.** Zones 2 and 3: skeletons, vampires, the Necromancer and his shield, many turrets firing.
9. **46 to 54 s.** Fallen Angel. It disables turrets, the core loses shards. Cut on the last hit.
10. **54 to 60 s.** Logo, Between 2 Worlds and WISHLIST ON STEAM.

## Rules

- Only release content: no Reaper or Warden. Zones 4 and 5, the final battle and the shrines are in the release since 2026-12-25; the first cut does not show them.
- No debug panels, cursor jumps or Editor windows.
- Music: Horns of Valor, already in the project. Confirm its license before publishing.

## Capture setup

- Everything unlocked in a test save. Back up the current progress first.
- Waves 1, 8, 18, 20, 27 and 30, reached with `WaveManager.JumpToWave`.
- Fixed step capture with `Time.captureFramerate` at 60, so no frame is lost.
