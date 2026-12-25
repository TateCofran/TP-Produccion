---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-25
probado_en_play_mode: Parcial
commit: "97f0247 + 1249aed"
---

# Santuarios que caen y se renuevan, y núcleo del hub

## Qué se hizo

- **Luz bajo el núcleo del hub**: se sacó el cilindro celeste translúcido. El pozo ahora tiene pared de piedra con vetas azules (Mortal) y rojas (Shadow), y suben cubitos de esencia que entran por la punta del cristal
- **Núcleo del hub**: cuerpo de cristal en tonos celestes con vetas de los dos reinos, en lugar de piedra oscura
- **Botón de Ajustes del menú**: no andaba al volver de una partida. `UiController` pasa de escena en escena y la copia nueva se destruye; el engranaje apuntaba a esa copia. Ahora llama a `MainMenuController.OnOptionsButton`, que usa el que quedó. Además su canvas se dibuja siempre sobre las salas (orden 10)
- **Cambio de zona**: los santuarios y la guarida sin usar se derrumban cuando los alcanza la zona nueva; los activos quedan. Después aparecen cuatro santuarios nuevos y otra guarida cerca de las puntas abiertas del camino (en la zona final, sin guarida)
- **El lugar queda libre**: los escombros se hunden, la niebla vuelve a cerrarse y se puede construir ahí
- **Una destrucción por santuario** (clip `Destroy`, 3,2 s):
  - Forja: el horno revienta
  - Torre de vigía: los pisos caen uno sobre otro
  - Cementerio: la cripta se abre, salen las almas y el cuervo se va volando
  - Obelisco: estalla, queda suspendido y cae todo junto
  - Guarida: se hunde el techo
- Los constructores se van en un haz de luz antes del derrumbe
- Enemy Studio: la vista Zonas + Santuarios los derrumba al derrotar al jefe, con un botón "Destruir los dormidos"
- Textos: aviso "New land", paso de santuarios del tutorial y GDD 2.5.5

## Archivos

- Studio: `models/shrineRuin.js` (nuevo), `models/shrinesVoxel.js`, `models/hubVoxel.js`, `zonesLab.js`
- Unity: `ShrineSystem`, `Shrine`, `ShrineProps`, `ShrineLabel`, `GridGenerator.ReleaseArea`, `FogOfWarSystem.CoverCell`, `HubStage`, `MainMenuController`

## Cómo probarlo

- Menú → Play → volver al menú → engranaje, en las tres salas
- Vencer al jefe de la oleada 10 con un santuario activo y los otros sin tocar
