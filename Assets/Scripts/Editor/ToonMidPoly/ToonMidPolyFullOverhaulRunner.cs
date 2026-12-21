#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    public static class ToonMidPolyFullOverhaulRunner
    {
        [MenuItem("Shadow Realms/Toon Mid-Poly/Run Full Overhaul (Enemies + VFX + Fog + Showcase)")]
        public static void RunInteractive()
        {
            RunAll();
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[ToonMidPoly-ALL] FULL OVERHAUL SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[ToonMidPoly-ALL] FULL OVERHAUL FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        private static void RunAll()
        {
            Debug.Log("[ToonMidPoly-ALL] === STEP 1: 15 Articulated High-Detail Mid-Poly Enemies + 20 Animations ===");
            ToonMidPolyEnemyInstaller.RunAll();

            Debug.Log("[ToonMidPoly-ALL] === STEP 2: Enemy VFX + Dynamic Dual-World Fog of War ===");
            ToonMidPolyVfxAndFogInstaller.RunAll();

            Debug.Log("[ToonMidPoly-ALL] === STEP 3: Rebuild ToonMidPolyShowcase.unity ===");
            ToonMidPolyPhase2AndShowcaseInstaller.RebuildShowcaseOnly();

            Debug.Log("[ToonMidPoly-ALL] === STEP 4: Render 3D Studio Previews of all 15 Enemies ===");
            ToonMidPolyEnemyRenderer.RenderAllPreviews();
        }
    }
}
#endif
