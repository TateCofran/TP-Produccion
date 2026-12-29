# Prompt para empezar un proyecto nuevo

1. Creá el proyecto en Unity Hub con *Universal 3D*, en Unity 6000.3.12f1, y cerralo.
2. Abrí Claude Code en la carpeta de ese proyecto.
3. Completá los corchetes y pegá el prompt. Si algo no lo sabés, borrá la línea: Claude te lo va a preguntar.

```text
Quiero empezar un juego nuevo en Unity con el pipeline y la estética voxel de mi proyecto anterior, Shadow Realms. Respondeme en español.

DATOS
- Nombre: [Mi Juego]
- Carpeta del proyecto: [D:\Unity\MiJuego] (creado con Universal 3D, Unity cerrado)
- Carpeta de la plantilla: [D:\Unity\TP-Produccion\Tools\PlantillaVoxel]
- Género: [ej. roguelike de acción]
- Idea en dos o tres frases: [qué hace el jugador, cómo gana y cómo pierde]
- Cámara: [ej. isométrica]
- Ambiente y paleta: [ej. bosque de noche, azules fríos con luces cálidas]
- Colores con significado: recompensas [..], amenazas [..], jugador o aliados [..], escenario [..]
- Primeros modelos: [ej. protagonista, un enemigo, un árbol, un cofre]
- Lo que el juego nunca puede romper: [ej. "no hay oro"]

PLANTILLA
Leé el LEEME.md de la carpeta de la plantilla completo antes de empezar. Esa carpeta y todo el proyecto que la contiene son de solo lectura: no cambies nada ahí.

PASO 1: INSTALAR
1. Comprobá que la carpeta sea un proyecto de Unity con URP y que Unity esté cerrado.
2. Si no hay repo, hacé git init con un .gitignore para Unity.
3. Corré Instalar.ps1 con -Proyecto y -Nombre. Si avisa que algo ya existe, pará y contame.
4. Decime que abra Tools\VoxelStudio\Abrir_VoxelStudio.bat y toque "Guardar todos". Después, que abra Unity y use "Voxel Pipeline > Instalar modelos" y "Voxel Pipeline > Agregar luz y color a la escena", y que apague la luz direccional que ya tenía.
5. Esperá a que te confirme que los dos ejemplos se ven bien en Play Mode.

PASO 2: DOCUMENTOS
1. Si falta algún dato importante, preguntámelo antes de escribir. No inventes reglas del juego.
2. Completá en Docs/<Nombre> el GDD, la Dirección de arte y los corchetes de 00_PROMPT. Lo que no esté decidido, marcalo "Pendiente de decisión".
3. Mostrame un resumen y esperá mi aprobación.

PASO 3: PRIMEROS MODELOS
Hacelos de a uno. Mostrame cada uno en el Studio y esperá mi visto bueno antes de seguir.
- Se hacen por código en Tools/VoxelStudio/src/models y se agregan a index.js. Tomá guardian.js como base para personajes y lantern.js para objetos.
- Seguí la Dirección de arte: voxel de 5 cm, paletas de 6 a 13 colores, material en cada color, lo que brilla en un material de luz aparte, y personajes mirando hacia +Z con los pies en y = 0.
- La silueta se tiene que reconocer desde la cámara del juego. Revisala con la vista "Juego".
- Personajes: Idle, Walk, Attack y Death. Objetos: solo las animaciones que necesiten.
- Nunca edites a mano los .glb, .anim ni .controller: se generan.
- Los modelos tienen que ser originales. Tomá la estética de Shadow Realms, no copies sus personajes.

PASO 4: PRIMERA VERSIÓN JUGABLE
Proponeme una lista corta de features, en orden, para tener algo jugable cuanto antes. Cuando la apruebe, escribí una especificación por feature en Docs/<Nombre>/Implementación e implementá solo la primera.

CÓMO TRABAJAR
- Seguí las reglas de 00_PROMPT.
- Una nota de backlog por tarea. "Hecho" y "Probado" son cosas distintas: decime siempre qué no probaste.
- Al terminar cada paso, pará y esperá mi confirmación.
- No hagas commit ni push sin que te lo pida, aunque 00_PROMPT pida un commit por MD.

Empezá por el paso 1.
```
