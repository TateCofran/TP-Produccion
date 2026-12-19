---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Sí"
commit: "f8bb878 + fix 0b922fa"
---

# MD06 Zonas de recompensa

Parte del [[Backlog]]. Especificación: [[06_zonas_de_recompensa]].

## Notas

Play Mode encontró que RewardTable no estaba asignada, así que salían 0 zonas. Se corrigió en 0b922fa: ahora salen 3 zonas al inicio y Grant da 10 azul y 10 rojo.

## Por qué no se hizo

—

## Falta implementar

Opcional en el Editor: prefab propio de zona (hoy se usa uno de reemplazo generado en runtime).
