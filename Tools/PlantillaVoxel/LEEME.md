# Plantilla del pipeline voxel

Lleva a otro proyecto de Unity la forma de trabajo de Shadow Realms: modelos voxel hechos por código, su instalación en Unity y la documentación en Obsidian. No trae nada del juego: ni enemigos, ni reglas, ni textos.

## Qué necesita el proyecto nuevo

- Unity 6 con URP. Está probada en 6000.3.12f1 con URP 17.3.
- Windows, porque el Studio se abre con PowerShell.
- Internet al abrir el Studio, que baja Three.js.

## Instalar

Para que Claude Code haga estos pasos con vos, usá [PROMPT_PROYECTO_NUEVO.md](PROMPT_PROYECTO_NUEVO.md). A mano son así:

1. Creá el proyecto en Unity Hub con la plantilla *Universal 3D* y cerralo.
2. Desde esta carpeta:

```powershell
powershell -ExecutionPolicy Bypass -File .\Instalar.ps1 -Proyecto "D:\Unity\MiJuego" -Nombre "Mi Juego"
```

3. En el proyecto nuevo, abrí `Tools\VoxelStudio\Abrir_VoxelStudio.bat` y tocá *Guardar todos*.
4. Abrí Unity y usá el menú `Voxel Pipeline > Instalar modelos`. Los prefabs quedan en `Assets/Prefabs/Voxel/`.
5. En una escena, `Voxel Pipeline > Agregar luz y color a la escena`. Apagá la luz direccional que ya tenía.
6. Abrí `Docs/<Nombre>` como vault en Obsidian y seguí la tarea *Instalar el pipeline voxel*.

El instalador no pisa nada: si alguna de las carpetas ya existe, avisa y no copia.

## Qué copia

- `Studio/` → `Tools/VoxelStudio/`: visor y exportador, con dos ejemplos.
- `Unity/` → `Assets/VoxelPipeline/`: instalador de modelos y efecto para deshacer un modelo voxel por voxel.
- `Vault/` → `Docs/<Nombre>/`: GDD, dirección de arte, reglas para Claude Code, backlog, decisiones y plantillas.
- Agrega al `manifest.json` lo que falte: glTFast 6.22.0 y los módulos de animación e imágenes.

## Hacer un modelo nuevo

1. Copiá `src/models/guardian.js` (personaje) o `src/models/lantern.js` (objeto).
2. Agregalo a la lista de `src/models/index.js`, con su `id` y su `category`.
3. Guardá: el Studio se recarga solo.
4. *Guardar en Unity* y después `Voxel Pipeline > Instalar modelos`.

Las formas básicas (`fillBox`, `fillSphere`, `fillCylinderY`, `mir`, `tube`) están en `src/core/voxelBuilder.js`. El armado y las animaciones (`node`, `mesh`, `lit`, `gait`, `act`, `clip`) están en `src/core/enemyKit.js`.

## Cómo quedan las animaciones en Unity

- `MoveSpeed` (float): pasa de *Idle* a *Walk* o *Run* cuando supera 0.1.
- `Dead` (bool): muestra *Death*. Al apagarlo vuelve a *Idle*, por si el objeto se reutiliza.
- Cualquier otro clip tiene un trigger con su nombre, por ejemplo `Attack`.
- Se repiten *Idle*, *Walk*, *Run*, *Loop* y *Active*. La lista está en `LoopingClips`, en `VoxelInstaller.cs`.

Para que un modelo se deshaga, llamá a `GetComponent<VoxelDissolve>().Play()`, y a `Restore()` antes de reutilizarlo. Lo traen los modelos que tienen *Death*.

## Para tener en cuenta

- Si los modelos se ven rosas, se importaron sin URP activo: asignalo en *Project Settings > Graphics* y hacé *Reimport* en `Assets/Models`.
- *Instalar modelos* toma todos los `.glb` de `Assets/Models/`, también los que no salieron del Studio.
- Volver a instalar conserva lo que agregaste a los prefabs, pero genera de nuevo los `.anim` y `.controller`.
- `kit.dim` (luces que se encienden y apagan) solo se ve en el Studio. En Unity hace falta un script que lea la posición X de los nodos `Light_*`.
- La plantilla es una copia. Lo que cambie en `Tools/EnemyStudio` no llega solo.
- La niebla, el terreno, las sinergias y la UI de Shadow Realms no están: dependen de las reglas del juego.
