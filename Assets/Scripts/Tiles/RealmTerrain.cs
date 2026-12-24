using UnityEngine;

/// <summary>
/// Feeds the ground shader (Shadow Realms/Voxel Terrain): which realm it shows, the wave that changes it
/// and how much it steps back while there are enemies.
/// </summary>
[DisallowMultipleComponent]
public class RealmTerrain : MonoBehaviour
{
    [Tooltip("The wave of the ground follows the one of the fog.")]
    [SerializeField] private FogVoxelRenderer fog;
    [Tooltip("Brightness of the front of the wave.")]
    [SerializeField, Range(0f, 1f)] private float frontGlow = 1f;
    [Tooltip("How much the ground darkens while there are enemies.")]
    [SerializeField, Range(0f, 1f)] private float combatFocus = 1f;
    [SerializeField, Min(0.05f)] private float focusSeconds = 1.2f;

    private const float Everywhere = 9999f;

    private static readonly int WaveId = Shader.PropertyToID("_RealmWave");
    private static readonly int OriginId = Shader.PropertyToID("_RealmOrigin");
    private static readonly int FocusId = Shader.PropertyToID("_RealmFocus");

    private float from, to, radius = Everywhere, focus;

    public float Focus => focus;
    public Vector2 Realms => new(from, to);

    private void OnEnable()
    {
        WorldState.OnWorldChanged += HandleWorldChanged;
        from = to = WorldState.IsOther ? 1f : 0f;
        radius = Everywhere;
        Push();
    }

    // The globals outlive the scene: the hub uses the same models and must not stay in the Shadow realm
    private void OnDisable()
    {
        WorldState.OnWorldChanged -= HandleWorldChanged;
        Shader.SetGlobalVector(WaveId, Vector4.zero);
        Shader.SetGlobalFloat(FocusId, 0f);
    }

    private void HandleWorldChanged(ShiftingWorldMechanic.World world)
    {
        from = to;
        to = WorldState.IsOther ? 1f : 0f;
        radius = 0f;
    }

    private void Update()
    {
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        if (radius < Everywhere) radius = Mathf.Min(Everywhere, FogVoxelRenderer.NextSweep(radius, dt, fog != null ? fog.Unit : 1.5f));

        bool fighting = WaveManager.Instance != null && WaveManager.Instance.WaveInProgress;
        focus = Mathf.MoveTowards(focus, fighting ? combatFocus : 0f, dt / focusSeconds);
        Push();
    }

    private void Push()
    {
        Vector3 origin = fog != null ? fog.Origin : Core.Active != null ? Core.Active.transform.position : transform.position;
        Shader.SetGlobalVector(WaveId, new Vector4(from, to, radius, frontGlow * FeedbackSettings.Current.FlashMultiplier));
        Shader.SetGlobalVector(OriginId, new Vector4(origin.x, origin.z));
        Shader.SetGlobalFloat(FocusId, focus);
    }
}
