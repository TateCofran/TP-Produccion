---
tags: [shadow-realms, diseño, oleadas]
generado: 2026-12-25
fuente: Assets/Scriptable Object/Wave/WaveList.asset
---

# Oleadas

Detalle oleada por oleada de las 51 oleadas, generado desde `WaveList.asset`: las 30 primeras el 2026-11-16 (MD 15), con las 11 a 25 y las 31 a 51 rebalanceadas el 2026-12-29. Complementa [[GDD#2.6.5 Rounds System]]. La lista vieja de 45 oleadas quedó como `WaveList_45.asset`.

> [!info] Cómo leer la lista
> - **Esencias base**: suma de `essenceReward` de los enemigos de la oleada, sin modificadores, élites, bounty ni Collapse. Las de MiniBoss y Boss están incluidas.
> - **Duración de spawn**: tiempo aproximado desde que aparece el primer enemigo hasta el último (`count × interval + waitAfterStep` por paso). No incluye lo que tardan en recorrer el camino.
> - Los enemigos que el Boss invoca durante la pelea y el pack de una zona Cursed no están contados.
> - Cinco zonas de 10 oleadas y la batalla final en la 51: MiniBoss en la 5 y la 9 de cada zona (en la zona 4 también en la 38, en la 5 también en la 48), Boss en la 10 (`WaveManager.WavesPerZone`).

## Zona 1 — oleadas 1–10

- **Oleada 1**: 10× [[Goblin Minion]]. 10 enemigos, 10 esencias base, spawn de 20 s.
- **Oleada 2**: 1× [[Goblin Sprint]], 10× [[Goblin Minion]], 1× [[Big Goblin]]. 12 enemigos, 14 esencias base, spawn de 15 s.
- **Oleada 3**: 10× [[Goblin Sprint]]. 10 enemigos, 10 esencias base, spawn de 14 s.
- **Oleada 4**: 3× [[Goblin Sprint]], 10× [[Goblin Minion]]. 13 enemigos, 13 esencias base, spawn de 16 s.
- **Oleada 5**: 13× [[Goblin Minion]], 1× [[MiniBoss Goblin]]. 14 enemigos, 28 esencias base, spawn de 13 s. MiniBoss: [[MiniBoss Goblin]].
- **Oleada 6**: 6× [[Big Goblin]], 12× [[Goblin Minion]]. 18 enemigos, 30 esencias base, spawn de 31 s.
- **Oleada 7**: 4× [[Big Goblin]], 13× [[Goblin Minion]], 4× [[Goblin Sprint]]. 21 enemigos, 29 esencias base, spawn de 34 s.
- **Oleada 8**: 18× [[Goblin Sprint]], 2× [[Goblin Minion]]. 20 enemigos, 20 esencias base, spawn de 21 s.
- **Oleada 9**: 2× [[Big Goblin]], 1× [[MiniBoss Goblin]], 10× [[Goblin Minion]], 6× [[Goblin Sprint]]. 19 enemigos, 37 esencias base, spawn de 32 s. MiniBoss: [[MiniBoss Goblin]].
- **Oleada 10**: 7× [[Goblin Sprint]], 18× [[Goblin Minion]], 10× [[Big Goblin]], 1× [[Boss Goblin]]. 36 enemigos, 105 esencias base, spawn de 27 s. **Boss**: [[Boss Goblin]].

Total zona 1: **173 enemigos**, **296 esencias base**, unos **224 s** de spawn.

## Zona 2 — oleadas 11–20

- **Oleada 11**: 28× [[Skeleton]], 12× [[Skull]], 4× [[Skeleton Mage]]. 44 enemigos, 52 esencias base, spawn de 27 s.
- **Oleada 12**: 15× [[Skeleton Mage]], 8× [[Skull]], 7× [[Skeleton]]. 30 enemigos, 60 esencias base, spawn de 13 s.
- **Oleada 13**: 10× [[Skeleton Mage]], 25× [[Skeleton]], 15× [[Skull]]. 50 enemigos, 70 esencias base, spawn de 18 s.
- **Oleada 14**: 53× [[Skull]], 40× [[Skeleton]], 6× [[Skeleton Mage]]. 99 enemigos, 111 esencias base, spawn de 29 s.
- **Oleada 15**: 2× [[Black Knight]], 12× [[Skull]], 45× [[Skeleton]], 5× [[Skeleton Mage]]. 64 enemigos, 102 esencias base, spawn de 30 s. MiniBoss: [[Black Knight]].
- **Oleada 16**: 48× [[Skeleton]], 16× [[Skeleton Mage]]. 64 enemigos, 96 esencias base, spawn de 14 s.
- **Oleada 17**: 55× [[Skeleton]], 20× [[Skeleton Mage]]. 75 enemigos, 115 esencias base, spawn de 50 s.
- **Oleada 18**: 70× [[Skeleton]], 30× [[Skull]], 12× [[Skeleton Mage]]. 112 enemigos, 136 esencias base, spawn de 45 s.
- **Oleada 19**: 62× [[Skeleton]], 12× [[Skeleton Mage]], 4× [[Black Knight]]. 78 enemigos, 158 esencias base, spawn de 22 s. MiniBoss: [[Black Knight]].
- **Oleada 20**: 30× [[Skeleton Mage]], 52× [[Skeleton]], 4× [[Black Knight]], 1× [[Necromancer]]. 87 enemigos, 252 esencias base, spawn de 49 s. MiniBoss: [[Black Knight]], **Boss**: [[Necromancer]].

Total zona 2: **703 enemigos**, **1152 esencias base**, unos **299 s** de spawn.

## Zona 3 — oleadas 21–30

- **Oleada 21**: 10× [[Evil Eye]], 55× [[Vampire]], 35× [[Nightmare]]. 100 enemigos, 120 esencias base, spawn de 58 s.
- **Oleada 22**: 24× [[Evil Eye]], 98× [[Vampire]]. 122 enemigos, 170 esencias base, spawn de 20 s.
- **Oleada 23**: 125× [[Nightmare]], 30× [[Vampire]], 18× [[Evil Eye]]. 173 enemigos, 209 esencias base, spawn de 74 s.
- **Oleada 24**: 23× [[Evil Eye]], 65× [[Vampire]]. 88 enemigos, 134 esencias base, spawn de 21 s.
- **Oleada 25**: 10× [[Evil Eye]], 55× [[Vampire]], 30× [[Nightmare]], 5× [[Progenitor]]. 100 enemigos, 190 esencias base, spawn de 105 s. MiniBoss: [[Progenitor]].
- **Oleada 26**: 75× [[Vampire]], 40× [[Evil Eye]], 30× [[Nightmare]]. 145 enemigos, 225 esencias base, spawn de 58 s.
- **Oleada 27**: 85× [[Vampire]], 85× [[Nightmare]], 30× [[Evil Eye]]. 200 enemigos, 260 esencias base, spawn de 50 s.
- **Oleada 28**: 105× [[Vampire]], 30× [[Evil Eye]]. 135 enemigos, 195 esencias base, spawn de 88 s.
- **Oleada 29**: 45× [[Vampire]], 30× [[Evil Eye]], 4× [[Progenitor]]. 79 enemigos, 195 esencias base, spawn de 34 s. MiniBoss: [[Progenitor]].
- **Oleada 30**: 60× [[Vampire]], 30× [[Evil Eye]], 10× [[Progenitor]], 1× [[Fallen Angel]]. 101 enemigos, 350 esencias base, spawn de 66 s. MiniBoss: [[Progenitor]], **Boss**: [[Fallen Angel]].

Total zona 3: **1243 enemigos**, **2048 esencias base**, unos **574 s** de spawn.

## Zona 4 — oleadas 31–40 (The Cinder Forge)

- **Oleada 31**: 60× Ember Imp, 14× Magma Brute. 74 enemigos, 116 esencias base, spawn de 45 s.
- **Oleada 32**: 55× Ember Imp, 20× Ember Hound, 18× Magma Brute. 93 enemigos, 147 esencias base, spawn de 50 s.
- **Oleada 33**: 130× Ember Hound, 60× Ember Imp. 190 enemigos, 190 esencias base, spawn de 64 s.
- **Oleada 34**: 42× Magma Brute, 30× Ember Imp. 72 enemigos, 198 esencias base, spawn de 41 s.
- **Oleada 35**: 40× Ember Imp, 18× Magma Brute, 3× Iron Executioner, 35× Ember Hound. 96 enemigos, 207 esencias base, spawn de 51 s. MiniBoss: Iron Executioner.
- **Oleada 36**: 100× Ember Imp, 24× Magma Brute, 40× Ember Hound. 164 enemigos, 236 esencias base, spawn de 57 s.
- **Oleada 37**: 90× Ember Hound, 110× Ember Imp. 200 enemigos, 200 esencias base, spawn de 46 s.
- **Oleada 38**: 44× Magma Brute, 2× Iron Executioner, 35× Ember Imp. 81 enemigos, 251 esencias base, spawn de 43 s. MiniBoss: Iron Executioner.
- **Oleada 39**: 45× Ember Imp, 24× Magma Brute, 4× Iron Executioner, 45× Ember Hound. 118 enemigos, 266 esencias base, spawn de 51 s. MiniBoss: Iron Executioner.
- **Oleada 40**: 70× Ember Imp, 22× Magma Brute, 4× Iron Executioner, 30× Ember Hound, 1× Forge Tyrant. 127 enemigos, 318 esencias base, spawn de 59 s. MiniBoss: Iron Executioner, **Boss**: Forge Tyrant.

Total zona 4: **1215 enemigos**, **2129 esencias base**, unos **506 s** de spawn.

## Zona 5 — oleadas 41–50 (The Rift)

- **Oleada 41**: 70× Rift Stalker, 12× Crystal Sentinel. 82 enemigos, 142 esencias base, spawn de 48 s.
- **Oleada 42**: 24× Void Medusa, 60× Rift Stalker, 14× Crystal Sentinel. 98 enemigos, 168 esencias base, spawn de 53 s.
- **Oleada 43**: 36× Crystal Sentinel, 28× Void Medusa. 64 enemigos, 244 esencias base, spawn de 41 s.
- **Oleada 44**: 150× Rift Stalker. 150 enemigos, 150 esencias base, spawn de 40 s.
- **Oleada 45**: 4× Rift Herald, 40× Rift Stalker, 15× Void Medusa, 8× Crystal Sentinel. 67 enemigos, 183 esencias base, spawn de 50 s. MiniBoss: Rift Herald.
- **Oleada 46**: 100× Rift Stalker, 22× Crystal Sentinel, 20× Void Medusa. 142 enemigos, 252 esencias base, spawn de 50 s.
- **Oleada 47**: 60× Void Medusa, 95× Rift Stalker. 155 enemigos, 155 esencias base, spawn de 47 s.
- **Oleada 48**: 48× Crystal Sentinel, 2× Rift Herald, 16× Void Medusa. 66 enemigos, 344 esencias base, spawn de 44 s. MiniBoss: Rift Herald.
- **Oleada 49**: 5× Rift Herald, 45× Rift Stalker, 22× Crystal Sentinel, 24× Void Medusa. 96 enemigos, 301 esencias base, spawn de 53 s. MiniBoss: Rift Herald.
- **Oleada 50**: 70× Rift Stalker, 22× Crystal Sentinel, 3× Rift Herald, 16× Void Medusa, 1× The Devourer. 112 enemigos, 328 esencias base, spawn de 56 s. MiniBoss: Rift Herald, **Boss**: The Devourer.

Total zona 5: **1032 enemigos**, **2267 esencias base**, unos **484 s** de spawn.

## Batalla final — oleada 51

- **Oleada 51**: 12× Ember Imp, 12× Rift Stalker, 1× The Sundered King. 25 enemigos, 24 esencias base, spawn de 19 s. **Boss**: The Sundered King.

## Resumen

- **Zona 1** — Enemigos: 173; Esencias base: 296; Spawn: 224 s
- **Zona 2** — Enemigos: 703; Esencias base: 1152; Spawn: 299 s
- **Zona 3** — Enemigos: 1243; Esencias base: 2048; Spawn: 574 s
- **Zona 4** — Enemigos: 1215; Esencias base: 2129; Spawn: 506 s
- **Zona 5** — Enemigos: 1032; Esencias base: 2267; Spawn: 484 s
- **Batalla final** — Enemigos: 25; Esencias base: 24; Spawn: 19 s
- **Total** — Enemigos: **4391**; Esencias base: **7916**; Spawn: **2106 s**

Las esencias de una partida se reparten entre las dos barras de XP según el modo en que se mata a cada enemigo, y además cargan la barra de construcción del modo activo (0,4 por esencia, ver [[GDD#2.2.1 Essences]]).

Fichas de los enemigos: [[Contenido.base#Enemigos]].
