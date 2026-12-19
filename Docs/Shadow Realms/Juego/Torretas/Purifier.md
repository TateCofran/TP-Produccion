---
tags: ["shadow-realms", "torreta"]
tipo: "Torreta"
asset: "PurifierTurret.asset"
id: "turret_purifier"
turret_type: "Purifier"
rol: "attack"
afinidad: "Normal"
daño: 8
rango: 7
cadencia: 5
dps_nivel_1: 8
bonus_afinidad: 0.3
penalidad_fuera: 0.2
sinergia_efecto: "Anti-heal"
sinergia_bonus: "+50% daño"
desbloqueo_modo: "Other"
desbloqueo_nivel: 8
inicial: false
aliases: ["Purifier", "T5"]
---

# Purifier

Torreta del modo Other World. Ficha generada desde `Assets/Scriptable Object/Turrets/Turrets/PurifierTurret.asset` el 2026-11-16.

**Propiedad única:** Continuous beam, x3 damage against shields; the only source that can damage invulnerable shields.

**Daño por segundo (nivel 1):** 8. El haz hace `damage × (1 / fireRate)` por tick, así que el daño por segundo es `damage`, no `damage × fireRate` (x3 contra escudos). El MD 15 pedía bajar `damage` a 2 asumiendo 40 de daño por segundo; se decidió dejarlo en 8.

**Sinergia:** al lado de un tile con Anti-heal → +50% daño (antes Exposure, que salió del release).

**Desbloqueo:** nivel 8 de la barra Shadow Realm (Other World).

Ver [[GDD#2.4 Turrets]], [[GDD#2.4.2 Turret–tile synergies]] y [[Contenido.base#Torretas]].

> [!note] Modelo provisorio
> Usa uno de los 5 modelos existentes tintado. Ver [[Modelos de las torretas T1–T8]].
