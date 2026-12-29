---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-12-29
probado_en_play_mode: "Sí"
commit: "f39141d"
---

# Plantilla del pipeline voxel

Parte del [[Backlog]]. Guía de arte: [[Dirección de arte]].

## Notas

- Está en `Tools/PlantillaVoxel/`. Sirve para empezar otro proyecto con el mismo arte y la misma forma de trabajo. Las instrucciones están en su `LEEME.md`.
- `Instalar.ps1` copia tres partes: el Studio, el instalador de Unity y un vault de Obsidian vacío. No pisa carpetas que ya existen.
- No cambia nada de Shadow Realms: Unity no lee esa carpeta.
- Es una copia: lo que cambie en `Tools/EnemyStudio` no llega solo.

## Pruebas (2026-12-29)

- En un proyecto vacío de Unity 6000.3.12f1 con URP: dos modelos de ejemplo exportados, instalados y vistos en Play Mode.
- Funcionan reposo, caminar, atacar, morir, deshacerse y volver al estado inicial.
- Instalar de nuevo conserva lo agregado a los prefabs.

## Falta probar

- Un proyecto creado desde Unity Hub, un build y el vault abierto en Obsidian.
