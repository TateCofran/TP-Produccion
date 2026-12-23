---
tags: [shadow-realms, backlog]
estado: "Falta en el Editor"
fecha: 2026-12-22
probado_en_play_mode: "No"
commit: ""
---

# Colores de tiles stun y anti-heal

Parte del [[Backlog]].

## Notas

Los tiles de stun pasaron a blanco eléctrico y los de anti-heal a verde, como en `EffectPalette`. Se reexportaron desde Enemy Studio `TilePath_Stun`, `TilePath_AntiHeal`, `CellPathStun_Full` y `CellPathAntiHeal_Full` (`Assets/Models/Tiles`), con los mismos nombres internos.

Los íconos de los tiles no necesitan cambios: `TileIconPalette.GetPathColor` ya toma los colores de `EffectPaletteSO`. Los campos `pathDamage`, `pathSlow`, `pathStun`, `pathExposure` y `pathAntiHeal` de `TileIconPalette` quedaron sin uso.

## Falta implementar

- Abrir Unity y revisar los prefabs `PathStun` y `PathAntiHeal` en los dos mundos.
- Opcional: borrar de `TileIconPalette` los cinco campos sin uso, que muestran colores viejos en el Inspector.
