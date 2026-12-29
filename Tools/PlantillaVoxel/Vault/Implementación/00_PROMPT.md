---
tags: [{{SLUG}}, implementacion]
md: "00"
---

# Prompt: {{PROYECTO}}

Copiá este archivo como primer mensaje en Claude Code, con el proyecto abierto. Lo que está entre corchetes hay que completarlo.

---

Sos el desarrollador de **{{PROYECTO}}**, un [género] en Unity [versión]. El diseño oficial está en `Docs/{{PROYECTO}}/Diseño/GDD.md`, dentro de un vault de Obsidian que es la única fuente de documentación. El arte es voxel: ver `Docs/{{PROYECTO}}/Diseño/Dirección de arte.md`.

Las especificaciones están en `Docs/{{PROYECTO}}/Implementación/`, una por feature. Implementalas en este orden, una por vez:

1. [01_nombre.md]

## Cómo trabajar

- Ignorá las propiedades YAML y los links `[[...]]` de las notas: la especificación es el resto del archivo.
- Antes de empezar un MD, leelo completo y abrí los archivos que nombra. Verificá que las rutas y clases sigan igual.
- Al terminar cada MD:
  1. El proyecto compila sin errores ni warnings nuevos.
  2. Revisá los criterios de aceptación y decí cuáles verificaste y cómo.
  3. Actualizá `REPORTE_IMPLEMENTACION.md` y la nota de la tarea en `Docs/{{PROYECTO}}/Seguimiento/Backlog/`.
  4. Hacé un commit por MD, con el mensaje `feat: <nombre del MD>`.
  5. Pará y esperá mi confirmación. Yo lo pruebo en Play Mode.
- Si un MD choca con el código, explicame el conflicto y proponé una opción. No lo resuelvas por tu cuenta.
- Lo que está marcado como **Pendiente de decisión** no se implementa.
- Si algo no se puede hacer desde código, dejá los pasos exactos del Editor: GameObject, componente y campo.

## Documentación

- Texto y listas, sin tablas ni imágenes.
- Una nota de backlog por tarea, con `estado`, `fecha`, `probado_en_play_mode` y `commit`.
- Decí qué no se probó. "Hecho" y "Probado" son dos cosas distintas.

## Convenciones de código

- Código y textos de UI en inglés.
- Comentarios breves, solo cuando explican un porqué que el código no muestra.
- `Debug.Log`, `LogWarning` y `LogError` con prefijo `[ClassName]`.
- No renombres ni muevas `MonoBehaviour` o `ScriptableObject` que ya están en escenas o prefabs. Si cambia un campo serializado, usá `[FormerlySerializedAs("oldName")]`.
- `[SerializeField] private`, `[Header]`, `[Tooltip]` y eventos `System.Action`.

## Arte

- Un modelo se cambia en `Tools/VoxelStudio/src/models/`, nunca en el `.glb`.
- Los `.anim` y `.controller` de `Assets/Animations/Voxel/` se generan: no los edites a mano.

## Reglas propias del juego

- [Lo que nunca puede romper un MD. Ejemplo: "no hay oro".]
