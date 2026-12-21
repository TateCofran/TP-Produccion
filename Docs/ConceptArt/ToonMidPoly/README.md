# Biblia de Arte Conceptual (Toon Mid-Poly) — *Shadow Realms*

**Dirección de Arte Toon Mid-Poly:** Inspirada en *Clash Royale*, *Kingdom Rush 3D*, *Brawl Stars* y *The Legend of Zelda: Wind Waker*.
- **Geometría Mid-Poly:** Bordes biselados suaves (*bevel* de 1–2 segmentos, sin triángulos planos agresivos de low-poly), cilindros limpios (12–16 lados), siluetas robustas y proporciones caricaturescas exageradas para lectura inmediata en cámara isométrica.
- **Shading Toon (Unity URP):** Iluminación *cel-shaded* de 2–3 bandas limpias, *rim light* brillante y *outline* oscuro consistente (*inverted-hull* o post-proceso de bordes).
- **Contraste Dual-World vibrante:**
  - **Normal World:** Verde esmeralda luminoso, piedra cálida y cian brillante (`#2CE5FF`).
  - **Other World:** Obsidiana púrpura redondeada, magma naranja vivo y carmesí/magenta (`#FF3366`).

## Guía de Presupuesto Mid-Poly

| Categoría | Triángulos orientativos | Textura / Material URP |
|---|---:|---|
| Tiles de tablero y caminos | 400 – 1,200 tris | Atlas *hand-painted* estilizado + rampa Toon + mapa emisivo |
| Torretas (base + arma + operador) | 2,500 – 5,000 tris | 1 material Toon compartido + acento emisivo por afinidad |
| Enemigos Minion / Fast | 1,800 – 3,000 tris | Albedo limpio con gradientes pintados + *rim light* de zona |
| Enemigos Big / Mini-Boss / Boss | 3,500 – 7,500 tris | Detalles de armadura/capa modelados en volumen + *outline* |
| Core y Portal | 4,000 – 6,500 tris | Shader Toon + cristal/vórtice aditivo y burbujas en tubos |

---

## 1. Core, Tablero y Portal de Enemigos

![Core, Tablero y Portal](./01_core_tablero_portal.jpg)

- **El Core:** `core_01.fbx`, `coreTubeBlue.fbx`, `coreTubeRed.fbx`, `M_Core.mat`, `CorePrefab.prefab`
- **Tablero y Celdas:** `CellPrefab.prefab`, `grass_tile_01.fbx`, `M_Ghost.mat`
- **Portal de Enemigos:** `PortalMonstruos.fbx`, `PortalEnemigos.prefab`

---

## 2. Caminos y Bloques Especiales (Paths)

![Caminos Modulares](./02_caminos_paths.jpg)

- **Path Básico:** `path_tile_01.fbx`, `PathPrefab.prefab`
- **Path DPS / Daño:** `BloqueDaño.fbx`, `PathDps.prefab`, `M_DPS/*`
- **Path Slow / Hielo:** `BloqueHielo.fbx`, `PathSlow.prefab`, `M_Slow/*`
- **Path Stun / Parálisis:** `BloqueParalisis.fbx`, `PathStun.prefab`, `M_Stun/*`
- **Path Anti-Heal:** `PathAntiHeal.prefab`, `PathAntiHeal_*.mat`
- **Path Exposure:** `PathExposure.prefab`, `PathExposure_*.mat`

---

## 3. Torretas (13 Modelos)

### 3.1 Torretas Clásicas, Físicas y Elementales (7)

![Torretas Parte 1](./03_torretas_parte1.jpg)

`TurretBasicPrefab`, `TurretBallistaPrefab`, `TurretSniper`, `TurretMortarPrefab`, `TurretFirePrefab`, `TurretTeslaPrefab`, `TurretEnergyPrefab`.

### 3.2 Torretas Especiales, de Soporte y del Otro Mundo (6)

![Torretas Parte 2](./04_torretas_parte2.jpg)

`TurretGuillotinePrefab`, `TurretPurifierPrefab`, `TurretReaperPrefab`, `TurretRiftCannonPrefab`, `TurretWarBannerPrefab`, `TurretWardenPrefab`.

---

## 4. Enemigos por Zona (15 Modelos)

### 4.1 Zona 1 — Horda Goblin y Orco (Oleadas 1–15)

![Enemigos Zona 1](./05_enemigos_zona1.jpg)

`goblin.fbx`, `goblinSprint.fbx`, `ogre.fbx`, `MiniBossOgre.fbx`, `ReyOrco.fbx`.

### 4.2 Zona 2 — Legión No-Muerta y Nigromante (Oleadas 16–30)

![Enemigos Zona 2](./06_enemigos_zona2.jpg)

`1.Esqueleto.fbx`, `2.Calavera.fbx`, `3.MagoEsqueleto.fbx`, `4.CaballeroNegro.fbx`, `5.Nigromante.fbx`.

### 4.3 Zona 3 — Corte Vampírica y Abisal (Oleadas 31–45)

![Enemigos Zona 3](./07_enemigos_zona3.jpg)

`1.Vampiro.fbx`, `2.Pesadilla.fbx`, `3.OjoMaligno.fbx`, `4.Progenitor.fbx`, `5.AngelCaido.fbx`.

---

## 5. Efectos y VFX (Toon URP / Shader Graph)

![Efectos y VFX](./08_efectos_y_vfx.jpg)

- **Fireball & Burn:** `Fireball.prefab`, `BurnEffect.prefab`, `FireballShader.shadergraph`, `ShaderBurnEffect.shadergraph`
- **Lightning & Burst:** `Lightningball.prefab`, `LightningEffect.prefab`, `LightningEffect.shadergraph`, `VFX_Burst.vfx`
- **Shield & Speed Aura:** `Shield.fbx`, `Shield.prefab`, `ShieldShader.shadergraph`, `Speed Aura.prefab`
- **Impact & Tile Dust:** `VFX_Impact.prefab`, `VFX_TileDust.prefab`
- **Healing:** `VFX_HealingEffect.prefab`, `VFX_HealingEffect.vfx`
- **Death VFX por Zona:** `VFX_Death_Goblin.prefab`, `VFX_Death_Skeleton.prefab`, `VFX_Death_Vampire.prefab`
- **Reward Burst & Esencias:** `VFX_RewardBurst.prefab`
- **Ghost Fresnel & World Shift:** `GhostFresnel.shader`, `M_Ghost.mat`, `M_LitEmissionVariant.mat`
