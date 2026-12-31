---
tags: [shadow-realms, backlog]
estado: En curso
fecha: 2026-12-30
probado_en_play_mode: "No"
commit: b7f4b31
---

# Tráiler y capturas dicen 30 oleadas

Sale de los checks 009 y 011 de [[50 checks de desarrollo]].

## Notas

- **Capturas:** las 10 de `Docs/Steam` mostraban "of 30" en el panel de oleada. [[Store texts]] promete 51.
- **Tráiler:** dice "30 WAVES" y "3 ZONES 3 BOSSES". Hoy son 51 oleadas, 5 zonas y 6 jefes contando al Rey. El Necromancer aparece con 6.000 de vida; ahora tiene 9.000.
- **Todo se grabó** antes de las zonas 4 y 5, los santuarios y el jefe final: no aparecían en ninguna parte. En el tráiler siguen faltando.
- `Managers.prefab` también dice 30, pero `GameScene` lo pisa con 51. Conviene igualarlo.

## Qué cambió

- Las 10 capturas de `Docs/Steam` se rehicieron con las mismas escenas y dicen "of 51".
- Se sumaron cuatro: 11 zona 4, 12 zona 5, 13 el Rey y 14 un santuario. Sin Reaper ni Warden.

## Falta implementar

- Cambiar los dos carteles del tráiler y regrabar los clips con el panel de oleada.
