#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Procedural Mid-Poly 3D geometry builder that exports clean, smooth-beveled,
    /// multi-material Wavefront .obj files compatible with Unity's ModelImporter.
    /// Always formats floats with CultureInfo.InvariantCulture.
    /// </summary>
    public sealed class MidPolyObjBuilder
    {
        private readonly List<Vector3> _verts = new List<Vector3>();
        private readonly List<Vector2> _uvs = new List<Vector2>();
        private readonly Dictionary<string, List<(int a, int b, int c, int ua, int ub, int uc)>> _groups
            = new Dictionary<string, List<(int, int, int, int, int, int)>>();
        private readonly List<string> _groupOrder = new List<string>();
        public IReadOnlyList<string> MaterialOrder => _groupOrder;

        private List<(int a, int b, int c, int ua, int ub, int uc)> GetGroup(string matName)
        {
            if (!_groups.TryGetValue(matName, out var list))
            {
                list = new List<(int, int, int, int, int, int)>();
                _groups[matName] = list;
                _groupOrder.Add(matName);
            }
            return list;
        }

        private int AddVert(Vector3 p)
        {
            _verts.Add(p);
            return _verts.Count; // 1-based for OBJ
        }

        private int AddUV(Vector2 uv)
        {
            _uvs.Add(uv);
            return _uvs.Count; // 1-based for OBJ
        }

        private void AddTri(string mat, int a, int b, int c, int ua, int ub, int uc)
        {
            GetGroup(mat).Add((a, b, c, ua, ub, uc));
        }

        private void AddQuad(string mat, int a, int b, int c, int d, int ua, int ub, int uc, int ud)
        {
            var g = GetGroup(mat);
            g.Add((a, b, c, ua, ub, uc));
            g.Add((a, c, d, ua, uc, ud));
        }

        /// <summary>
        /// Adds a smooth rounded-bevel Mid-Poly box by mapping a subdivided cube onto
        /// a super-rounded chamfer box. Produces soft bevel shoulders that catch Toon rim lights.
        /// </summary>
        public void AddBeveledBox(
            string mat,
            Vector3 center,
            Vector3 size,
            float bevel = 0.045f,
            int segments = 3,
            Quaternion? rotation = null)
        {
            Quaternion rot = rotation ?? Quaternion.identity;
            Vector3 half = size * 0.5f;
            float b = Mathf.Clamp(bevel, 0.002f, Mathf.Min(half.x, Mathf.Min(half.y, half.z)) * 0.85f);
            Vector3 inner = new Vector3(
                Mathf.Max(0.001f, half.x - b),
                Mathf.Max(0.001f, half.y - b),
                Mathf.Max(0.001f, half.z - b));

            // 6 faces of a subdivided grid projected onto rounded box surface
            Vector3[] normals =
            {
                Vector3.right, Vector3.left,
                Vector3.up, Vector3.down,
                Vector3.forward, Vector3.back
            };
            Vector3[] tangents =
            {
                Vector3.back, Vector3.forward,
                Vector3.right, Vector3.right,
                Vector3.right, Vector3.left
            };

            int n = Mathf.Max(2, segments);
            for (int f = 0; f < 6; f++)
            {
                Vector3 fn = normals[f];
                Vector3 ft = tangents[f];
                Vector3 fb = Vector3.Cross(fn, ft);

                int[,] vIdx = new int[n + 1, n + 1];
                int[,] uvIdx = new int[n + 1, n + 1];

                for (int iy = 0; iy <= n; iy++)
                {
                    float ty = iy / (float)n;
                    float sy = ty * 2f - 1f;
                    for (int ix = 0; ix <= n; ix++)
                    {
                        float tx = ix / (float)n;
                        float sx = tx * 2f - 1f;

                        // Non-uniform spacing puts vertices closer to bevel edges
                        float ux = MapBevelCoord(sx);
                        float uy = MapBevelCoord(sy);

                        Vector3 cubeP = fn + ft * ux + fb * uy;
                        Vector3 scaled = new Vector3(cubeP.x * half.x, cubeP.y * half.y, cubeP.z * half.z);
                        Vector3 clamped = new Vector3(
                            Mathf.Clamp(scaled.x, -inner.x, inner.x),
                            Mathf.Clamp(scaled.y, -inner.y, inner.y),
                            Mathf.Clamp(scaled.z, -inner.z, inner.z));

                        Vector3 delta = scaled - clamped;
                        Vector3 dir = delta.sqrMagnitude > 1e-8f ? delta.normalized : fn;
                        Vector3 localP = clamped + dir * b;

                        vIdx[ix, iy] = AddVert(center + rot * localP);
                        uvIdx[ix, iy] = AddUV(new Vector2(tx, ty));
                    }
                }

                for (int iy = 0; iy < n; iy++)
                {
                    for (int ix = 0; ix < n; ix++)
                    {
                        AddQuad(mat,
                            vIdx[ix, iy], vIdx[ix + 1, iy], vIdx[ix + 1, iy + 1], vIdx[ix, iy + 1],
                            uvIdx[ix, iy], uvIdx[ix + 1, iy], uvIdx[ix + 1, iy + 1], uvIdx[ix, iy + 1]);
                    }
                }
            }
        }

        private static float MapBevelCoord(float s)
        {
            // Slightly concentrates grid lines near +/-1 for crisp rounded bevels
            float a = Mathf.Abs(s);
            float mapped = Mathf.Pow(a, 0.72f);
            return Mathf.Sign(s) * mapped;
        }

        /// <summary>
        /// Adds a smooth revolved Mid-Poly solid from a 2D (radius, y) profile.
        /// Profile should go from bottom to top. Caps top and bottom automatically if radius > 0.
        /// </summary>
        public void AddLathe(
            string mat,
            Vector3 center,
            (float r, float y)[] profile,
            int radialSegments = 16,
            bool capBottom = true,
            bool capTop = true,
            Quaternion? rotation = null,
            float angleOffsetRad = 0f)
        {
            if (profile == null || profile.Length < 2) return;
            Quaternion rot = rotation ?? Quaternion.identity;
            int rings = profile.Length;
            int segs = Mathf.Max(3, radialSegments);

            int[,] vIdx = new int[rings, segs + 1];
            int[,] uvIdx = new int[rings, segs + 1];

            for (int r = 0; r < rings; r++)
            {
                float rad = Mathf.Max(0f, profile[r].r);
                float y = profile[r].y;
                float v = r / (float)(rings - 1);

                for (int s = 0; s <= segs; s++)
                {
                    float u = s / (float)segs;
                    float ang = u * Mathf.PI * 2f + angleOffsetRad;
                    Vector3 p = new Vector3(Mathf.Cos(ang) * rad, y, Mathf.Sin(ang) * rad);
                    vIdx[r, s] = AddVert(center + rot * p);
                    uvIdx[r, s] = AddUV(new Vector2(u, v));
                }
            }

            for (int r = 0; r < rings - 1; r++)
            {
                for (int s = 0; s < segs; s++)
                {
                    // Winding: outward normal for CCW around +Y (cos, sin)
                    AddQuad(mat,
                        vIdx[r, s], vIdx[r + 1, s], vIdx[r + 1, s + 1], vIdx[r, s + 1],
                        uvIdx[r, s], uvIdx[r + 1, s], uvIdx[r + 1, s + 1], uvIdx[r, s + 1]);
                }
            }

            if (capBottom && profile[0].r > 0.0005f)
            {
                int cV = AddVert(center + rot * new Vector3(0f, profile[0].y, 0f));
                int cUV = AddUV(new Vector2(0.5f, 0.5f));
                for (int s = 0; s < segs; s++)
                {
                    AddTri(mat, cV, vIdx[0, s], vIdx[0, s + 1], cUV, uvIdx[0, s], uvIdx[0, s + 1]);
                }
            }

            if (capTop && profile[rings - 1].r > 0.0005f)
            {
                int cV = AddVert(center + rot * new Vector3(0f, profile[rings - 1].y, 0f));
                int cUV = AddUV(new Vector2(0.5f, 0.5f));
                for (int s = 0; s < segs; s++)
                {
                    AddTri(mat, cV, vIdx[rings - 1, s + 1], vIdx[rings - 1, s], cUV, uvIdx[rings - 1, s + 1], uvIdx[rings - 1, s]);
                }
            }
        }

        /// <summary>
        /// Adds a smooth swept tube along a 3D spine with variable radius (ideal for curved horns,
        /// pipe elbows, bramble vines, and stone arches).
        /// </summary>
        public void AddSweepTube(
            string mat,
            Vector3[] points,
            float[] radii,
            int radialSegments = 10,
            bool capStart = true,
            bool capEnd = true)
        {
            if (points == null || points.Length < 2) return;
            int count = points.Length;
            int segs = Mathf.Max(3, radialSegments);

            int[,] vIdx = new int[count, segs + 1];
            int[,] uvIdx = new int[count, segs + 1];

            Vector3 prevUp = Vector3.up;
            for (int i = 0; i < count; i++)
            {
                Vector3 tangent;
                if (i == 0) tangent = (points[1] - points[0]).normalized;
                else if (i == count - 1) tangent = (points[i] - points[i - 1]).normalized;
                else tangent = (points[i + 1] - points[i - 1]).normalized;

                if (tangent.sqrMagnitude < 1e-6f) tangent = Vector3.up;
                if (Mathf.Abs(Vector3.Dot(tangent, prevUp)) > 0.96f)
                    prevUp = Mathf.Abs(tangent.x) < 0.8f ? Vector3.right : Vector3.forward;

                Vector3 right = Vector3.Cross(prevUp, tangent).normalized;
                Vector3 up = Vector3.Cross(tangent, right).normalized;
                prevUp = up;

                float rad = radii != null && i < radii.Length ? radii[i] : 0.05f;
                float v = i / (float)(count - 1);

                for (int s = 0; s <= segs; s++)
                {
                    float u = s / (float)segs;
                    float ang = u * Mathf.PI * 2f;
                    Vector3 offset = (right * Mathf.Cos(ang) + up * Mathf.Sin(ang)) * rad;
                    vIdx[i, s] = AddVert(points[i] + offset);
                    uvIdx[i, s] = AddUV(new Vector2(u, v));
                }
            }

            for (int i = 0; i < count - 1; i++)
            {
                for (int s = 0; s < segs; s++)
                {
                    AddQuad(mat,
                        vIdx[i, s], vIdx[i, s + 1], vIdx[i + 1, s + 1], vIdx[i + 1, s],
                        uvIdx[i, s], uvIdx[i, s + 1], uvIdx[i + 1, s + 1], uvIdx[i + 1, s]);
                }
            }

            if (capStart && radii[0] > 0.0005f)
            {
                int cV = AddVert(points[0]);
                int cUV = AddUV(new Vector2(0.5f, 0.5f));
                for (int s = 0; s < segs; s++)
                    AddTri(mat, cV, vIdx[0, s + 1], vIdx[0, s], cUV, uvIdx[0, s + 1], uvIdx[0, s]);
            }

            if (capEnd && radii[count - 1] > 0.0005f)
            {
                int cV = AddVert(points[count - 1]);
                int cUV = AddUV(new Vector2(0.5f, 0.5f));
                for (int s = 0; s < segs; s++)
                    AddTri(mat, cV, vIdx[count - 1, s], vIdx[count - 1, s + 1], cUV, uvIdx[count - 1, s], uvIdx[count - 1, s + 1]);
            }
        }

        /// <summary>
        /// Adds a stylized Mid-Poly crystal (single-tip or double-tip prism with beveled shoulders).
        /// </summary>
        public void AddCrystal(
            string mat,
            Vector3 basePos,
            float radius,
            float height,
            int sides = 6,
            bool doubleEnded = false,
            Quaternion? rotation = null)
        {
            (float r, float y)[] profile;
            if (doubleEnded)
            {
                float hh = height * 0.5f;
                profile = new[]
                {
                    (0.001f, -hh),
                    (radius * 0.72f, -hh * 0.42f),
                    (radius, -hh * 0.12f),
                    (radius, hh * 0.12f),
                    (radius * 0.72f, hh * 0.42f),
                    (0.001f, hh)
                };
            }
            else
            {
                profile = new[]
                {
                    (radius * 0.85f, 0f),
                    (radius, height * 0.18f),
                    (radius * 0.92f, height * 0.68f),
                    (radius * 0.45f, height * 0.88f),
                    (0.001f, height)
                };
            }

            AddLathe(mat, basePos, profile, sides, !doubleEnded, false, rotation);
        }

        /// <summary>
        /// Adds a subdivided icosphere (smooth organic puffs, moss cushions, pebbles, bubbles, shield dome).
        /// </summary>
        public void AddIcosphere(
            string mat,
            Vector3 center,
            Vector3 scale,
            int subdivisions = 2,
            Quaternion? rotation = null,
            float lumpNoise = 0f,
            int seed = 1)
        {
            Quaternion rot = rotation ?? Quaternion.identity;
            float t = (1f + Mathf.Sqrt(5f)) * 0.5f;

            var pts = new List<Vector3>
            {
                new Vector3(-1,  t,  0).normalized, new Vector3( 1,  t,  0).normalized,
                new Vector3(-1, -t,  0).normalized, new Vector3( 1, -t,  0).normalized,
                new Vector3( 0, -1,  t).normalized, new Vector3( 0,  1,  t).normalized,
                new Vector3( 0, -1, -t).normalized, new Vector3( 0,  1, -t).normalized,
                new Vector3( t,  0, -1).normalized, new Vector3( t,  0,  1).normalized,
                new Vector3(-t,  0, -1).normalized, new Vector3(-t,  0,  1).normalized
            };

            var tris = new List<(int a, int b, int c)>
            {
                (0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),
                (1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),
                (3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),
                (4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)
            };

            var cache = new Dictionary<long, int>();
            int GetMid(int i1, int i2)
            {
                long key = i1 < i2 ? ((long)i1 << 32) + i2 : ((long)i2 << 32) + i1;
                if (cache.TryGetValue(key, out int idx)) return idx;
                Vector3 mid = ((pts[i1] + pts[i2]) * 0.5f).normalized;
                idx = pts.Count;
                pts.Add(mid);
                cache[key] = idx;
                return idx;
            }

            for (int s = 0; s < subdivisions; s++)
            {
                var next = new List<(int, int, int)>(tris.Count * 4);
                foreach (var tri in tris)
                {
                    int ab = GetMid(tri.a, tri.b);
                    int bc = GetMid(tri.b, tri.c);
                    int ca = GetMid(tri.c, tri.a);
                    next.Add((tri.a, ab, ca));
                    next.Add((tri.b, bc, ab));
                    next.Add((tri.c, ca, bc));
                    next.Add((ab, bc, ca));
                }
                tris = next;
            }

            int[] vIdx = new int[pts.Count];
            int[] uvIdx = new int[pts.Count];
            for (int i = 0; i < pts.Count; i++)
            {
                Vector3 dir = pts[i];
                float disp = 1f;
                if (lumpNoise > 0f)
                {
                    float n = Mathf.Sin(dir.x * 3.7f + seed) * Mathf.Cos(dir.y * 4.1f - seed * 0.7f) * Mathf.Sin(dir.z * 3.3f + seed * 1.3f);
                    disp += n * lumpNoise;
                }
                Vector3 local = new Vector3(dir.x * scale.x * disp, dir.y * scale.y * disp, dir.z * scale.z * disp);
                vIdx[i] = AddVert(center + rot * local);

                float u = 0.5f + Mathf.Atan2(dir.z, dir.x) / (2f * Mathf.PI);
                float v = 0.5f - Mathf.Asin(Mathf.Clamp(dir.y, -1f, 1f)) / Mathf.PI;
                uvIdx[i] = AddUV(new Vector2(u, v));
            }

            foreach (var tri in tris)
            {
                // Ensure outward winding in right-handed OBJ space
                Vector3 p0 = _verts[vIdx[tri.a] - 1] - center;
                Vector3 p1 = _verts[vIdx[tri.b] - 1] - center;
                Vector3 p2 = _verts[vIdx[tri.c] - 1] - center;
                Vector3 faceN = Vector3.Cross(p1 - p0, p2 - p0);
                Vector3 radial = (p0 + p1 + p2);
                if (Vector3.Dot(faceN, radial) >= 0f)
                    AddTri(mat, vIdx[tri.a], vIdx[tri.b], vIdx[tri.c], uvIdx[tri.a], uvIdx[tri.b], uvIdx[tri.c]);
                else
                    AddTri(mat, vIdx[tri.a], vIdx[tri.c], vIdx[tri.b], uvIdx[tri.a], uvIdx[tri.c], uvIdx[tri.b]);
            }
        }

        /// <summary>
        /// Adds a UV-mapped flat circular disc facing +Z (ideal for Portal Vortex).
        /// </summary>
        public void AddDiscZ(string mat, Vector3 center, float radiusX, float radiusY, int segments = 24)
        {
            int cV = AddVert(center);
            int cUV = AddUV(new Vector2(0.5f, 0.5f));
            int[] ringV = new int[segments + 1];
            int[] ringUV = new int[segments + 1];

            for (int i = 0; i <= segments; i++)
            {
                float ang = (i / (float)segments) * Mathf.PI * 2f;
                float cx = Mathf.Cos(ang);
                float sy = Mathf.Sin(ang);
                ringV[i] = AddVert(center + new Vector3(cx * radiusX, sy * radiusY, 0f));
                ringUV[i] = AddUV(new Vector2(0.5f + cx * 0.5f, 0.5f + sy * 0.5f));
            }

            for (int i = 0; i < segments; i++)
            {
                AddTri(mat, cV, ringV[i], ringV[i + 1], cUV, ringUV[i], ringUV[i + 1]);
            }
        }

        /// <summary>
        /// Adds a smooth 3D Torus ring around the Y axis (ideal for halos, belt rings,
        /// hat ribbons, armor collars, bracer rims, eye lids, and crown bands).
        /// </summary>
        public void AddTorus(
            string mat,
            Vector3 center,
            float majorRadius,
            float minorRadius,
            int majorSegments = 24,
            int minorSegments = 12,
            Quaternion? rotation = null)
        {
            Quaternion rot = rotation ?? Quaternion.identity;
            int maj = Mathf.Max(6, majorSegments);
            int min = Mathf.Max(5, minorSegments);

            int[,] vIdx = new int[maj + 1, min + 1];
            int[,] uvIdx = new int[maj + 1, min + 1];

            for (int i = 0; i <= maj; i++)
            {
                float u = i / (float)maj;
                float phi = u * Mathf.PI * 2f;
                float cp = Mathf.Cos(phi);
                float sp = Mathf.Sin(phi);

                for (int j = 0; j <= min; j++)
                {
                    float v = j / (float)min;
                    float theta = v * Mathf.PI * 2f;
                    float ct = Mathf.Cos(theta);
                    float st = Mathf.Sin(theta);

                    float r = majorRadius + minorRadius * ct;
                    Vector3 p = new Vector3(r * cp, minorRadius * st, r * sp);
                    vIdx[i, j] = AddVert(center + rot * p);
                    uvIdx[i, j] = AddUV(new Vector2(u, v));
                }
            }

            for (int i = 0; i < maj; i++)
            {
                for (int j = 0; j < min; j++)
                {
                    // Outward winding for torus in Unity space
                    AddQuad(mat,
                        vIdx[i, j], vIdx[i, j + 1], vIdx[i + 1, j + 1], vIdx[i + 1, j],
                        uvIdx[i, j], uvIdx[i, j + 1], uvIdx[i + 1, j + 1], uvIdx[i + 1, j]);
                }
            }
        }

        /// <summary>
        /// Adds a sculpted 3-layer expressive Toon eye (dark recessed socket, glossy iris,
        /// pupil, and tiny white cartoon catchlight glint).
        /// </summary>
        public void AddCartoonEye(
            Vector3 pos,
            float radius,
            string socketMat,
            string irisMat,
            string pupilMat,
            string glintMat,
            bool glowingOnly = false)
        {
            AddIcosphere(socketMat, pos + Vector3.back * (radius * 0.25f), new Vector3(radius * 1.32f, radius * 1.24f, radius * 0.65f), 2);
            AddIcosphere(irisMat, pos, new Vector3(radius, radius * 1.02f, radius * 0.72f), 2);
            if (!glowingOnly && !string.IsNullOrEmpty(pupilMat))
            {
                AddIcosphere(pupilMat, pos + Vector3.forward * (radius * 0.56f), new Vector3(radius * 0.44f, radius * 0.56f, radius * 0.30f), 1);
            }
            if (!string.IsNullOrEmpty(glintMat))
            {
                AddIcosphere(glintMat, pos + new Vector3(radius * 0.28f, radius * 0.30f, radius * 0.68f), Vector3.one * (radius * 0.24f), 1);
            }
        }

        /// <summary>
        /// Adds a sculpted chunky Toon hand (palm + curled thumb + 3 chunky fingers).
        /// </summary>
        public void AddSculptedHand(string mat, Vector3 wristPos, float scale, int side, Quaternion? rotation = null)
        {
            Quaternion rot = rotation ?? Quaternion.identity;
            Vector3 P(Vector3 local) => wristPos + rot * (local * scale);

            AddIcosphere(mat, P(new Vector3(0f, -0.02f, 0.03f)), new Vector3(0.062f, 0.055f, 0.068f) * scale, 2, rot);
            // Thumb
            AddSweepTube(mat, new[] { P(new Vector3(-side * 0.045f, -0.02f, 0.04f)), P(new Vector3(-side * 0.065f, -0.045f, 0.085f)) },
                new[] { 0.024f * scale, 0.019f * scale }, 7);
            // 3 chunky fingers curled slightly inward
            for (int f = -1; f <= 1; f++)
            {
                float fx = f * 0.028f;
                AddSweepTube(mat, new[]
                {
                    P(new Vector3(fx, -0.03f, 0.07f)),
                    P(new Vector3(fx, -0.055f, 0.105f)),
                    P(new Vector3(fx * 0.9f, -0.082f, 0.095f))
                }, new[] { 0.020f * scale, 0.018f * scale, 0.015f * scale }, 6);
            }
        }

        /// <summary>
        /// Adds a sculpted Mid-Poly boot/leg with knee pad, folded cuff collar, chunky toe box, and thick sole.
        /// </summary>
        public void AddSculptedLeg(string thighMat, string bootMat, string trimMat, float length, float radius, bool armored = false)
        {
            // Upper muscular leg / trouser
            AddLathe(thighMat, Vector3.zero, new[]
            {
                (radius * 0.88f, -length * 0.56f),
                (radius * 1.02f, -length * 0.25f),
                (radius * 1.05f,  0.00f)
            }, 14);

            // Optional sculpted knee pad
            if (armored)
            {
                AddIcosphere(trimMat, new Vector3(0f, -length * 0.44f, radius * 0.80f),
                    new Vector3(radius * 0.95f, radius * 0.88f, radius * 0.65f), 2);
            }

            // Boot cuff torus collar
            AddTorus(trimMat, new Vector3(0f, -length * 0.54f, 0f), radius * 0.96f, radius * 0.24f, 16, 8);

            // Boot lower shin
            AddLathe(bootMat, Vector3.zero, new[]
            {
                (radius * 0.92f, -length + radius * 0.35f),
                (radius * 0.90f, -length * 0.72f),
                (radius * 0.98f, -length * 0.54f)
            }, 14);

            // Chunky beveled boot foot + rounded toe + thick sole
            float footY = -length + radius * 0.44f;
            AddBeveledBox(bootMat, new Vector3(0f, footY, radius * 0.56f),
                new Vector3(radius * 2.15f, radius * 0.96f, radius * 2.85f), radius * 0.34f, 3);
            AddIcosphere(bootMat, new Vector3(0f, footY - radius * 0.04f, radius * 1.65f),
                new Vector3(radius * 0.96f, radius * 0.48f, radius * 0.85f), 2);
            AddBeveledBox(trimMat, new Vector3(0f, -length + radius * 0.14f, radius * 0.58f),
                new Vector3(radius * 2.28f, radius * 0.30f, radius * 3.00f), radius * 0.12f, 2);
        }

        /// <summary>
        /// Adds a thick, double-sided triangular panel (ideal for organic scalloped bat wing membranes).
        /// </summary>
        public void AddThickTri(string mat, Vector3 a, Vector3 b, Vector3 c, float halfThickness = 0.012f)
        {
            Vector3 n = Vector3.Cross(b - a, c - a);
            if (n.sqrMagnitude < 1e-8f) return;
            n = n.normalized * halfThickness;

            int fa = AddVert(a + n), fb = AddVert(b + n), fc = AddVert(c + n);
            int ba = AddVert(a - n), bb = AddVert(b - n), bc = AddVert(c - n);
            int u0 = AddUV(new Vector2(0f, 0f));
            int u1 = AddUV(new Vector2(1f, 0f));
            int u2 = AddUV(new Vector2(0.5f, 1f));

            AddTri(mat, fa, fb, fc, u0, u1, u2);
            AddTri(mat, ba, bc, bb, u0, u2, u1);
            AddQuad(mat, fa, ba, bb, fb, u0, u0, u1, u1);
            AddQuad(mat, fb, bb, bc, fc, u1, u1, u2, u2);
            AddQuad(mat, fc, bc, ba, fa, u2, u2, u0, u0);
        }

        /// <summary>
        /// Adds a detailed Mid-Poly fantasy sword/dagger with pommel, wrapped grip,
        /// sculpted crossguard, vertical double-edged tapered blade, and raised fuller ridge.
        /// Blade points along +Z from gripPos with broad faces along +/-X and cutting edges along +/-Y.
        /// </summary>
        public void AddDetailedSword(
            string bladeMat, string guardMat, string gripMat,
            Vector3 gripPos, float bladeLength, float bladeWidth, Quaternion? rotation = null)
        {
            Quaternion rot = rotation ?? Quaternion.identity;
            Vector3 P(Vector3 local) => gripPos + rot * local;

            // Pommel gem + wrapped leather grip
            AddIcosphere(guardMat, P(new Vector3(0f, 0f, -0.15f)), Vector3.one * (bladeWidth * 0.44f), 2, rot);
            AddLathe(gripMat, gripPos, new[]
            {
                (bladeWidth * 0.24f, -0.13f),
                (bladeWidth * 0.28f,  0.06f)
            }, 12, true, true, rot * Quaternion.Euler(90f, 0f, 0f));

            // Sculpted beveled crossguard (tall along Y to guard cutting edges)
            AddBeveledBox(guardMat, P(new Vector3(0f, 0f, 0.08f)),
                new Vector3(bladeWidth * 0.56f, bladeWidth * 2.35f, bladeWidth * 0.52f), bladeWidth * 0.14f, 3, rot);
            AddIcosphere(guardMat, P(new Vector3(0f, -bladeWidth * 1.18f, 0.085f)), Vector3.one * (bladeWidth * 0.32f), 2, rot);
            AddIcosphere(guardMat, P(new Vector3(0f,  bladeWidth * 1.18f, 0.085f)), Vector3.one * (bladeWidth * 0.32f), 2, rot);

            // Sleek double-edged tapered fantasy blade (3 smooth beveled sections + sharp flat diamond tip!)
            float z0 = 0.10f;
            float z1 = z0 + bladeLength * 0.72f;
            float zTip = z0 + bladeLength;
            float halfThick = bladeWidth * 0.14f;
            float halfH0 = bladeWidth * 0.54f;
            float halfH1 = bladeWidth * 0.42f;

            // Main blade body (broad flat face along +/-X, cutting edge along +/-Y)
            AddBeveledBox(bladeMat, P(new Vector3(0f, 0f, z0 + bladeLength * 0.36f)),
                new Vector3(halfThick * 2f, bladeWidth * 0.96f, bladeLength * 0.72f), bladeWidth * 0.07f, 3, rot);

            // Raised central fuller ridge along both flat sides
            AddBeveledBox(guardMat, P(new Vector3(0f, 0f, z0 + bladeLength * 0.30f)),
                new Vector3(halfThick * 2.55f, bladeWidth * 0.24f, bladeLength * 0.54f), bladeWidth * 0.04f, 2, rot);

            // Razor-sharp flat diamond point (6-vertex sculpted blade tip)
            int vL  = AddVert(P(new Vector3(-halfThick, 0f, z1)));
            int vR  = AddVert(P(new Vector3( halfThick, 0f, z1)));
            int vU  = AddVert(P(new Vector3(0f,  halfH1, z1)));
            int vD  = AddVert(P(new Vector3(0f, -halfH1, z1)));
            int vTip = AddVert(P(new Vector3(0f, 0f, zTip)));
            int u0 = AddUV(new Vector2(0f, 0f)), u1 = AddUV(new Vector2(1f, 0f)), u2 = AddUV(new Vector2(0.5f, 1f));

            AddTri(bladeMat, vL, vU, vTip, u0, u1, u2);
            AddTri(bladeMat, vU, vR, vTip, u0, u1, u2);
            AddTri(bladeMat, vR, vD, vTip, u0, u1, u2);
            AddTri(bladeMat, vD, vL, vTip, u0, u1, u2);
            // Back cap into blade body
            AddTri(bladeMat, vL, vD, vU, u0, u1, u2);
            AddTri(bladeMat, vR, vU, vD, u0, u1, u2);
            // Subtle base fuller flare near crossguard
            AddBeveledBox(bladeMat, P(new Vector3(0f, 0f, z0 + bladeLength * 0.06f)),
                new Vector3(halfThick * 2.2f, halfH0 * 2.0f, bladeLength * 0.14f), bladeWidth * 0.06f, 2, rot);
        }

        /// <summary>
        /// Adds a sculpted jeweled fantasy crown (torus base band + beveled prongs + inset gems).
        /// </summary>
        public void AddDetailedCrown(string goldMat, string gemMat, Vector3 baseCenter, float radius, float height, int prongs = 6)
        {
            AddTorus(goldMat, baseCenter, radius, height * 0.22f, 22, 10);
            AddLathe(goldMat, baseCenter, new[]
            {
                (radius * 0.96f, 0f),
                (radius * 1.06f, height * 0.42f),
                (radius * 0.94f, height * 0.45f)
            }, 20);

            for (int i = 0; i < prongs; i++)
            {
                float ang = i * (360f / prongs) * Mathf.Deg2Rad;
                bool tall = i % 2 == 0;
                float ph = tall ? height : height * 0.72f;
                Vector3 pos = baseCenter + new Vector3(Mathf.Cos(ang) * radius, height * 0.36f, Mathf.Sin(ang) * radius);
                AddCrystal(goldMat, pos, radius * 0.19f, ph * 0.75f, 5);
                if (tall)
                {
                    AddIcosphere(gemMat, baseCenter + new Vector3(Mathf.Cos(ang) * (radius * 1.08f), height * 0.24f, Mathf.Sin(ang) * (radius * 1.08f)),
                        Vector3.one * (radius * 0.16f), 2);
                }
            }
        }

        /// <summary>
        /// Writes the accumulated Mid-Poly mesh to a Wavefront .obj file.
        /// Unity mirrors X on OBJ import; we negate X on write and flip winding so
        /// Unity imports the exact same Unity-space coordinates with outward normals.
        /// </summary>
        public void WriteObj(string absolutePath, string objectName)
        {
            string dir = Path.GetDirectoryName(absolutePath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

            string mtlFileName = Path.GetFileNameWithoutExtension(absolutePath) + ".mtl";
            string mtlAbsPath = Path.Combine(dir ?? "", mtlFileName);

            var mtlSb = new StringBuilder(1024);
            mtlSb.AppendLine("# Shadow Realms — Procedural Toon Mid-Poly Material Library");
            foreach (string matName in _groupOrder)
            {
                if (_groups[matName].Count == 0) continue;
                mtlSb.Append("newmtl ").AppendLine(matName);
                mtlSb.AppendLine("Kd 0.85000 0.85000 0.85000");
                mtlSb.AppendLine("d 1.00000");
                mtlSb.AppendLine();
            }
            File.WriteAllText(mtlAbsPath, mtlSb.ToString(), new UTF8Encoding(false));

            var sb = new StringBuilder(65536);
            var ic = CultureInfo.InvariantCulture;

            sb.AppendLine("# Shadow Realms — Procedural Toon Mid-Poly Model");
            sb.Append("mtllib ").AppendLine(mtlFileName);
            sb.Append("o ").AppendLine(objectName);

            for (int i = 0; i < _verts.Count; i++)
            {
                Vector3 v = _verts[i];
                // Negate X so Unity's OBJ importer reproduces exact Unity +X coordinates
                sb.Append("v ")
                  .Append((-v.x).ToString("F5", ic)).Append(' ')
                  .Append(v.y.ToString("F5", ic)).Append(' ')
                  .Append(v.z.ToString("F5", ic)).AppendLine();
            }

            for (int i = 0; i < _uvs.Count; i++)
            {
                Vector2 uv = _uvs[i];
                sb.Append("vt ")
                  .Append(uv.x.ToString("F5", ic)).Append(' ')
                  .Append(uv.y.ToString("F5", ic)).AppendLine();
            }

            foreach (string matName in _groupOrder)
            {
                var tris = _groups[matName];
                if (tris.Count == 0) continue;
                sb.Append("usemtl ").AppendLine(matName);
                foreach (var (a, b, c, ua, ub, uc) in tris)
                {
                    // Flip b/c to compensate X-mirror and keep outward normals in Unity
                    sb.Append("f ")
                      .Append(a).Append('/').Append(ua).Append(' ')
                      .Append(c).Append('/').Append(uc).Append(' ')
                      .Append(b).Append('/').Append(ub).AppendLine();
                }
            }

            File.WriteAllText(absolutePath, sb.ToString(), new UTF8Encoding(false));
        }

        public int TriangleCount
        {
            get
            {
                int total = 0;
                foreach (var kv in _groups) total += kv.Value.Count;
                return total;
            }
        }
    }
}
#endif
