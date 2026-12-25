using UnityEngine;
using System.Collections.Generic;

public class EnemyPool : MonoBehaviour
{
    public static EnemyPool Instance;

    [Header("Prefabs By Type")]
    [SerializeField] private GameObject minionEnemyPrefab;
    [SerializeField] private GameObject sprintEnemyPrefab;
    [SerializeField] private GameObject bigEnemyPrefab;
    [SerializeField] private GameObject miniBossPrefab;
    [SerializeField] private GameObject bossPrefab;

    [Header("Prefabs By Type")]
    [SerializeField] private GameObject minionEnemyPrefab2;
    [SerializeField] private GameObject sprintEnemyPrefab2;
    [SerializeField] private GameObject bigEnemyPrefab2;
    [SerializeField] private GameObject miniBossPrefab2;
    [SerializeField] private GameObject bossPrefab2;

    [Header("Prefabs By Type")]
    [SerializeField] private GameObject minionEnemyPrefab3;
    [SerializeField] private GameObject sprintEnemyPrefab3;
    [SerializeField] private GameObject bigEnemyPrefab3;
    [SerializeField] private GameObject miniBossPrefab3;
    [SerializeField] private GameObject bossPrefab3;

    [Header("Later zones")]
    [Tooltip("Enemies from zone 4 on. They are created while the zone before them is played, not at the start.")]
    [SerializeField] private GameObject[] laterPrefabs = new GameObject[0];

    [Header("Pool")]
    [SerializeField] private int initialSizePerType = 10;
    [SerializeField] private Transform poolRoot;

    private readonly Dictionary<EnemyType, Queue<GameObject>> pools = new();
    private readonly Dictionary<EnemyType, int> totalInstantiated = new();
    private readonly Dictionary<EnemyType, GameObject> prefabMap = new();

    private void Awake()
    {
        if (Instance != null && Instance != this) { Destroy(gameObject); return; }
        Instance = this;

        if (!poolRoot)
        {
            var go = new GameObject("~EnemyPool");
            go.transform.SetParent(transform, false);
            poolRoot = go.transform;
        }

        prefabMap[EnemyType.Minion] = minionEnemyPrefab;
        prefabMap[EnemyType.Sprint] = sprintEnemyPrefab;
        prefabMap[EnemyType.Big] = bigEnemyPrefab;
        prefabMap[EnemyType.MiniBoss] = miniBossPrefab;
        prefabMap[EnemyType.Boss] = bossPrefab;

        prefabMap[EnemyType.Minion2] = minionEnemyPrefab2;
        prefabMap[EnemyType.Sprint2] = sprintEnemyPrefab2;
        prefabMap[EnemyType.Big2] = bigEnemyPrefab2;
        prefabMap[EnemyType.MiniBoss2] = miniBossPrefab2;
        prefabMap[EnemyType.Boss2] = bossPrefab2;

        prefabMap[EnemyType.Minion3] = minionEnemyPrefab3;
        prefabMap[EnemyType.Sprint3] = sprintEnemyPrefab3;
        prefabMap[EnemyType.Big3] = bigEnemyPrefab3;
        prefabMap[EnemyType.MiniBoss3] = miniBossPrefab3;
        prefabMap[EnemyType.Boss3] = bossPrefab3;
        foreach (var kv in prefabMap)
        {
            var type = kv.Key;
            var prefab = kv.Value;
            pools[type] = new Queue<GameObject>();
            totalInstantiated[type] = 0;

            if (!prefab) continue;
            Prewarm(type, initialSizePerType);
        }

        foreach (var prefab in laterPrefabs)
        {
            if (prefab == null || !prefab.TryGetComponent<Enemy>(out var enemy) || enemy.Data == null) continue;
            prefabMap[enemy.Type] = prefab;
            pools[enemy.Type] = new Queue<GameObject>();
            totalInstantiated[enemy.Type] = 0;
        }
    }

    private const int WavesAhead = 3;
    private readonly Queue<EnemyType> toCreate = new();
    private int readyZone = 3;

    // One each frame, so it is never noticed
    private void Update()
    {
        var waves = WaveManager.Instance;
        if (waves == null || laterPrefabs.Length == 0) return;
        if (toCreate.Count > 0)
        {
            var go = CreateNew(toCreate.Dequeue());
            if (go != null) ReturnEnemy(go);
            return;
        }
        if (readyZone >= WaveManager.ZoneCount || WaveManager.GetZone(waves.GetCurrentWave() + WavesAhead) <= readyZone) return;
        readyZone++;
        foreach (var type in prefabMap.Keys)
        {
            if ((int)type < (int)EnemyType.Minion4 || EnemyTypes.Zone(type) != readyZone) continue;
            int count = EnemyTypes.IsBoss(type) ? 1 : EnemyTypes.IsMiniBoss(type) ? 3 : initialSizePerType;
            for (int i = 0; i < count; i++) toCreate.Enqueue(type);
        }
    }

    private void Prewarm(EnemyType type, int count)
    {
        for (int i = 0; i < count; i++)
        {
            var go = CreateNew(type);
            ReturnEnemy(go);
        }
    }

    private GameObject CreateNew(EnemyType type)
    {
        if (!prefabMap.TryGetValue(type, out var prefab) || !prefab)
        {
            Debug.LogError($"[EnemyPool] No prefab assigned for {type}");
            return null;
        }

        var go = Instantiate(prefab, poolRoot);
        go.name = $"{type}_{totalInstantiated[type]}";
        totalInstantiated[type]++;

        if (!go.TryGetComponent<Enemy>(out _)) go.AddComponent<Enemy>();
        if (!go.TryGetComponent<EnemyHealth>(out _)) go.AddComponent<EnemyHealth>();
        if (!go.TryGetComponent<EnemyHealthBar>(out _)) go.AddComponent<EnemyHealthBar>();
        if (!go.TryGetComponent<EnemyStatusVisuals>(out _)) go.AddComponent<EnemyStatusVisuals>();

        go.SetActive(false);
        return go;
    }

    private static bool IsDestroyed(GameObject go)
    {
        return go == null;
    }

    public GameObject GetEnemy(EnemyType type)
    {
        if (!pools.TryGetValue(type, out var q))
        {
            q = new Queue<GameObject>();
            pools[type] = q;
            totalInstantiated[type] = 0;
        }

        GameObject go = null;

        while (q.Count > 0 && (go == null))
        {
            var candidate = q.Dequeue();
            if (IsDestroyed(candidate))
            {
                continue;
            }
            go = candidate;
        }

        if (go == null)
        {
            go = CreateNew(type);
            if (go == null) return null;
        }

        if (IsDestroyed(go))
        {
            go = CreateNew(type);
            if (go == null) return null;
        }

        go.transform.SetParent(null, true);
        if (!go.activeSelf) go.SetActive(true);

        return go;
    }

    public void ReturnEnemy(GameObject go)
    {
        if (IsDestroyed(go)) return;

        go.SetActive(false);
        go.transform.SetParent(poolRoot, false);

        var enemy = go.GetComponent<Enemy>();
        var type = enemy ? enemy.Type : EnemyType.Minion;

        if (!pools.ContainsKey(type))
        {
            pools[type] = new Queue<GameObject>();
            if (!totalInstantiated.ContainsKey(type)) totalInstantiated[type] = 0;
        }
        pools[type].Enqueue(go);
    }
}
