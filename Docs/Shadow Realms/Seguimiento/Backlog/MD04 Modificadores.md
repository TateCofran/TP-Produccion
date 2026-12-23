---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Parcial"
commit: "e098157"
---

# MD04 Modificadores

Parte del [[Backlog]]. Especificación: [[04_modificadores]].

## Notas

Play Mode: los pools tienen 15 Normal y 15 Other. Un modificador aplicado sale del pool. El trigger se dispara tras la oleada 3, pero avisa que falta ModifierPanelSelection.

## Por qué no se hizo

La UI del panel no se puede armar desde código.

## Falta implementar

En el Editor: el panel y las cards de modificadores, ActiveModifiersHUD, el 4.º botón de opción de tile y el botón de Reroll (ver el checklist del reporte).

## 2026-12-23

La carta y el panel nuevos los arma `GameUiInstaller`. Con el editor abierto: **Shadow Realms > Voxel > Rearmar solo la UI (sin íconos)**. Ver [[Runas de modificadores en Enemy Studio]].

UI rearmada y probada en Play: abre por la elección extra, se elige con clic y por número, y despausa. Sin probar tras una oleada real.
