---
tags: ["shadow-realms", "tile"]
tipo: "Tile"
asset: "Tile-Left.asset"
forma: "Curve"
efecto: "Basic"
efecto_hibrido: ""
celdas_camino: 5
salidas: 1
mundo: "Neutral"
dps: 0
slow: 0
stun: 0
esencias_al_colocar: 0
espejos: ["Tile-Right.asset"]
desbloqueo_modo: "Normal"
desbloqueo_nivel: 1
inicial: true
aliases: ["Tile-Left", "Tile-Right"]
---

# Tile Curve Basic

Tile del modo Normal. Ficha generada desde `Assets/Scriptable Object/Tiles/Basic/Tile-Left.asset` el 2026-11-16.

- Grilla 5×5, 5 celdas de camino, 1 salida(s).
- Espejo: `Tile-Right` (`mirrorOf`). Cuenta como duplicado de este tile.

> [!question] Tile Basic al subir de nivel
> Subir de nivel aumenta la fuerza del efecto, pero este tile no tiene efecto. Ver [[Tiles Basic al subir de nivel]].

**Desbloqueo:** contenido inicial.

Ver [[GDD#2.5 Path Building]] y [[Contenido.base#Tiles]].
