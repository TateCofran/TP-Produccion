---
tags: [shadow-realms, diseño, oleadas]
generado: 2026-12-25
fuente: Assets/Scriptable Object/Wave/WaveList.asset
---

# Oleadas

Detalle oleada por oleada de las 51 oleadas, generado desde `WaveList.asset`: las 30 primeras el 2026-11-16 (MD 15) y las 31 a 51 el 2026-12-25 (primera propuesta, falta balance). Complementa [[GDD#2.6.5 Rounds System]]. La lista vieja de 45 oleadas quedó como `WaveList_45.asset`.

> [!info] Cómo leer la lista
> - **Esencias base**: suma de `essenceReward` de los enemigos de la oleada, sin modificadores, élites, bounty ni Collapse. Las de MiniBoss y Boss están incluidas.
> - **Duración de spawn**: tiempo aproximado desde que aparece el primer enemigo hasta el último (`count × interval + waitAfterStep` por paso). No incluye lo que tardan en recorrer el camino.
> - Los enemigos que el Boss invoca durante la pelea y el pack de una zona Cursed no están contados.
> - Cinco zonas de 10 oleadas y la batalla final en la 51: MiniBoss en la 5 y la 9 de cada zona (también en la 7 en las zonas 4 y 5), Boss en la 10 (`WaveManager.WavesPerZone`).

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

- **Oleada 11**: 28× [[Skeleton]], 12× [[Skull]]. 40 enemigos, 40 esencias base, spawn de 24 s.
- **Oleada 12**: 21× [[Skeleton Mage]], 8× [[Skull]], 7× [[Skeleton]]. 36 enemigos, 78 esencias base, spawn de 15 s.
- **Oleada 13**: 10× [[Skeleton Mage]], 25× [[Skeleton]], 15× [[Skull]]. 50 enemigos, 70 esencias base, spawn de 18 s.
- **Oleada 14**: 53× [[Skull]]. 53 enemigos, 53 esencias base, spawn de 16 s.
- **Oleada 15**: 2× [[Black Knight]], 12× [[Skull]], 45× [[Skeleton]]. 59 enemigos, 87 esencias base, spawn de 27 s. MiniBoss: [[Black Knight]].
- **Oleada 16**: 48× [[Skeleton]], 8× [[Skeleton Mage]]. 56 enemigos, 72 esencias base, spawn de 13 s.
- **Oleada 17**: 55× [[Skeleton]], 20× [[Skeleton Mage]]. 75 enemigos, 115 esencias base, spawn de 50 s.
- **Oleada 18**: 70× [[Skeleton]], 30× [[Skull]]. 100 enemigos, 100 esencias base, spawn de 39 s.
- **Oleada 19**: 62× [[Skeleton]], 7× [[Skeleton Mage]], 2× [[Black Knight]]. 71 enemigos, 113 esencias base, spawn de 19 s. MiniBoss: [[Black Knight]].
- **Oleada 20**: 30× [[Skeleton Mage]], 52× [[Skeleton]], 4× [[Black Knight]], 1× [[Necromancer]]. 87 enemigos, 252 esencias base, spawn de 49 s. MiniBoss: [[Black Knight]], **Boss**: [[Necromancer]].

Total zona 2: **627 enemigos**, **980 esencias base**, unos **272 s** de spawn.

## Zona 3 — oleadas 21–30

- **Oleada 21**: 35× [[Evil Eye]], 15× [[Vampire]], 35× [[Nightmare]]. 85 enemigos, 155 esencias base, spawn de 50 s.
- **Oleada 22**: 24× [[Evil Eye]], 98× [[Vampire]]. 122 enemigos, 170 esencias base, spawn de 20 s.
- **Oleada 23**: 125× [[Nightmare]]. 125 enemigos, 125 esencias base, spawn de 58 s.
- **Oleada 24**: 35× [[Evil Eye]], 45× [[Vampire]]. 80 enemigos, 150 esencias base, spawn de 20 s.
- **Oleada 25**: 10× [[Evil Eye]], 55× [[Vampire]], 30× [[Nightmare]], 3× [[Progenitor]]. 98 enemigos, 160 esencias base, spawn de 103 s. MiniBoss: [[Progenitor]].
- **Oleada 26**: 75× [[Vampire]], 40× [[Evil Eye]], 30× [[Nightmare]]. 145 enemigos, 225 esencias base, spawn de 58 s.
- **Oleada 27**: 85× [[Vampire]], 85× [[Nightmare]], 30× [[Evil Eye]]. 200 enemigos, 260 esencias base, spawn de 50 s.
- **Oleada 28**: 105× [[Vampire]], 30× [[Evil Eye]]. 135 enemigos, 195 esencias base, spawn de 88 s.
- **Oleada 29**: 45× [[Vampire]], 30× [[Evil Eye]], 4× [[Progenitor]]. 79 enemigos, 195 esencias base, spawn de 34 s. MiniBoss: [[Progenitor]].
- **Oleada 30**: 60× [[Vampire]], 30× [[Evil Eye]], 10× [[Progenitor]], 1× [[Fallen Angel]]. 101 enemigos, 350 esencias base, spawn de 66 s. MiniBoss: [[Progenitor]], **Boss**: [[Fallen Angel]].

Total zona 3: **1170 enemigos**, **1985 esencias base**, unos **548 s** de spawn.

## Zona 4 — oleadas 31–40 (The Cinder Forge)

- **Oleada 31**: 40× Ember Imp, 6× Magma Brute. 46 enemigos, 58 esencias base, spawn de 33 s.
- **Oleada 32**: 33× Ember Imp, 14× Ember Hound, 8× Magma Brute. 55 enemigos, 71 esencias base, spawn de 33 s.
- **Oleada 33**: 54× Ember Hound, 20× Ember Imp. 74 enemigos, 74 esencias base, spawn de 35 s.
- **Oleada 34**: 22× Magma Brute, 48× Ember Imp. 70 enemigos, 114 esencias base, spawn de 35 s.
- **Oleada 35**: 25× Ember Imp, 10× Magma Brute, 2× Iron Executioner, 24× Ember Hound. 61 enemigos, 109 esencias base, spawn de 39 s. MiniBoss: Iron Executioner.
- **Oleada 36**: 60× Ember Imp, 16× Magma Brute, 24× Ember Hound. 100 enemigos, 132 esencias base, spawn de 44 s.
- **Oleada 37**: 16× Magma Brute, 34× Ember Imp, 2× Iron Executioner, 30× Ember Hound. 82 enemigos, 142 esencias base, spawn de 38 s. MiniBoss: Iron Executioner.
- **Oleada 38**: 85× Ember Imp, 22× Magma Brute. 107 enemigos, 151 esencias base, spawn de 44 s.
- **Oleada 39**: 36× Ember Imp, 22× Magma Brute, 3× Iron Executioner, 34× Ember Hound. 95 enemigos, 181 esencias base, spawn de 45 s. MiniBoss: Iron Executioner.
- **Oleada 40**: 52× Ember Imp, 18× Magma Brute, 2× Iron Executioner, 1× Forge Tyrant. 73 enemigos, 186 esencias base, spawn de 45 s. MiniBoss: Iron Executioner, **Boss**: Forge Tyrant.

Total zona 4: **763 enemigos**, **1218 esencias base**, unos **391 s** de spawn.

## Zona 5 — oleadas 41–50 (The Rift)

- **Oleada 41**: 40× Rift Stalker, 6× Crystal Sentinel. 46 enemigos, 58 esencias base, spawn de 33 s.
- **Oleada 42**: 33× Rift Stalker, 14× Void Medusa, 8× Crystal Sentinel. 55 enemigos, 71 esencias base, spawn de 33 s.
- **Oleada 43**: 54× Void Medusa, 20× Rift Stalker. 74 enemigos, 74 esencias base, spawn de 35 s.
- **Oleada 44**: 22× Crystal Sentinel, 48× Rift Stalker. 70 enemigos, 114 esencias base, spawn de 35 s.
- **Oleada 45**: 25× Rift Stalker, 10× Crystal Sentinel, 2× Rift Herald, 24× Void Medusa. 61 enemigos, 109 esencias base, spawn de 39 s. MiniBoss: Rift Herald.
- **Oleada 46**: 60× Rift Stalker, 16× Crystal Sentinel, 24× Void Medusa. 100 enemigos, 132 esencias base, spawn de 44 s.
- **Oleada 47**: 16× Crystal Sentinel, 34× Rift Stalker, 2× Rift Herald, 30× Void Medusa. 82 enemigos, 142 esencias base, spawn de 38 s. MiniBoss: Rift Herald.
- **Oleada 48**: 85× Rift Stalker, 22× Crystal Sentinel. 107 enemigos, 151 esencias base, spawn de 44 s.
- **Oleada 49**: 36× Rift Stalker, 22× Crystal Sentinel, 3× Rift Herald, 34× Void Medusa. 95 enemigos, 181 esencias base, spawn de 45 s. MiniBoss: Rift Herald.
- **Oleada 50**: 52× Rift Stalker, 18× Crystal Sentinel, 2× Rift Herald, 1× The Devourer. 73 enemigos, 186 esencias base, spawn de 45 s. MiniBoss: Rift Herald, **Boss**: The Devourer.

Total zona 5: **763 enemigos**, **1218 esencias base**, unos **391 s** de spawn.

## Batalla final — oleada 51

- **Oleada 51**: 12× Ember Imp, 12× Rift Stalker, 1× The Sundered King. 25 enemigos, 24 esencias base, spawn de 19 s. **Boss**: The Sundered King.

## Resumen

- **Zona 1** — Enemigos: 173; Esencias base: 296; Spawn: 224 s
- **Zona 2** — Enemigos: 627; Esencias base: 980; Spawn: 272 s
- **Zona 3** — Enemigos: 1170; Esencias base: 1985; Spawn: 548 s
- **Zona 4** — Enemigos: 763; Esencias base: 1218; Spawn: 391 s
- **Zona 5** — Enemigos: 763; Esencias base: 1218; Spawn: 391 s
- **Batalla final** — Enemigos: 25; Esencias base: 24; Spawn: 19 s
- **Total** — Enemigos: **3521**; Esencias base: **5721**; Spawn: **1845 s**

Las esencias de una partida se reparten entre las dos barras de XP según el modo en que se mata a cada enemigo, y además cargan la barra de construcción del modo activo (0,4 por esencia, ver [[GDD#2.2.1 Essences]]).

Fichas de los enemigos: [[Contenido.base#Enemigos]].
