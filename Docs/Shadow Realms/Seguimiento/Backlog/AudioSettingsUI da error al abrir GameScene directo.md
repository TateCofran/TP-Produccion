---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Sí"
commit: ""
---

# AudioSettingsUI da error al abrir GameScene directo

Parte del [[Backlog]].

## Notas

NullReferenceException en AudioSettingsUI.cs:11 porque SoundManager vive en Menu.unity. Si se entra desde el Menú no pasa. Es un error previo, no de los MD.

## Por qué no se hizo

Está fuera del alcance de los MD.

## Falta implementar

Opcional: chequear null de SoundManager.instance para poder probar GameScene directo.

## 2026-12-23

`Start` sale si `SoundManager.instance` es null. Comprobado en Play: sin errores.
