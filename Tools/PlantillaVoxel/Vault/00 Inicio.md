---
tags: [{{SLUG}}, moc]
---

# {{PROYECTO}} — Documentación

> [!info] Fuente oficial
> El [[GDD]] manda en diseño. Este vault es la única fuente de documentación del proyecto.

## Tareas pendientes

![[Backlog.base#Pendientes]]

## Decisiones abiertas

![[Decisiones.base#Abiertas]]

## Notas

- [[GDD]] — qué es el juego
- [[Dirección de arte]] — estilo voxel y cómo se hace un asset
- [[00_PROMPT]] — reglas de trabajo para Claude Code
- [[REPORTE_IMPLEMENTACION]] — qué se hizo en cada MD
- [[Backlog]] — una nota por tarea en `Seguimiento/Backlog/`

## Cómo se trabaja

1. La idea se escribe en el [[GDD]].
2. Si hay algo sin definir, se crea una nota en `Decisiones/` con la plantilla [[Plantillas/Decisión|Decisión]].
3. Cada feature tiene su especificación en `Implementación/`, con la plantilla [[Plantillas/MD de implementación|MD de implementación]].
4. Claude Code implementa un MD por vez, según [[00_PROMPT]].
5. Se prueba en Play Mode y se registra en el [[Backlog]] con la plantilla [[Plantillas/Tarea|Tarea]].
