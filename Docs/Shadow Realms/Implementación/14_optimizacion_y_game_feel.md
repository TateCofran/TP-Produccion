---
tags: [shadow-realms, implementacion]
md: "14"
---

> [!info] Seguimiento
> [[MD14 Optimización y game feel]] — ver [[Backlog]]. Diseño en [[GDD]].

# 14 — Optimización y game feel

Segunda pasada de pulido, después de los MD 01–13. Se hace en dos bloques: **A (optimización)** y **B (game feel)**. Un commit por bloque. Dentro de cada bloque, el orden es el de la lista.

Depende de todos los MD anteriores. No cambia reglas de diseño salvo en B1 (daño continuo de los tiles DPS), que está alineado con el GDD ("damage over time while on the tile").

## Medición antes de empezar

Antes de tocar código, medí la base y guardala en el reporte. Al terminar el bloque A, repetí exactamente la misma medición.

- **Escenario:** oleada 41 (la más densa, 200 enemigos), velocidad x3, 12 torretas colocadas (incluidos War Banner y Warden), vida infinita y todo el feedback activo.
- **Dónde:** en un **build de desarrollo** (Development Build + Autoconnect Profiler), no solo en el Editor.
- **Qué registrar:**
  - Main Thread: promedio, p50, p95 y p99.
  - Frames de más de 16.7 ms y de más de 33 ms.
  - **GC Alloc por frame** (promedio y máximo).
  - Las 5 entradas más caras del Profiler (CPU Usage, Hierarchy, ordenado por Total).
- La medición del MD 09 (7.3 ms de promedio en el Editor) sirve de referencia, pero no se compara con el build.

## A. Optimización

### A1. Efectos de camino sin búsquedas por frame (`Tiles/PathCellEffect.cs`)

Hoy `OnTriggerStay` llama a `ApplyDamageFixed` y `ApplySlowAndStun` en cada paso de física, por cada enemigo y por cada celda que pisa. Cada llamada hace hasta 4 `GetComponentInParent` (`IPathAffectable`, `EnemyEffects`, `Enemy`) y `PathEffectManager.GetEffective`, aunque los cooldowns después descarten casi todo.

1. Agregar un caché por celda: `Dictionary<Collider, CachedTarget>`, donde `CachedTarget` guarda `IPathAffectable`, `EnemyEffects`, `Enemy` y el id.
   - Se llena en `OnTriggerEnter`, se borra en `OnTriggerExit` y se limpia en `OnDisable`.
   - Si en `Stay` aparece un collider que no está en el caché (por ejemplo, un enemigo que volvió del pool adentro del trigger), se agrega en ese momento.
2. En `OnTriggerStay`, antes de cualquier cálculo, revisar si venció **algún** cooldown de ese id (`_nextDamageAllowed`, `_nextSlowRefresh`, `_nextFlipSlow`, `_nextStunAllowed`). Si ninguno venció, salir.
3. `GetEffective` se llama una sola vez por aplicación, no una vez en el daño y otra en slow/stun.
4. Cachear `PathEffectManager.Instance` en `OnEnable`, con fallback si es null.
5. Limpiar las entradas de los diccionarios de cooldown cuando el enemigo sale (`OnTriggerExit`), para que no crezcan durante la partida.

### A2. Búsqueda de objetivo con intervalo (`Turret/TurretTargeting.cs`)

Hoy cada torreta recorre todos los enemigos en cada frame.

1. Agregar `[SerializeField, Min(0.02f)] private float retargetInterval = 0.12f;`.
2. Entre búsquedas, mantener el objetivo actual mientras siga vivo, targeteable (`IsTargetable`) y dentro del rango.
3. Si el objetivo muere o sale de rango antes del intervalo, buscar en ese mismo frame.
4. Desfasar el primer chequeo de cada torreta con un offset aleatorio dentro del intervalo, para que no busquen todas en el mismo frame.
5. `PriorityTargeting` y `MinRangeTargeting` heredan el comportamiento sin cambios en sus reglas.

### A3. Auras sin `FindObjectsByType` (`Turret/Variants/WarBannerAura.cs`, `Turret/Variants/WardenAura.cs`)

Las dos llaman a `FindObjectsByType<Turret>` en cada refresh y crean una `List` nueva. `WarBannerAura` además usa `scratch.Contains`, que es O(n²).

1. Usar `TurretManager.Instance.GetAllTurrets()`. Verificar que `Turret` se registre al colocarse y se desregistre al destruirse o al volver al pool; si no lo hace, agregarlo.
2. Agregar en `TurretManager` el evento `System.Action OnTurretsChanged`, que se dispara al registrar y desregistrar.
3. Las auras refrescan cuando llega `OnTurretsChanged` o cuando sube de nivel la torreta (para el radio). Dejar un refresh de seguridad cada 2 s.
4. Reemplazar `scratch` por un `HashSet<TurretStats>` reutilizado, y `toRemove` por una lista miembro que se limpia en cada uso.
5. Mismo cambio en `SynergyService.RefreshAll`: iterar las torretas de `TurretManager` en vez de `FindObjectsByType<CellSlot>`, si cada torreta conoce su `CellSlot`. Si no, dejarlo como está y avisame (se llama solo al colocar tiles).

### A4. Barras de vida de enemigos (`Enemies/EnemyHealthBar.cs`)

Hoy hay un canvas de world space por enemigo, y cada uno se orienta a la cámara en su propio `LateUpdate`, llamando a `Camera.main`.

1. La barra empieza **oculta** y aparece al recibir el primer daño. Se vuelve a ocultar 3 s después del último golpe si la vida está llena (por ejemplo, después de una curación). Los Boss no usan esta barra: ya tienen la de `BossFeedback`.
2. Sacar el `LateUpdate` de `EnemyHealthBar`. Crear `Enemies/HealthBarBillboarder.cs`, un manager único que en su `LateUpdate` orienta solo las barras visibles, con la cámara cacheada (se refresca si cambia la cámara activa).
3. `EnemyHealthBar` se registra en el billboarder al mostrarse y se desregistra al ocultarse o al volver al pool.
4. Cachear el `Image` del fill y del overlay de escudo en `Awake`; no usar `transform.Find` después de la inicialización.
5. Si después de esto las barras siguen apareciendo entre las 5 entradas más caras del Profiler, avisame antes de pasarlas a un solo canvas.

### A5. `EnemyTracker` sin O(n) ni LINQ (`Enemies/EnemyTracker.cs`)

1. Guardar el índice de cada enemigo en la lista (campo `internal int TrackerIndex` en `Enemy`, `-1` si no está registrado).
2. `RegisterEnemy`: si `TrackerIndex >= 0`, no hacer nada; si no, agregar al final y guardar el índice.
3. `UnregisterEnemy`: swap-remove (mover el último al lugar del que sale, actualizar su índice y sacar el último). Mantener el warning si no estaba registrado.
4. `CountEnemiesOfType`, `CountEnemies` y `GetActiveEnemies`: loops sin LINQ. Agregar la sobrecarga `GetActiveEnemies(List<Enemy> buffer)` y usarla donde se llame a la versión que crea la lista.
5. Sacar `using System.Linq` si queda sin uso.
6. El orden de la lista no importa para el targeting; verificar que nada dependa de él.

### A6. `GetComponent` en caminos calientes

1. `Enemy`: exponer `public EnemyEffects Effects => _effects;`.
2. `Enemies/Abilities/SpeedAura.cs`: usar `e.Effects` en vez de `e.GetComponent<EnemyEffects>()` (en `Tick` y en `CleanupAll`).
3. Revisar el resto de `Enemies/Abilities/` (`ShieldAura`, `HealAura`, `LinkedShield`, `DIsableTowersEMP`) y reemplazar los `GetComponent` por frame o por tick por referencias cacheadas.
4. `Turret/Variants/TeslaTurret.cs`: cachear `TurretSynergy` en `Awake` (hoy se pide en cada disparo).
5. Mismo chequeo en los shooters de las torretas T1–T8 (`Turret/Variants/`).
6. Si el enemigo ya tiene un `Rigidbody` kinematic para los triggers, verificar que no tenga interpolación ni detección continua activadas.

### A7. Niebla con GPU instancing (`Fog/FogOfWarSystem.cs`)

Hoy hay 288 GameObjects de niebla, cada uno con su renderer.

1. Activar **Enable GPU Instancing** en el material de la niebla y verificar en el Frame Debugger que las celdas se dibujen en pocos batches.
2. El disolve (MD 09 E) usa propiedades por celda: pasarlas por `MaterialPropertyBlock` con propiedades declaradas como instanciadas en el shader (`UNITY_INSTANCING_BUFFER`), para que el disolve no rompa el instancing.
3. Si el shader no lo permite, avisame antes de reescribirlo.
4. Las celdas reveladas y terminadas de disolver se desactivan (no quedan con alpha 0).

### A8. Medición final

1. Repetir la medición del principio con el mismo escenario.
2. Agregar al reporte los dos resultados (antes y después) en formato de lista, con el GC Alloc por frame.
3. Si quedan picos de más de 33 ms, nombrar en el reporte la entrada del Profiler que los causa.

## B. Game feel

### B1. Daño continuo de los tiles DPS (`Tiles/PathEffectManager.cs`, `Tiles/PathCellEffect.cs`, `Tiles/IPathAffectable`)

Hoy el daño de los tiles es `int` con `damageCooldown = 10`: un enemigo recibe un golpe cada 10 s, así que se siente como un golpe al pasar y no como daño continuo. Además, el redondeo se come los bonus: N04 (+25%) lleva 5 de daño a 6, y los primeros niveles de duplicados pueden no cambiar nada.

1. Interpretar `PathModifiers.dps` como **daño por segundo**.
2. En `PathEffectManager`:
   - reemplazar `damageCooldown` por `[SerializeField, Min(0.05f)] float damageTickInterval = 0.5f`;
   - agregar `[SerializeField, Min(0f)] float tileDpsScale = 0.4f` para calibrar sin tocar los assets.
3. Daño por tick = `dps × tileDpsScale × damageTickInterval × WorldStrength × modificadores`, como `float`, sin redondear.
4. Agregar `void ApplyInstantDamage(float amount)` a `IPathAffectable` (mantener la de `int` y que llame a la nueva). Implementarla en `EnemyEffects` con `EnemyHealth.TakeDamage(float)`.
5. `N07 Toxic Trail` (`BasicTileDamage`) y el slow del Other World (`otherWorldSlowDamage`) pasan a la misma lógica en `float`.
6. Los bonus de nivel de los tiles (`TileLevelApplier`) tienen que verse en el daño por tick; comprobar que el nivel 2 haga más daño que el 1.
7. Calcular y poner en el reporte cuánto daño recibe un Goblin Minion (velocidad 1) al cruzar un Straight DPS de 5 celdas, antes y después del cambio. El valor inicial de `tileDpsScale` está pensado para que sea unas 2 veces el actual. No lo cambies hasta que yo lo apruebe.

### B2. Números de daño acumulados (`Feedback/DamageNumbers.cs`)

Con DPS, Fire y Tesla pegando a la vez, los números se pisan.

1. Acumular el daño por enemigo en una ventana de `[SerializeField] float mergeWindow = 0.25f`.
2. Si llega daño a un enemigo que ya tiene un número activo dentro de la ventana, se suma a ese número, que se actualiza con un punch de escala de 1.1. No se crea uno nuevo.
3. El daño de los tiles (B1) usa siempre la acumulación, para que salga un número que va creciendo y no uno por tick.
4. Si el total acumulado pasa el umbral de golpe grande (`bigHitThreshold`), el número cambia al estilo grande.
5. Mantener el tope de `maxActive` y el pool.

### B3. Rotación de enemigos independiente del frame rate (`Enemies/Enemy.cs`)

Hoy `Quaternion.Slerp(transform.rotation, finalRotation, 0.25f)` depende de los FPS: a x3 o con FPS bajos, los giros se ven distintos.

1. Reemplazarlo por `Quaternion.Slerp(transform.rotation, finalRotation, 1f - Mathf.Exp(-turnSharpness * Time.deltaTime))`, con `[SerializeField, Min(0f)] float turnSharpness = 12f`.
2. Comprobar que el giro se vea igual a x1 y x3.

### B4. Estados visibles en los enemigos (`Enemies/EnemyEffects.cs`)

Hoy solo el anti-heal tiene feedback visual (`HealBlockFx`).

1. **Slow:** tinte azul (MaterialPropertyBlock, `_BaseColor` o emisión, sin crear materiales) con intensidad según el porcentaje de slow, y la velocidad del `Animator` multiplicada por `CurrentSpeedMultiplier`.
2. **Stun:** ícono o partículas giratorias sobre la cabeza mientras `IsStunned`, y el `Animator` en velocidad 0.
3. **Exposed:** outline o brillo del color del mundo contrario mientras `IsExposed`.
4. Los tres son compatibles con `HitFlash` (que también usa MaterialPropertyBlock): combinar las propiedades, sin pisarse.
5. Todo se apaga en `ClearStatus` y al volver al pool.
6. Los efectos de partículas salen de `VfxPool` o se crean una vez por enemigo, como `HealBlockFx`.

### B5. Preview de la próxima oleada (`UI/UIController.cs`, `Waves/WaveManager.cs`)

1. Durante el countdown entre oleadas, mostrar en el HUD la composición de la siguiente: un ícono por tipo de enemigo con su cantidad. Leer `WaveRecipeList`, no hardcodear.
2. MiniBoss y Boss se marcan con un borde (rojo para Boss).
3. Tooltip en cada ícono, con el nombre y la habilidad (`EnemyData.abilityDescription`).
4. Si no hay íconos de enemigos, generarlos con una cámara de render como `TurretIconBaker`, o dejar un checklist para asignarlos a mano.

### B6. Aviso de spawn (`Waves/SpawnManager.cs`)

1. 1 s antes de cada grupo (cada `step` de la receta), un pulso de luz y partículas en el punto de spawn donde va a salir.
2. Si el grupo trae MiniBoss o Boss, el pulso es más grande y de color rojo.
3. Con varias salidas abiertas (tiles Fork), cada salida muestra su propio aviso.
4. Usar `VfxPool`. Respetar la velocidad del juego (tiempo escalado).

### B7. Preview del camino al colocar tiles (`Tiles/Ghost/TileGhostPreview.cs`, `Tiles/UI/TileOptionButton.cs`)

Reemplaza el "+N cells" del MD 09 B, que siempre da 5 (decisión [[Indicador '+N cells']]).

1. Al hacer hover sobre una salida con un tile elegido, mostrar junto al ghost:
   - el largo total del camino resultante en celdas, desde el spawn hasta el core;
   - la diferencia con el actual (`+5`, `+9`);
   - el tiempo estimado para un enemigo de velocidad 1.
2. Con varias salidas abiertas, el largo que se muestra es el del camino más corto, que es el que define la presión sobre el core.
3. En `TileOptionButton`, sacar el `pathLengthLabel` (`"+N cells"`) y reemplazarlo por la cantidad de celdas de camino del layout (5 a 9).
4. Usar el cálculo de caminos que ya existe (`Tiles/Dijkstra`, `RunnerService`), sin duplicarlo.

### B8. Límite de voces de audio

1. Crear `Feedback/SfxLimiter.cs` (estático o singleton): antes de reproducir un clip, chequea cuántas instancias de ese clip suenan y cuándo sonó la última.
2. Valores por defecto: máximo 5 instancias por clip y 0.04 s entre dos reproducciones del mismo clip. Configurables en `FeedbackSettings`.
3. Cada reproducción tiene variación aleatoria de pitch (±0.06) y de volumen (±10%).
4. Aplicarlo a golpes, muertes, disparos de torretas y orbes de esencia. No aplicarlo a música, UI ni a `EssenceChime` (que ya maneja su propio pitch).
5. Las fuentes de audio de esos SFX salen de un pool.

### B9. Resumen de partida en ResultScene (`ResultScene/ResultSceneController.cs`)

`ResultScene` ya muestra el tiempo, las oleadas, los kills y las esencias por modo.

1. Crear `Core/RunStats.cs` (estático, se resetea al empezar la partida):
   - daño total por tipo de torreta;
   - daño total por layout de tile;
   - kills por tipo de torreta y por tiles;
   - nivel máximo alcanzado por torreta y por tile.
2. `EnemyHealth.TakeDamage` necesita saber la fuente: agregar un parámetro opcional `object source` (o una sobrecarga) y pasarlo desde los shooters y desde `PathCellEffect`. No romper las llamadas existentes.
3. En `ResultScene`, agregar:
   - **torreta MVP** (más daño), con su daño total y su nivel;
   - **tile MVP** (más daño), con su daño total y su nivel;
   - la oleada a la que se llegó y el porcentaje de la partida (oleada / 45).
4. **Pendiente de decisión: puntaje numérico** (ver [[Puntaje en ResultScene]]). No lo implementes.

### B10. Feedback de cámara con el juego acelerado (`Core/GameTime.cs`, `Feedback/WorldShiftPostFX.cs`, `Feedback/BossFeedback.cs`)

1. Con velocidad x2 o x3 (`GameTime.Speed > 1`):
   - la cámara lenta del cambio de mundo (0.15 s a 0.3x) no se aplica; se mantienen la aberración y el crossfade de audio;
   - la cámara lenta de la muerte del boss dura la mitad.
2. Agregar en `FeedbackSettings` un toggle `slowMotionAtHighSpeed` (falso por defecto) para poder volver al comportamiento actual.

## Documentación

- Agregar el MD 14 a la lista de `00_PROMPT.md`.
- Al terminar cada bloque, actualizar [[MD14 Optimización y game feel]] en `Seguimiento/Backlog/` y la sección del MD 14 en el reporte, en texto y listas (sin tablas).
- Si B1 cambia los valores efectivos de los tiles DPS, avisame para actualizar el GDD.

## Criterios de aceptación

**Bloque A**

- La medición del build de desarrollo está en el reporte, antes y después, con el mismo escenario.
- El GC Alloc por frame en la oleada 41 baja respecto de la base. `EnemyTracker`, `WarBannerAura`, `WardenAura` y `PathCellEffect` no generan basura por frame.
- No queda ningún `FindObjectsByType` en `Update`, en refresh periódicos ni en `OnTriggerStay`.
- Las torretas siguen eligiendo bien su objetivo con cada modo (Closest, Farthest, HighestHealth, LowestHealth) y con las prioridades de `PriorityTargeting`.
- War Banner y Warden siguen aplicando y quitando su efecto al colocar, vender o perder torretas.
- Las barras de vida aparecen al primer golpe y se ven bien orientadas a la cámara, también con zoom y durante el shake.
- La niebla se dibuja con instancing (Frame Debugger) y el disolve sigue funcionando.

**Bloque B**

- Un enemigo sobre un tile DPS recibe daño en ticks de 0.5 s, con un solo número que va creciendo. N04 y los niveles del tile cambian el daño sin redondeo.
- El reporte tiene el daño por cruce de un Straight DPS antes y después.
- Slow, stun y exposed se reconocen sin hacer hover y conviven con el hit flash.
- El giro de los enemigos se ve igual a x1 y a x3.
- El HUD muestra la composición de la próxima oleada, coincide con `WaveList.asset` y marca MiniBoss y Boss.
- Cada grupo tiene aviso de spawn 1 s antes, en la salida correcta.
- El hover sobre una salida muestra el largo total del camino, la diferencia y el tiempo estimado. El "+N cells" ya no aparece.
- En la oleada 41 a x3 no hay saturación de audio: ningún clip suena más de 5 veces a la vez.
- ResultScene muestra la torreta MVP y el tile MVP con su daño y su nivel.
- A x3 no hay cámara lenta en el cambio de mundo.
- Compila sin errores ni warnings nuevos.
