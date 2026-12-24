using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// One copy with emission per material, shared by everything that flashes. renderer.materials makes a copy
/// per object, and with hundreds of objects none of them can be drawn together.
/// </summary>
public static class EmissiveMaterials
{
    public static readonly int ColorId = Shader.PropertyToID("_EmissionColor");

    private static readonly Dictionary<Material, Material> copies = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() => copies.Clear();

    public static Material Of(Material m)
    {
        if (m == null || !m.HasProperty(ColorId) || m.IsKeywordEnabled("_EMISSION")) return m;
        if (copies.TryGetValue(m, out var copy) && copy != null) return copy;
        copy = new Material(m) { name = m.name + " (Emissive)", hideFlags = HideFlags.DontSave, globalIlluminationFlags = MaterialGlobalIlluminationFlags.None };
        copy.EnableKeyword("_EMISSION");
        copy.SetColor(ColorId, Color.black);
        copies[m] = copy;
        return copy;
    }

    /// <summary>False when the renderer has nothing that can glow.</summary>
    public static bool Prepare(Renderer r)
    {
        if (r == null || r is ParticleSystemRenderer || r is LineRenderer || r is TrailRenderer || r is SpriteRenderer) return false;
        var mats = r.sharedMaterials;
        bool any = false, changed = false;
        for (int i = 0; i < mats.Length; i++)
        {
            var glowing = Of(mats[i]);
            changed |= glowing != mats[i];
            any |= glowing != null && glowing.HasProperty(ColorId);
            mats[i] = glowing;
        }
        if (changed) r.sharedMaterials = mats;
        return any;
    }
}
