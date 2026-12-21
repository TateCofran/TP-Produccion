#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Renders high-resolution 1920x1080 URP studio screenshots of the real 3D Mid-Poly
    /// enemy prefabs so their actual Unity meshes, materials, and outlines can be visually verified.
    /// </summary>
    public static class ToonMidPolyEnemyRenderer
    {
        private const string OutputDir = @"C:\Users\usuario\.gemini\antigravity\brain\bbdb5f3b-3a25-4bb6-8357-30ffe7c33b60";

        private struct LineupShot
        {
            public string FileName;
            public string[] PrefabPaths;
            public float YawDeg;
            public float PitchDeg;
            public float Padding;
        }

        [MenuItem("Shadow Realms/Toon Mid-Poly/Render 3D Enemy Studio Previews")]
        public static void RenderAllPreviews()
        {
            if (SystemInfo.graphicsDeviceType == GraphicsDeviceType.Null)
            {
                Debug.LogWarning("[ToonMidPoly-Render] Skipping 3D renders because Unity is running with -nographics (Null GPU).");
                return;
            }

            if (!Directory.Exists(OutputDir)) Directory.CreateDirectory(OutputDir);

            string previousScenePath = EditorSceneManager.GetActiveScene().path;
            var tempScene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            try
            {
                SetupStudioLighting();

                var shots = new[]
                {
                    new LineupShot
                    {
                        FileName = "render_3d_enemies_zone1.png",
                        PrefabPaths = new[]
                        {
                            "Assets/Prefabs/Enemies/DirectEnemy.prefab",
                            "Assets/Prefabs/Enemies/EnemyFastPrefab.prefab",
                            "Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab",
                            "Assets/Prefabs/Enemies/EnemyMiniBossPrefab.prefab",
                            "Assets/Prefabs/Enemies/EnemyBossPrefab.prefab"
                        },
                        YawDeg = 18f,
                        PitchDeg = 11f,
                        Padding = 1.07f
                    },
                    new LineupShot
                    {
                        FileName = "render_3d_enemies_zone2.png",
                        PrefabPaths = new[]
                        {
                            "Assets/Prefabs/Enemies/Zone2/DirectEnemy2.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyFastPrefab2.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyHeavyPrefab2.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab"
                        },
                        YawDeg = 18f,
                        PitchDeg = 11f,
                        Padding = 1.07f
                    },
                    new LineupShot
                    {
                        FileName = "render_3d_enemies_zone3.png",
                        PrefabPaths = new[]
                        {
                            "Assets/Prefabs/Enemies/Zone3/DirectEnemy3.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyFastPrefab3.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyHeavyPrefab3.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab"
                        },
                        YawDeg = 18f,
                        PitchDeg = 11f,
                        Padding = 1.07f
                    },
                    new LineupShot
                    {
                        FileName = "render_3d_enemies_bosses_closeup.png",
                        PrefabPaths = new[]
                        {
                            "Assets/Prefabs/Enemies/EnemyBossPrefab.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab",
                            "Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab",
                            "Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab"
                        },
                        YawDeg = 16f,
                        PitchDeg = 9f,
                        Padding = 1.05f
                    }
                };

                foreach (var shot in shots)
                {
                    RenderLineup(shot);
                }

                Debug.Log("[ToonMidPoly-Render] All 4 studio 3D enemy renders saved to: " + OutputDir);
            }
            finally
            {
                if (!string.IsNullOrEmpty(previousScenePath) && File.Exists(previousScenePath))
                {
                    EditorSceneManager.OpenScene(previousScenePath, OpenSceneMode.Single);
                }
            }
        }

        private static void SetupStudioLighting()
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.46f, 0.54f, 0.72f);
            RenderSettings.ambientEquatorColor = new Color(0.30f, 0.34f, 0.46f);
            RenderSettings.ambientGroundColor = new Color(0.16f, 0.18f, 0.26f);
            RenderSettings.fog = false;

            // Main warm studio Key Light (from camera-front-left-top so faces are clearly lit!)
            var keyGo = new GameObject("StudioKeyLight");
            var key = keyGo.AddComponent<Light>();
            key.type = LightType.Directional;
            key.color = new Color(1.0f, 0.96f, 0.89f);
            key.intensity = 1.45f;
            key.shadows = LightShadows.Soft;
            keyGo.transform.rotation = Quaternion.Euler(34f, 152f, 0f);

            // Cool Rim Light (from behind characters to pop silhouettes!)
            var rimGo = new GameObject("StudioRimLight");
            var rim = rimGo.AddComponent<Light>();
            rim.type = LightType.Directional;
            rim.color = new Color(0.62f, 0.82f, 1.0f);
            rim.intensity = 0.70f;
            rim.shadows = LightShadows.None;
            rimGo.transform.rotation = Quaternion.Euler(22f, -35f, 0f);

            // Soft Fill Light (from camera-front-right to soften shadow side)
            var fillGo = new GameObject("StudioFillLight");
            var fill = fillGo.AddComponent<Light>();
            fill.type = LightType.Directional;
            fill.color = new Color(0.75f, 0.82f, 0.96f);
            fill.intensity = 0.45f;
            fill.shadows = LightShadows.None;
            fillGo.transform.rotation = Quaternion.Euler(18f, -145f, 0f);
        }

        private static void RenderLineup(LineupShot shot)
        {
            var stage = new GameObject("Stage_" + shot.FileName);
            Material floorMat = CreateStudioMaterial(new Color(0.18f, 0.21f, 0.30f), new Color(0.11f, 0.13f, 0.20f));
            Material plinthMat = CreateStudioMaterial(new Color(0.26f, 0.30f, 0.42f), new Color(0.16f, 0.19f, 0.28f));

            try
            {
                var instances = new List<GameObject>();
                var widths = new List<float>();

                // 1. Instantiate all prefabs in the lineup & measure their real visual bounds
                for (int i = 0; i < shot.PrefabPaths.Length; i++)
                {
                    var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(shot.PrefabPaths[i]);
                    if (prefab == null)
                    {
                        Debug.LogWarning("[ToonMidPoly-Render] Missing prefab: " + shot.PrefabPaths[i]);
                        continue;
                    }

                    var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                    inst.transform.SetParent(stage.transform, false);
                    inst.transform.localPosition = Vector3.zero;
                    inst.transform.localRotation = Quaternion.Euler(0f, shot.YawDeg, 0f);

                    // Disable runtime Speed Aura particles/rings so the clean 3D mesh is unobstructed
                    var speedAura = inst.transform.Find("Speed Aura");
                    if (speedAura != null) speedAura.gameObject.SetActive(false);

                    Bounds b = ComputeMeshBounds(inst);
                    widths.Add(Mathf.Max(b.size.x, 1.05f));
                    instances.Add(inst);
                }

                if (instances.Count == 0) return;

                // 2. Arrange smoothly LEFT-to-RIGHT (camera looks down -Z, so +X is screen-left!)
                float gap = 0.44f;
                float totalSpan = 0f;
                for (int i = 0; i < widths.Count; i++)
                {
                    totalSpan += widths[i];
                    if (i < widths.Count - 1) totalSpan += gap;
                }

                float cursorX = totalSpan * 0.5f;
                Bounds combined = new Bounds(Vector3.zero, Vector3.zero);
                bool hasCombined = false;

                for (int i = 0; i < instances.Count; i++)
                {
                    float w = widths[i];
                    float centerX = cursorX - w * 0.5f;
                    cursorX -= (w + gap);

                    var inst = instances[i];
                    Bounds raw = ComputeMeshBounds(inst);
                    // Seat feet cleanly onto plinth top (y = 0.06)
                    float yShift = 0.06f - raw.min.y;
                    if (raw.min.y > 0.18f) yShift = 0.06f; // Preserve hover height for floating enemies!

                    inst.transform.position = new Vector3(centerX - raw.center.x, yShift, -raw.center.z);

                    // Subtle studio pedestal disc under each enemy
                    var plinth = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    plinth.transform.SetParent(stage.transform, false);
                    float plinthRadius = Mathf.Clamp(w * 0.55f, 0.45f, 1.05f);
                    plinth.transform.position = new Vector3(centerX, 0.03f, 0f);
                    plinth.transform.localScale = new Vector3(plinthRadius * 2f, 0.03f, plinthRadius * 2f);
                    plinth.GetComponent<MeshRenderer>().sharedMaterial = plinthMat;

                    Bounds finalB = ComputeMeshBounds(inst);
                    if (!hasCombined)
                    {
                        combined = finalB;
                        hasCombined = true;
                    }
                    else
                    {
                        combined.Encapsulate(finalB);
                    }
                }

                // Studio ground plane
                var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
                floor.transform.SetParent(stage.transform, false);
                floor.transform.position = Vector3.zero;
                floor.transform.localScale = new Vector3(12f, 1f, 12f);
                floor.GetComponent<MeshRenderer>().sharedMaterial = floorMat;

                // 3. Configure URP Studio Camera to frame combined bounds crisply
                var camGo = new GameObject("StudioCamera");
                camGo.transform.SetParent(stage.transform, false);
                var cam = camGo.AddComponent<Camera>();
                cam.clearFlags = CameraClearFlags.SolidColor;
                cam.backgroundColor = new Color(0.11f, 0.135f, 0.21f, 1f);
                cam.fieldOfView = 23f;
                cam.nearClipPlane = 0.1f;
                cam.farClipPlane = 120f;
                cam.allowHDR = true;
                cam.allowMSAA = true;

                var urpCam = camGo.GetComponent<UniversalAdditionalCameraData>();
                if (urpCam == null) urpCam = camGo.AddComponent<UniversalAdditionalCameraData>();
                urpCam.renderPostProcessing = false;
                urpCam.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;

                int width = 1920;
                int height = 1080;
                float aspect = (float)width / height;
                float vFovRad = cam.fieldOfView * Mathf.Deg2Rad;
                float hFovRad = 2f * Mathf.Atan(Mathf.Tan(vFovRad * 0.5f) * aspect);

                float halfW = combined.extents.x * shot.Padding;
                float halfH = (combined.extents.y + 0.12f) * shot.Padding;
                float distH = halfW / Mathf.Tan(hFovRad * 0.5f);
                float distV = halfH / Mathf.Tan(vFovRad * 0.5f);
                float dist = Mathf.Max(distH, distV) + combined.extents.z;

                float pitchRad = shot.PitchDeg * Mathf.Deg2Rad;
                Vector3 target = new Vector3(combined.center.x, combined.center.y + 0.04f, combined.center.z);
                Vector3 offset = new Vector3(0f, Mathf.Sin(pitchRad) * dist, Mathf.Cos(pitchRad) * dist);
                camGo.transform.position = target + offset;
                camGo.transform.LookAt(target, Vector3.up);

                // 4. Render to sRGB RenderTexture & save PNG
                var rt = new RenderTexture(width, height, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB)
                {
                    antiAliasing = 4
                };
                rt.Create();

                var prevActive = RenderTexture.active;
                try
                {
                    cam.targetTexture = rt;
                    cam.Render();

                    RenderTexture.active = rt;
                    var tex = new Texture2D(width, height, TextureFormat.RGB24, false, false);
                    tex.ReadPixels(new Rect(0, 0, width, height), 0, 0);
                    tex.Apply();

                    byte[] png = tex.EncodeToPNG();
                    string outPath = Path.Combine(OutputDir, shot.FileName);
                    File.WriteAllBytes(outPath, png);
                    UnityEngine.Object.DestroyImmediate(tex);

                    Debug.Log($"[ToonMidPoly-Render] Rendered {shot.FileName} ({width}x{height}, {instances.Count} enemies, dist={dist:F2})");
                }
                finally
                {
                    cam.targetTexture = null;
                    RenderTexture.active = prevActive;
                    rt.Release();
                    UnityEngine.Object.DestroyImmediate(rt);
                }
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(stage);
                if (floorMat != null) UnityEngine.Object.DestroyImmediate(floorMat);
                if (plinthMat != null) UnityEngine.Object.DestroyImmediate(plinthMat);
            }
        }

        private static Bounds ComputeMeshBounds(GameObject root)
        {
            var renderers = root.GetComponentsInChildren<MeshRenderer>(false);
            Bounds b = new Bounds(root.transform.position, Vector3.zero);
            bool any = false;
            foreach (var r in renderers)
            {
                if (!r.enabled) continue;
                if (!any)
                {
                    b = r.bounds;
                    any = true;
                }
                else
                {
                    b.Encapsulate(r.bounds);
                }
            }
            if (!any) b = new Bounds(root.transform.position + Vector3.up * 0.5f, Vector3.one);
            return b;
        }

        private static Material CreateStudioMaterial(Color baseCol, Color shadowCol)
        {
            Shader s = Shader.Find("Shadow Realms/Toon MidPoly") ?? Shader.Find("Universal Render Pipeline/Lit");
            var m = new Material(s);
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", baseCol);
            if (m.HasProperty("_ShadowColor")) m.SetColor("_ShadowColor", shadowCol);
            if (m.HasProperty("_OutlineWidth")) m.SetFloat("_OutlineWidth", 0f);
            if (m.HasProperty("_SpecularColor")) m.SetColor("_SpecularColor", new Color(1f, 1f, 1f, 0.08f));
            if (m.HasProperty("_RimColor")) m.SetColor("_RimColor", new Color(0.5f, 0.6f, 0.8f, 0.1f));
            return m;
        }
    }
}
#endif
