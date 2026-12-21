#if UNITY_EDITOR
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Generates expressive procedural AnimationClips (Walk, Attack, Ability, Die) and
    /// AnimatorControllers for each of the 5 Toon Mid-Poly enemy motion archetypes.
    /// Targets the standardized hierarchy under Visual_ToonMidPoly:
    /// BodyRoot, BodyRoot/Torso, BodyRoot/Head, BodyRoot/ArmL, BodyRoot/ArmR, BodyRoot/LegL, BodyRoot/LegR.
    /// </summary>
    public static class ToonMidPolyEnemyAnimatorBuilder
    {
        private const string AnimRoot = "Assets/Animations/ToonMidPoly";

        public static Dictionary<EnemyAnimArchetype, RuntimeAnimatorController> BuildAllControllers()
        {
            if (!Directory.Exists(AnimRoot)) Directory.CreateDirectory(AnimRoot);

            var result = new Dictionary<EnemyAnimArchetype, RuntimeAnimatorController>();
            foreach (EnemyAnimArchetype arch in System.Enum.GetValues(typeof(EnemyAnimArchetype)))
            {
                result[arch] = BuildArchetypeController(arch);
            }
            return result;
        }

        private static RuntimeAnimatorController BuildArchetypeController(EnemyAnimArchetype arch)
        {
            string dir = $"{AnimRoot}/{arch}";
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);

            var walkClip    = SaveClip($"{dir}/{arch}_Walk.anim",    CreateWalkClip(arch));
            var attackClip  = SaveClip($"{dir}/{arch}_Attack.anim",  CreateAttackClip(arch));
            var abilityClip = SaveClip($"{dir}/{arch}_Ability.anim", CreateAbilityClip(arch));
            var dieClip     = SaveClip($"{dir}/{arch}_Die.anim",     CreateDieClip(arch));

            string ctrlPath = $"{dir}/AC_Toon_{arch}.controller";
            var ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(ctrlPath);
            if (ctrl != null) AssetDatabase.DeleteAsset(ctrlPath);
            ctrl = AnimatorController.CreateAnimatorControllerAtPath(ctrlPath);

            ctrl.AddParameter("Attack", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Ability", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Die", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("IsDead", AnimatorControllerParameterType.Bool);
            ctrl.AddParameter("MoveSpeed", AnimatorControllerParameterType.Float);

            var sm = ctrl.layers[0].stateMachine;
            var walkState    = sm.AddState("Walk",    new Vector3(260,  40, 0));
            var attackState  = sm.AddState("Attack",  new Vector3(540, -60, 0));
            var abilityState = sm.AddState("Ability", new Vector3(540,  40, 0));
            var dieState     = sm.AddState("Die",     new Vector3(540, 140, 0));

            walkState.motion = walkClip;
            attackState.motion = attackClip;
            abilityState.motion = abilityClip;
            dieState.motion = dieClip;
            sm.defaultState = walkState;

            // AnyState -> Attack
            var tAtk = sm.AddAnyStateTransition(attackState);
            tAtk.AddCondition(AnimatorConditionMode.If, 0f, "Attack");
            tAtk.hasExitTime = false;
            tAtk.duration = 0.06f;
            tAtk.canTransitionToSelf = false;

            // Attack -> Walk (if not dead)
            var tAtkBack = attackState.AddTransition(walkState);
            tAtkBack.hasExitTime = true;
            tAtkBack.exitTime = 0.95f;
            tAtkBack.duration = 0.10f;

            // AnyState -> Ability
            var tAb = sm.AddAnyStateTransition(abilityState);
            tAb.AddCondition(AnimatorConditionMode.If, 0f, "Ability");
            tAb.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsDead");
            tAb.hasExitTime = false;
            tAb.duration = 0.08f;
            tAb.canTransitionToSelf = true;

            // Ability -> Walk
            var tAbBack = abilityState.AddTransition(walkState);
            tAbBack.hasExitTime = true;
            tAbBack.exitTime = 0.92f;
            tAbBack.duration = 0.12f;

            // AnyState -> Die
            var tDie = sm.AddAnyStateTransition(dieState);
            tDie.AddCondition(AnimatorConditionMode.If, 0f, "Die");
            tDie.hasExitTime = false;
            tDie.duration = 0.06f;
            tDie.canTransitionToSelf = false;

            EditorUtility.SetDirty(ctrl);
            return ctrl;
        }

        private static AnimationClip SaveClip(string path, AnimationClip clip)
        {
            var existing = AssetDatabase.LoadAssetAtPath<AnimationClip>(path);
            if (existing != null)
            {
                EditorUtility.CopySerialized(clip, existing);
                EditorUtility.SetDirty(existing);
                return existing;
            }
            AssetDatabase.CreateAsset(clip, path);
            return clip;
        }

        private static void SetLoop(AnimationClip clip, bool loop)
        {
            var settings = AnimationUtility.GetAnimationClipSettings(clip);
            settings.loopTime = loop;
            AnimationUtility.SetAnimationClipSettings(clip, settings);
        }

        private static void Curve(AnimationClip clip, string path, string prop, params (float t, float v)[] keys)
        {
            var kf = new Keyframe[keys.Length];
            for (int i = 0; i < keys.Length; i++) kf[i] = new Keyframe(keys[i].t, keys[i].v);
            var curve = new AnimationCurve(kf);
            for (int i = 0; i < kf.Length; i++) AnimationUtility.SetKeyLeftTangentMode(curve, i, AnimationUtility.TangentMode.Auto);
            clip.SetCurve(path, typeof(Transform), prop, curve);
        }

        // =====================================================================
        // 1. WALK / HOVER / FLAP CLIPS (LOOPING)
        // =====================================================================
        private static AnimationClip CreateWalkClip(EnemyAnimArchetype arch)
        {
            var c = new AnimationClip { name = $"{arch}_Walk" };
            SetLoop(c, true);

            if (arch == EnemyAnimArchetype.BipedLight)
            {
                float T = 0.56f;
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (T*0.25f, 0.07f), (T*0.5f, 0f), (T*0.75f, 0.07f), (T, 0f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.z", (0f, -5f), (T*0.5f, 5f), (T, -5f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 7f), (T*0.5f, 9f), (T, 7f));
                Curve(c, "BodyRoot/LegL", "localEulerAnglesRaw.x", (0f,  32f), (T*0.5f, -32f), (T,  32f));
                Curve(c, "BodyRoot/LegR", "localEulerAnglesRaw.x", (0f, -32f), (T*0.5f,  32f), (T, -32f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, -28f), (T*0.5f,  28f), (T, -28f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f,  24f), (T*0.5f, -20f), (T,  24f));
                Curve(c, "BodyRoot/Head", "localEulerAnglesRaw.y", (0f, -6f), (T*0.5f, 6f), (T, -6f));
            }
            else if (arch == EnemyAnimArchetype.BipedSprint)
            {
                float T = 0.36f;
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (T*0.25f, 0.11f), (T*0.5f, 0f), (T*0.75f, 0.11f), (T, 0f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 22f), (T*0.5f, 26f), (T, 22f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.z", (0f, -8f), (T*0.5f, 8f), (T, -8f));
                Curve(c, "BodyRoot/LegL", "localEulerAnglesRaw.x", (0f,  52f), (T*0.5f, -52f), (T,  52f));
                Curve(c, "BodyRoot/LegR", "localEulerAnglesRaw.x", (0f, -52f), (T*0.5f,  52f), (T, -52f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, -55f), (T*0.5f,  45f), (T, -55f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f,  45f), (T*0.5f, -55f), (T,  45f));
                Curve(c, "BodyRoot/Head", "localEulerAnglesRaw.x", (0f, -15f), (T*0.5f, -12f), (T, -15f));
            }
            else if (arch == EnemyAnimArchetype.BipedHeavy)
            {
                float T = 0.90f;
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (T*0.25f, 0.06f), (T*0.5f, 0f), (T*0.75f, 0.06f), (T, 0f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.z", (0f, -7f), (T*0.5f, 7f), (T, -7f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.y", (0f, -6f), (T*0.5f, 6f), (T, -6f));
                Curve(c, "BodyRoot/LegL", "localEulerAnglesRaw.x", (0f,  24f), (T*0.5f, -24f), (T,  24f));
                Curve(c, "BodyRoot/LegR", "localEulerAnglesRaw.x", (0f, -24f), (T*0.5f,  24f), (T, -24f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, -18f), (T*0.5f,  18f), (T, -18f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f,  16f), (T*0.5f, -16f), (T,  16f));
            }
            else if (arch == EnemyAnimArchetype.FloatingLich)
            {
                float T = 1.10f;
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0.00f), (T*0.5f, 0.16f), (T, 0.00f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 6f), (T*0.5f, 11f), (T, 6f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.z", (0f, -4f), (T*0.5f, 4f), (T, -4f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.z", (0f, -8f), (T*0.5f, 12f), (T, -8f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.z", (0f,  8f), (T*0.5f, -12f), (T, 8f));
                Curve(c, "BodyRoot/Head", "localEulerAnglesRaw.x", (0f, -4f), (T*0.5f, 6f), (T, -4f));
            }
            else // WingedAbyssal
            {
                float T = 0.64f;
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0.00f), (T*0.5f, 0.18f), (T, 0.00f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 8f), (T*0.5f, 3f), (T, 8f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.y", (0f, -26f), (T*0.5f,  34f), (T, -26f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.z", (0f,  18f), (T*0.5f, -22f), (T,  18f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.y", (0f,  26f), (T*0.5f, -34f), (T,  26f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.z", (0f, -18f), (T*0.5f,  22f), (T, -18f));
                Curve(c, "BodyRoot/LegL", "localEulerAnglesRaw.y", (0f, -18f), (T*0.5f,  24f), (T, -18f));
                Curve(c, "BodyRoot/LegR", "localEulerAnglesRaw.y", (0f,  18f), (T*0.5f, -24f), (T,  18f));
                Curve(c, "BodyRoot/Head", "localEulerAnglesRaw.y", (0f, 0f), (T, 360f)); // Halo slow spin
            }

            return c;
        }

        // =====================================================================
        // 2. ATTACK / CORE STRIKE CLIPS (0.42s)
        // =====================================================================
        private static AnimationClip CreateAttackClip(EnemyAnimArchetype arch)
        {
            var c = new AnimationClip { name = $"{arch}_Attack" };
            SetLoop(c, false);

            if (arch == EnemyAnimArchetype.WingedAbyssal || arch == EnemyAnimArchetype.FloatingLich)
            {
                // Dramatic pull-back then forward diving strike!
                Curve(c, "BodyRoot", "localPosition.z", (0f, 0f), (0.14f, -0.22f), (0.28f, 0.42f), (0.42f, 0.10f));
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (0.14f,  0.22f), (0.28f, -0.08f), (0.42f, 0f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 0f), (0.14f, -22f), (0.28f, 38f), (0.42f, 8f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.y", (0f, 0f), (0.14f, -45f), (0.28f, 50f), (0.42f, 0f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.y", (0f, 0f), (0.14f,  45f), (0.28f, -50f), (0.42f, 0f));
            }
            else
            {
                // Wind-up overhead slash / lunge strike toward the Core!
                Curve(c, "BodyRoot", "localPosition.z", (0f, 0f), (0.14f, -0.14f), (0.26f, 0.34f), (0.42f, 0.06f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 0f), (0.14f, -18f), (0.26f, 30f), (0.42f, 6f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.y", (0f, 0f), (0.14f, 24f), (0.26f, -22f), (0.42f, 0f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f, 0f), (0.14f, -115f), (0.26f, 65f), (0.42f, 10f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, 0f), (0.14f, -35f), (0.26f, -65f), (0.42f, 0f));
            }
            return c;
        }

        // =====================================================================
        // 3. ABILITY CAST / ROAR CLIPS (0.58s)
        // =====================================================================
        private static AnimationClip CreateAbilityClip(EnemyAnimArchetype arch)
        {
            var c = new AnimationClip { name = $"{arch}_Ability" };
            SetLoop(c, false);

            // Universal punchy Toon squash-and-stretch swell + arms/wings flared wide!
            Curve(c, "BodyRoot", "localScale.x", (0f, 1f), (0.14f, 1.14f), (0.34f, 1.18f), (0.58f, 1f));
            Curve(c, "BodyRoot", "localScale.y", (0f, 1f), (0.14f, 0.90f), (0.34f, 1.18f), (0.58f, 1f));
            Curve(c, "BodyRoot", "localScale.z", (0f, 1f), (0.14f, 1.14f), (0.34f, 1.18f), (0.58f, 1f));
            Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (0.14f, 0f), (0.32f, 0.24f), (0.58f, 0f));

            if (arch == EnemyAnimArchetype.WingedAbyssal)
            {
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.z", (0f, 0f), (0.28f, -45f), (0.58f, 0f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.z", (0f, 0f), (0.28f,  45f), (0.58f, 0f));
                Curve(c, "BodyRoot/LegL", "localEulerAnglesRaw.z", (0f, 0f), (0.28f, -35f), (0.58f, 0f));
                Curve(c, "BodyRoot/LegR", "localEulerAnglesRaw.z", (0f, 0f), (0.28f,  35f), (0.58f, 0f));
            }
            else
            {
                Curve(c, "BodyRoot/Head", "localEulerAnglesRaw.x", (0f, 0f), (0.26f, -26f), (0.58f, 0f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, 0f), (0.26f, -125f), (0.58f, 0f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f, 0f), (0.26f, -125f), (0.58f, 0f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.z", (0f, 0f), (0.26f, -28f), (0.58f, 0f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.z", (0f, 0f), (0.26f,  28f), (0.58f, 0f));
            }
            return c;
        }

        // =====================================================================
        // 4. DEATH COLLAPSE / SPIRAL CLIPS (0.62s)
        // =====================================================================
        private static AnimationClip CreateDieClip(EnemyAnimArchetype arch)
        {
            var c = new AnimationClip { name = $"{arch}_Die" };
            SetLoop(c, false);

            if (arch == EnemyAnimArchetype.WingedAbyssal || arch == EnemyAnimArchetype.FloatingLich)
            {
                // Erratic spin-down spiral + squash shrink pop!
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (0.14f, 0.18f), (0.48f, -0.42f), (0.62f, -0.50f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.y", (0f, 0f), (0.52f, 340f), (0.62f, 360f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 0f), (0.45f, 65f), (0.62f, 82f));
                Curve(c, "BodyRoot", "localScale.x", (0f, 1f), (0.38f, 1.05f), (0.62f, 0.05f));
                Curve(c, "BodyRoot", "localScale.y", (0f, 1f), (0.38f, 0.90f), (0.62f, 0.05f));
                Curve(c, "BodyRoot", "localScale.z", (0f, 1f), (0.38f, 1.05f), (0.62f, 0.05f));
            }
            else
            {
                // Dramatic stagger backward + topple collapse + toon squash shrink!
                Curve(c, "BodyRoot", "localPosition.y", (0f, 0f), (0.14f, 0.14f), (0.42f, -0.18f), (0.62f, -0.28f));
                Curve(c, "BodyRoot", "localPosition.z", (0f, 0f), (0.16f, -0.18f), (0.46f, -0.32f), (0.62f, -0.36f));
                Curve(c, "BodyRoot", "localEulerAnglesRaw.x", (0f, 0f), (0.16f, -24f), (0.46f, -88f), (0.62f, -92f));
                Curve(c, "BodyRoot/ArmL", "localEulerAnglesRaw.x", (0f, 0f), (0.20f, -95f), (0.55f, -35f));
                Curve(c, "BodyRoot/ArmR", "localEulerAnglesRaw.x", (0f, 0f), (0.20f, -110f), (0.55f, -40f));
                Curve(c, "BodyRoot", "localScale.x", (0f, 1f), (0.44f, 1.05f), (0.62f, 0.08f));
                Curve(c, "BodyRoot", "localScale.y", (0f, 1f), (0.44f, 0.95f), (0.62f, 0.08f));
                Curve(c, "BodyRoot", "localScale.z", (0f, 1f), (0.44f, 1.05f), (0.62f, 0.08f));
            }
            return c;
        }
    }
}
#endif
