using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Syncs a turret's gameplay shot with its voxel Fire clip from EnemyStudio.
/// The clip is the reference: the shot is released on the clip's release frame,
/// leaves from the clip's own projectile node, the head turns to the target,
/// and the visible shot is a clone of the clip's voxel projectile mesh.
/// </summary>
[DisallowMultipleComponent]
public sealed class TurretAttackSync : MonoBehaviour
{
    public enum ShotStyle { Fly, Stretch, Arc }

    private const float Voxel = 0.062f; // voxel size used by EnemyStudio turret models

    [Header("Timing (seconds inside the Fire clip at speed 1)")]
    [Tooltip("Moment of the Fire clip where the projectile leaves the turret.")]
    [SerializeField, Min(0f)] private float releaseTime = 0.05f;
    [Tooltip("Moment the clip shows its own projectile again (ballista reload). 0 = end of the clip.")]
    [SerializeField, Min(0f)] private float bakedReturnTime;
    [Tooltip("Continuous attack (beam): the clip is not restarted on every tick.")]
    [SerializeField] private bool continuous;

    [Header("Nodes of the voxel model")]
    [SerializeField] private string[] projectileNodes = { "Projectile" };
    [Tooltip("Node the shot leaves from. Empty = the first projectile node.")]
    [SerializeField] private string muzzleNode = "";
    [SerializeField] private bool aimHead = true;
    [SerializeField] private string headNode = "TurretHead";
    [SerializeField, Min(1f)] private float aimSpeed = 540f;

    [Header("Shot visual")]
    [SerializeField] private ShotStyle style = ShotStyle.Fly;
    [SerializeField, Min(0.1f)] private float flightSpeed = 20f;
    [Tooltip("Scale of the clone compared to the projectile in the model (the clips grow it in flight).")]
    [SerializeField, Min(0.01f)] private float visualScale = 1f;
    [SerializeField, Min(0.02f)] private float stretchDuration = 0.25f;
    [Tooltip("Gap between clones when several projectile nodes are used (fire stream), in voxels.")]
    [SerializeField] private float trailSpacing = 3f;

    private struct ShotTemplate
    {
        public GameObject Go;
        public float ZMin, ZLen;
    }

    private static readonly Dictionary<string, ShotTemplate> Templates = new();
    private static Transform templateRoot;

    private TurretVisualAnimator visualAnim;
    private TurretShooter shooter;
    private Transform head;
    private Transform muzzle;
    private Transform[] baked;
    private Transform bakedParent;
    private string templateKey;

    private float fireStart = -999f;
    private float fireSpeed = 1f;
    private Quaternion appliedHeadRotation;
    private bool hasAppliedHead;

    public float ReleaseTime => releaseTime;
    public bool HasShotVisual => GetTemplate().Go != null;
    public Transform Muzzle => muzzle;

    private void Awake()
    {
        visualAnim = GetComponent<TurretVisualAnimator>();
        shooter = GetComponent<TurretShooter>();

        var all = GetComponentsInChildren<Transform>(true);
        var found = new List<Transform>();
        foreach (var nodeName in projectileNodes)
        {
            var t = FindNode(all, nodeName);
            if (t != null) found.Add(t);
        }
        baked = found.ToArray();
        bakedParent = baked.Length > 0 ? baked[0].parent : null;
        head = aimHead ? FindNode(all, headNode) : null;
        muzzle = !string.IsNullOrEmpty(muzzleNode) ? FindNode(all, muzzleNode) : null;
        if (muzzle == null && baked.Length > 0) muzzle = baked[0];

        templateKey = gameObject.name.Replace("(Clone)", "").Trim() + "|" + string.Join(",", projectileNodes);
    }

    private static Transform FindNode(Transform[] all, string nodeName)
    {
        if (string.IsNullOrEmpty(nodeName)) return null;
        foreach (var t in all)
            if (t.name == nodeName) return t;
        return null;
    }

    /// <summary>Clip speed so the whole Fire clip fits in one fire interval (never slower than 1).</summary>
    public static float FireSpeedFor(float clipLength, float fireInterval)
    {
        if (clipLength <= 0f || fireInterval <= 0f) return 1f;
        return Mathf.Max(1f, clipLength / (fireInterval * 0.95f));
    }

    private float ClipLength => visualAnim != null ? visualAnim.FireClipLength : 0f;
    private float ClipTime => (Time.time - fireStart) * fireSpeed;
    private bool InFireClip => ClipTime < ClipLength;

    /// <summary>Plays the Fire clip and returns the seconds until the shot must be released.</summary>
    public float BeginAttack(float fireInterval)
    {
        if (continuous)
        {
            if (InFireClip) return 0f;
            fireSpeed = 1f;
        }
        else
        {
            fireSpeed = FireSpeedFor(ClipLength, fireInterval);
        }

        fireStart = Time.time;
        if (visualAnim != null) visualAnim.PlayFire(fireSpeed);
        return releaseTime / fireSpeed;
    }

    /// <summary>Moves the gameplay fire point to the clip's projectile so the shot leaves where the animation shows it.</summary>
    public void PrepareFirePoint(Transform firePoint, Transform target)
    {
        if (firePoint == null || muzzle == null) return;
        Vector3 pos = muzzle.position;
        Vector3 dir = target != null ? target.position - pos : muzzle.forward;
        firePoint.SetPositionAndRotation(pos, dir.sqrMagnitude > 0.0001f ? Quaternion.LookRotation(dir) : firePoint.rotation);
    }

    private void LateUpdate()
    {
        HideBakedProjectile();
        AimHead();
    }

    private void HideBakedProjectile()
    {
        if (baked.Length == 0) return;
        bool hide;
        if (continuous)
        {
            hide = true;
        }
        else
        {
            float t = ClipTime;
            float back = bakedReturnTime > 0f ? bakedReturnTime : ClipLength;
            hide = t >= releaseTime && t < back;
        }
        if (!hide) return;
        for (int i = 0; i < baked.Length; i++)
            if (baked[i] != null) baked[i].localScale = Vector3.zero;
    }

    private void AimHead()
    {
        if (head == null || head.parent == null) return;

        Quaternion animated = head.localRotation;
        Quaternion desired = animated;
        Transform target = shooter != null ? shooter.CurrentTarget : null;
        if (target != null && target.gameObject.activeInHierarchy)
        {
            Vector3 dir = head.parent.InverseTransformDirection(target.position - head.position);
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.0001f)
                desired = Quaternion.LookRotation(dir) * (InFireClip ? animated : Quaternion.identity);
        }

        appliedHeadRotation = hasAppliedHead
            ? Quaternion.RotateTowards(appliedHeadRotation, desired, aimSpeed * Time.deltaTime)
            : desired;
        hasAppliedHead = true;
        head.localRotation = appliedHeadRotation;
    }

    private void OnDisable()
    {
        hasAppliedHead = false;
        fireStart = -999f;
        StopAllCoroutines(); // shots in flight from a removed turret do not land
    }

    // ---------------------------------------------------------------- arrival

    /// <summary>Seconds the voxel shot takes from a to b (0 for beams and lightning, which hit at once).</summary>
    public float FlightTime(Vector3 from, Vector3 to)
    {
        if (style != ShotStyle.Fly) return 0f;
        return Mathf.Max(0.03f, Vector3.Distance(from, to) / Mathf.Max(0.1f, flightSpeed));
    }

    /// <summary>Runs the hit when the voxel shot arrives. Runs now when there is no delay.</summary>
    public void AfterFlight(float delay, Action onArrive)
    {
        if (onArrive == null) return;
        if (delay <= 0f || !isActiveAndEnabled) { onArrive(); return; }
        StartCoroutine(RunAfter(delay, onArrive));
    }

    private static IEnumerator RunAfter(float delay, Action onArrive)
    {
        yield return new WaitForSeconds(delay);
        onArrive();
    }

    /// <summary>True when the enemy hit at launch is still the same live enemy on arrival (enemies are pooled).</summary>
    public static bool StillAlive(Enemy enemy, int spawnId)
    {
        return enemy != null && enemy.IsSameSpawn(spawnId) && enemy.Health != null && !enemy.Health.IsDead();
    }

    // ---------------------------------------------------------------- visuals

    /// <summary>Shows the voxel shot between two points, in the style of this turret.</summary>
    public void LaunchVisual(Vector3 from, Vector3 to)
    {
        var motion = Spawn(from, Quaternion.identity);
        if (motion == null) return;
        if (style == ShotStyle.Stretch) motion.Stretch(from, to, stretchDuration);
        else motion.Fly(from, to, flightSpeed);
    }

    /// <summary>Lobbed voxel shell for the mortar.</summary>
    public void LaunchArc(Vector3 from, Vector3 to, float flightTime, float arcHeight)
    {
        var motion = Spawn(from, Quaternion.identity);
        if (motion != null) motion.Arc(from, to, flightTime, arcHeight);
    }

    /// <summary>Voxel projectile moved by the caller (FireTurret). Release it with VfxPool.Release.</summary>
    public GameObject SpawnShot(Vector3 position, Quaternion rotation)
    {
        var motion = Spawn(position, rotation);
        return motion != null ? motion.gameObject : null;
    }

    /// <summary>Projectile clone that grows and fades at a point (kill flourish).</summary>
    public void Burst(Vector3 at, float scaleMultiplier, float life)
    {
        var motion = Spawn(at, transform.rotation, scaleMultiplier);
        if (motion != null) motion.Burst(at, life);
    }

    /// <summary>Keeps a voxel beam between two transforms. Pass back the returned value on every tick.</summary>
    public VoxelShotMotion HoldBeam(VoxelShotMotion current, Transform from, Transform to, Vector3 toOffset, float life)
    {
        if (current == null || !current.isActiveAndEnabled || current.Owner != this)
            current = Spawn(from.position, Quaternion.identity);
        if (current != null) current.Hold(from, to, toOffset, life);
        return current;
    }

    private VoxelShotMotion Spawn(Vector3 position, Quaternion rotation, float scaleMultiplier = 1f)
    {
        var template = GetTemplate();
        if (template.Go == null) return null;
        var go = VfxPool.Spawn(template.Go, position, rotation, 0f);
        if (go == null) return null;
        float scale = (bakedParent != null ? bakedParent.lossyScale.x : 1f) * visualScale * scaleMultiplier;
        var motion = go.GetComponent<VoxelShotMotion>();
        motion.Init(this, scale, template.ZMin, template.ZLen);
        return motion;
    }

    private ShotTemplate GetTemplate()
    {
        if (templateKey == null || baked == null || baked.Length == 0) return default;
        if (Templates.TryGetValue(templateKey, out var cached) && cached.Go != null) return cached;

        if (templateRoot == null)
        {
            var rootGo = new GameObject("~VoxelShotTemplates");
            rootGo.SetActive(false);
            templateRoot = rootGo.transform;
        }

        var go = new GameObject("VoxelShot_" + templateKey);
        go.transform.SetParent(templateRoot, false);
        for (int i = 0; i < baked.Length; i++)
        {
            if (baked[i] == null) continue;
            var clone = Instantiate(baked[i].gameObject, go.transform);
            clone.name = baked[i].name;
            clone.transform.localPosition = new Vector3(0f, 0f, -i * trailSpacing * Voxel);
            clone.transform.localRotation = Quaternion.identity;
            clone.transform.localScale = Vector3.one;
            foreach (var r in clone.GetComponentsInChildren<Renderer>(true))
            {
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                r.receiveShadows = false;
            }
        }
        go.AddComponent<VoxelShotMotion>();
        go.SetActive(false);

        float zMin = float.MaxValue, zMax = float.MinValue;
        foreach (var mf in go.GetComponentsInChildren<MeshFilter>(true))
        {
            if (mf.sharedMesh == null) continue;
            Bounds b = mf.sharedMesh.bounds;
            for (int c = 0; c < 8; c++)
            {
                Vector3 corner = b.center + Vector3.Scale(b.extents, new Vector3((c & 1) == 0 ? -1 : 1, (c & 2) == 0 ? -1 : 1, (c & 4) == 0 ? -1 : 1));
                float z = go.transform.InverseTransformPoint(mf.transform.TransformPoint(corner)).z;
                zMin = Mathf.Min(zMin, z);
                zMax = Mathf.Max(zMax, z);
            }
        }
        if (zMin > zMax) { zMin = 0f; zMax = 1f; }

        var template = new ShotTemplate { Go = go, ZMin = zMin, ZLen = zMax - zMin };
        Templates[templateKey] = template;
        return template;
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        Templates.Clear();
        templateRoot = null;
    }

    // ---------------------------------------------------------------- presets

    /// <summary>
    /// Values read from the Fire clips in Tools/EnemyStudio/src/models (turretsCore.js, turretsSpecial.js):
    /// release = first key where the clip's projectile becomes visible and leaves.
    /// </summary>
    public void ApplyPreset(TurretType type)
    {
        projectileNodes = new[] { "Projectile" };
        muzzleNode = "";
        headNode = "TurretHead";
        aimHead = true;
        continuous = false;
        bakedReturnTime = 0f;
        style = ShotStyle.Fly;
        visualScale = 1f;
        trailSpacing = 3f;
        stretchDuration = 0.25f;

        switch (type)
        {
            case TurretType.Basic: releaseTime = 0.05f; flightSpeed = 14f; break;
            case TurretType.Fire:
                releaseTime = 0.1f;
                projectileNodes = new[] { "Flame_1", "Flame_2", "Flame_3" };
                visualScale = 0.8f;
                flightSpeed = 20f;
                break;
            case TurretType.Tesla:
                releaseTime = 0.08f; aimHead = false; style = ShotStyle.Stretch; stretchDuration = 0.3f;
                break;
            case TurretType.Sniper: releaseTime = 0.04f; flightSpeed = 45f; break;
            case TurretType.Ballista: releaseTime = 0.28f; bakedReturnTime = 0.9f; flightSpeed = 26f; break;
            case TurretType.Mortar: releaseTime = 0.05f; style = ShotStyle.Arc; visualScale = 1.1f; break;
            case TurretType.RiftCannon: releaseTime = 0.3f; flightSpeed = 30f; visualScale = 1.3f; break;
            case TurretType.Purifier:
                releaseTime = 0.1f; continuous = true; muzzleNode = "Crystal"; aimHead = false;
                style = ShotStyle.Stretch; visualScale = 1.1f;
                break;
            case TurretType.Guillotine: releaseTime = 0.32f; aimHead = false; flightSpeed = 18f; visualScale = 1.4f; break;
            case TurretType.Reaper: releaseTime = 0.46f; flightSpeed = 24f; visualScale = 1.5f; break;
        }
    }
}
