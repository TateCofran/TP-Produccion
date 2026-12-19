---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-16
probado_en_play_mode: "No"
commit: "A 3e054db + eb249e9 · B 962662e · C 1fa6c22 · D+E 96f7792 · F b017f6f"
---

# MD15 Balance, ritmo y recorte

Parte del [[Backlog]]. Especificación: [[15_balance_ritmo_y_recorte]]. Detalle y mediciones en [[REPORTE_IMPLEMENTACION#MD 15 — Balance, ritmo y recorte]].

## Notas

Implementado el 2026-11-16, los seis bloques de corrido a pedido. Compila sin errores en cada bloque (`dotnet build`); los únicos warnings son los 9 `CS0414` de antes.

- A (`3e054db`): Sniper 0,4 de cadencia; velocidades y vidas de enemigos y jefes; `Ability_HealOnAllyDeath` en el Vampire; Guillotine al 25% contra Boss; curva `1 + 0,35 × log2(nivel)` para torretas y tiles; tiles Basic sin nivel; Armored con 30% menos daño; zoom por altura y niebla de radio 6.
- B (`962662e`): 30 oleadas (copia en `WaveList_45`), `WaveManager.WavesPerZone` como fuente única, modificadores cada 5, legendario después de 10 y 20, pool completado con el otro modo y filtro por mazo.
- C (`1fa6c22`): `EssenceBarCharger` (0,4 por esencia, con banco de hasta una barra), bonus de carriles abiertos, tabla de recompensas Free copy / Bar surge / Extra pick y zonas Cursed con pack de élites.
- D+E (`96f7792`): recorte de Warden, Reaper y 3 tiles; tabla de 10 niveles por barra; hitos de +300 XP; niveles Collapse 0 a 10 con selector en el Loadout.
- F (`b017f6f`): Mortal Realm / Shadow Realm, paleta fija de efectos, vulnerabilidad en el preview y onda al cambiar de mundo.
- Documentación: GDD (secciones y Changelog), [[Oleadas]] regenerado, fichas de `Juego/` actualizadas (contenido recortado con `estado: "Fuera del release"`) y decisiones resueltas.

## Por qué no se hizo

- Purifier: no se bajó el daño. Decidido dejarlo en 8. Ver [[MD15 A - Daño por segundo del Purifier]].
- No se probó en Play Mode: el servidor UnityMCP no conectó en esta sesión.

## Falta implementar

- Probar todos los bloques en Play Mode. B y C necesitan el panel de modificadores del [[MD04 Modificadores]].
- [[MD15 A - Altura máxima de la cámara]]: confirmar el valor (32 no alcanza para ver toda la niebla).
- [[MD15 C - Íconos de Free copy y Bar surge]]: tarea del Editor.
- Medir los FPS de la onda en el benchmark (ahora oleada 27).
- Aprobar o ajustar `chargePerEssence` 0,4 con las mediciones del reporte.
