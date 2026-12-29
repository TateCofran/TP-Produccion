using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
[RequireComponent(typeof(Enemy))]
public class EnemyPhaseVisual : MonoBehaviour
{
    [Tooltip("Optional. Material used while the enemy cannot be damaged in the current world. When empty, the one of FeedbackSettings in the color of its realm.")]
    [SerializeField] private Material phasedMaterial;
    [Tooltip("Renderers to swap. If empty, all mesh renderers in children are used.")]
    [SerializeField] private Renderer[] renderers;
    [Tooltip("Objects hidden while phased (for example an outline or a shadow blob).")]
    [SerializeField] private GameObject[] hideWhilePhased;

    private static readonly Dictionary<WorldAffinity, Material> ghosts = new();

    private Enemy enemy;
    private Material[][] originalMaterials;
    private Material[][] phasedMaterials;
    private bool phased;

    private void Awake()
    {
        enemy = GetComponent<Enemy>();
        if (phasedMaterial == null && enemy.Data != null) phasedMaterial = Ghost(enemy.Data.vulnerableIn);

        if (renderers == null || renderers.Length == 0)
        {
            var found = new List<Renderer>();
            foreach (var r in GetComponentsInChildren<Renderer>(true))
            {
                if (r is MeshRenderer || r is SkinnedMeshRenderer)
                    found.Add(r);
            }
            renderers = found.ToArray();
        }

        originalMaterials = new Material[renderers.Length][];
        phasedMaterials = new Material[renderers.Length][];
        for (int i = 0; i < renderers.Length; i++)
        {
            if (renderers[i] == null) continue;
            EmissiveMaterials.Prepare(renderers[i]); // the same ones HitFlash uses
            originalMaterials[i] = renderers[i].sharedMaterials;

            var ghost = new Material[originalMaterials[i].Length];
            for (int m = 0; m < ghost.Length; m++) ghost[m] = phasedMaterial;
            phasedMaterials[i] = ghost;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() => ghosts.Clear();

    private static Material Ghost(WorldAffinity realm)
    {
        if (ghosts.TryGetValue(realm, out var ghost) && ghost != null) return ghost;
        var source = FeedbackSettings.Current.phasedMaterial;
        if (source == null) return null;
        var color = EffectPaletteSO.Current.Realm(realm);
        ghost = new Material(source) { name = $"{source.name} ({realm})", hideFlags = HideFlags.DontSave };
        ghost.SetColor("_BaseColor", Color.Lerp(color, Color.black, 0.45f));
        ghost.SetColor("_FresnelColor", color);
        return ghosts[realm] = ghost;
    }

    private void OnEnable()
    {
        WorldState.OnWorldChanged += HandleWorldChanged;
        Refresh();
    }

    private void OnDisable()
    {
        WorldState.OnWorldChanged -= HandleWorldChanged;
        SetPhased(false);
    }

    private void HandleWorldChanged(ShiftingWorldMechanic.World world) => Refresh();

    private void Update()
    {
        if (enemy != null && phased == enemy.IsInRealm()) Refresh();
    }

    public void Refresh()
    {
        if (enemy == null || enemy.Dissolve != null && enemy.Dissolve.Playing) return;
        SetPhased(!enemy.IsInRealm());
    }

    private void SetPhased(bool value)
    {
        if (phased == value) return;
        phased = value;

        if (phasedMaterial != null)
        {
            for (int i = 0; i < renderers.Length; i++)
            {
                if (renderers[i] == null) continue;
                renderers[i].sharedMaterials = value ? phasedMaterials[i] : originalMaterials[i];
            }
        }

        if (hideWhilePhased != null)
        {
            for (int i = 0; i < hideWhilePhased.Length; i++)
            {
                if (hideWhilePhased[i] != null)
                    hideWhilePhased[i].SetActive(!value);
            }
        }
    }
}
