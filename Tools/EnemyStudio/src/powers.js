// Habilidades de los enemigos de las zonas 4 y 5 y del jefe final: qué hacen, cuándo pegan y cómo se reproducen.
// Los números son una propuesta. Distancias en metros (una celda = 2) y tiempos en segundos desde que arranca la animación.

/**
 * fx: modelo del efecto (src/models/powerFx.js), alineado con el segundo 0 de la animación y mirando a +Z
 * hold: la animación se frena en `at` durante `for` segundos (hidden: sin que se lo vea)
 * travel: avanza `dist` metros entre `from` y `to`
 * keep: segundos que dura el estado del efecto (clip Loop) antes de romperse (clip End). Sin hold, el enemigo sigue caminando con él puesto
 * hits: [[segundo, radio], ...] · face: gira hacia la torreta más cercana · escort: necesita aliados cerca para verse
 */
export const POWERS = {
  Diablillo: {
    fx: 'EmberLeap', name: 'Ember Leap', text: 'Salta 3 m hacia adelante. En el aire los disparos no le pegan.',
    travel: { from: 0.42, to: 0.74, dist: 3 }, hits: [[0.74, 1.3]],
  },
  SabuesoBrasas: { fx: 'PackHowl', name: 'Pack Howl', text: 'Aúlla y golpea el piso: los aliados a 5 m corren 60 % más rápido durante 4 segundos.', hits: [[0.88, 5]], escort: 2 },
  BrutoMagma: { fx: 'MagmaShell', name: 'Magma Shell', text: 'Arranca ocho placas del piso que lo rodean y absorben daño hasta romperse.', hits: [[1.04, 1.4]], keep: 4.8 },
  VerdugoHierro: { fx: 'ExecutionerWhirl', name: "Executioner's Whirl", text: 'Con poca vida, el molinete suelta un tajo que destruye la torreta más cercana.', hits: [[0.85, 6.5]], face: true },
  ReyForjador: { fx: 'AnvilQuake', name: 'Anvil Quake', text: 'Tres martillazos. Cada onda llega más lejos (4, 7 y 10 m) y apaga las torretas que toca.', hits: [[0.45, 4], [0.95, 7], [1.5, 10.5]] },
  Acechante: {
    fx: 'RiftStep', name: 'Rift Step', text: 'Entra en la Grieta, pasa por abajo del camino y sale 4 m más adelante cortando.',
    hold: { at: 0.52, for: 0.6, hidden: true }, travel: { from: 0.56, to: 1.06, dist: 4 }, hits: [[1.24, 1.4]],
  },
  MedusaVacio: { fx: 'VoidBloom', name: 'Void Bloom', text: 'Se cierra, junta luz y la suelta: cura a los aliados a 5 m.', hits: [[0.76, 5]], escort: 2 },
  CentinelaCristal: { fx: 'CrystalBulwark', name: 'Crystal Bulwark', text: 'Se planta como una muralla: no avanza y recibe mucho menos daño.', hold: { at: 1.15, for: 3.6 }, hits: [[0.7, 1.6]], keep: 3.6 },
  HeraldoGrieta: { fx: 'RiftGate', name: 'Rift Gate', text: 'Sus anillos abren un portal que escupe dos enemigos más adelante.', hits: [[1.45, 2.6], [1.65, 4.4]] },
  Devorador: { fx: 'VoidMaw', name: 'Void Maw', text: 'Aspira todo lo que tiene enfrente: las torretas del cono pierden alcance durante 5 segundos.', hits: [[0.95, 10]], cone: 38, face: true },
  ReyEscindido: { fx: 'SunderedCrown', clip: 'Split', name: 'Sundered Crown', text: 'A mitad de vida se parte en dos, uno por reino. Hay que derrotar a las dos mitades.', hits: [[0.8, 5]] },
};

export const powerClip = (power) => power.clip ?? 'Ability';
/** Segundo de la animación que corresponde al segundo t de la habilidad. */
export const clipTime = ({ hold }, t) => (!hold || t < hold.at ? t : Math.max(hold.at, t - hold.for));
const ease = (f) => { const c = Math.min(1, Math.max(0, f)); return c * c * (3 - 2 * c); };
export const travelled = ({ travel }, t) => (travel ? travel.dist * ease((t - travel.from) / (travel.to - travel.from)) : 0);
