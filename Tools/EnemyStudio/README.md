# Voxel Studio — Shadow Realms (Three.js → Unity)

Visor local sin dependencias (no requiere Node.js ni Python) con los **40 modelos Voxel** del proyecto (**15 enemigos** de Zonas 1–3, **13 torretas** y **12 tiles modulares 2m × 2m**), una **recreación interactiva de la UI del juego sobre tablero 3D en vivo**, y exportación directa a `.glb` para Unity URP.

## 1. Cómo abrirlo
Hacé doble clic en `Abrir_EnemyStudio.bat` (o ejecutá `.\start.ps1` desde PowerShell).
Se abre en `http://localhost:5173/` y recarga automáticamente al guardar cambios en `src/`.

> Si tenías `Abrir_EnemyStudio.bat` abierto desde antes de actualizar `start.ps1` (soporte de exportación para Tiles), cerralo una sola vez y volvelo a abrir.

## 2. Tres vistas incluidas
- **⊞ Grilla Completa (40):** muestra enemigos (Zona 1, Zona 2, Zona 3), torretas y los 12 tiles juntos, con filtros por grupo, animaciones en vivo, **clic sobre cualquier modelo** para inspeccionarlo en detalle y botón **Exportar visibles a Unity**.
- **◎ Vista Individual:** selector agrupado + flechas `←` / `→`, presets de cámara (*Vista Juego* 3/4, Frente, Perfil, Arriba), referencia humana de `1.8m`, Wireframe, Bounding Box, animaciones, sliders de pose manual, **Probar GLB** lado a lado y **Guardar en Unity**.
- **🎮 Simulación + UI:** recreación jugable de la UI de **Shadow Realms** sobre un tablero voxel 7×5 en vivo (tiles conectados, torretas disparando y enemigos marchando hacia el Núcleo). Incluye cambio entre **Mundo Normal (Azul)** y **Otro Mundo (Carmesí)** con `SHIFT`, HUD de oleadas/esencias/Core, Boss Health Bar, panel de torreta clicable en 3D y popups de 3 cartas (*Elegir Tile*, *Elegir Torreta* y *Modificador*).

## 3. Rutas de exportación en Unity
- Enemigos → `Assets/Models/Enemies/Zona 1/`, `Zona 2/` y `Zona 3/`.
- Torretas → `Assets/Models/Turrets/`.
- Tiles → `Assets/Models/Tiles/`.

## 4. Preparar Unity (una sola vez)
En Unity (*Window → Package Manager → `+` → Install package by name...*), instalá:
```
com.unity.cloud.gltfast
```
