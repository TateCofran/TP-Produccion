using System;
using System.Collections.Generic;
using UnityEngine;

namespace ShadowRealms.Hub
{
    /// <summary>
    /// A belt, or belt -> glass tube -> belt. Pieces come in at one end, queue up and wait at the other until
    /// someone takes them. When the queue is full nothing else gets in.
    /// </summary>
    public class HubLine
    {
        private const float BeltSpeed = 1.2f;
        private const float TubeSpeed = 5.4f;
        private const float Gap = 1.05f;
        private const int MaxRiders = 9;

        private class Rider
        {
            public HubItem item;
            public Vector3[] pts;
            public float total, dist, speed;
        }

        private class Belt
        {
            public Transform slats;
            public Vector3 home;
            public float step, run;
        }

        private readonly List<Rider> riders = new();
        private readonly List<Belt> belts = new();
        private readonly Func<float, Vector3[]> pathFor;
        private readonly float inLen, outLen, entry;
        private const float Rest = 0.4f;

        public int Count => riders.Count;
        public HubItem Front => riders.Count > 0 ? riders[0].item : null;
        public bool Ready => riders.Count > 0 && riders[0].dist >= riders[0].total - Rest - 0.01f;
        public bool CanEnter => riders.Count == 0 || (riders.Count < MaxRiders && riders[^1].dist > entry + Gap);

        public HubLine(Func<float, Vector3[]> pathFor, float inLen, float outLen, float entry, params (Transform slats, float step)[] belts)
        {
            this.pathFor = pathFor;
            this.inLen = inLen;
            this.outLen = outLen;
            this.entry = entry;
            foreach (var (slats, step) in belts) this.belts.Add(new Belt { slats = slats, home = slats.localPosition, step = step });
        }

        public void Enter(HubItem item)
        {
            var pts = pathFor(item.height);
            float total = 0f;
            for (int i = 1; i < pts.Length; i++) total += Vector3.Distance(pts[i - 1], pts[i]);
            riders.Add(new Rider { item = item, pts = pts, total = total, dist = entry });
        }

        public void Take() => riders.RemoveAt(0);

        private static Vector3 Sample(Rider r)
        {
            float d = r.dist;
            for (int i = 0; i < r.pts.Length - 1; i++)
            {
                float len = Vector3.Distance(r.pts[i], r.pts[i + 1]);
                if (d <= len || i == r.pts.Length - 2) return Vector3.Lerp(r.pts[i], r.pts[i + 1], d / len);
                d -= len;
            }
            return r.item.pos;
        }

        public void Update(float dt)
        {
            bool waiting = Ready;
            float ahead = -Gap; // nobody in front of the first one
            foreach (var r in riders)
            {
                float outAt = r.total - outLen;
                bool inTube = outLen > 0f && r.dist > inLen && r.dist < outAt - 0.6f;
                r.speed += Mathf.Clamp((inTube ? TubeSpeed : BeltSpeed) - r.speed, -12f * dt, 6f * dt);
                float limit = Mathf.Min(r.total - Rest, r.total - ahead - Gap);
                if (waiting) limit = Mathf.Min(limit, Mathf.Max(outAt, r.dist)); // the exit belt stops while a piece waits
                float next = Mathf.Max(r.dist, Mathf.Min(limit, r.dist + r.speed * dt));
                if (next == r.dist) r.speed = 0f;
                r.dist = next;
                var before = r.item.pos;
                var pos = r.item.pos = Sample(r);
                float dx = pos.x - before.x;
                float dz = pos.z - before.z;
                if (r.item.turns && dx * dx + dz * dz > 0.000016f)
                    r.item.euler.y += HubSpace.Wrap(Mathf.Atan2(dx, dz) - r.item.euler.y) * Mathf.Min(1f, dt * 7f);
                ahead = r.total - r.dist;
            }
            for (int i = 0; i < belts.Count; i++)
            {
                if (i == belts.Count - 1 && waiting) continue;
                belts[i].run = (belts[i].run + dt * BeltSpeed) % belts[i].step;
            }
        }

        public void Draw()
        {
            foreach (var b in belts) b.slats.localPosition = b.home + b.slats.localRotation * Vector3.forward * b.run;
        }
    }

    /// <summary>Belts, glass tubes between the two side halls, and the dispatch chute.</summary>
    public class HubConveyors
    {
        private const float RestY = 1.15f;
        private const float TubeZ = -19.1f;
        private const float ChuteX = 42f;
        private const float ChuteZ = -9.6f;

        private class Falling
        {
            public HubItem item;
            public Action<HubItem> gone;
            public Vector3 from;
            public float t, spin;
        }

        public readonly HubLine tiles, turrets, quarry;
        private readonly List<Falling> falling = new();
        private readonly Transform ring;
        private float dropGlow;

        /// <summary>0..1 while something falls down the chute.</summary>
        public float DropGlow => dropGlow;

        public HubConveyors(Func<string, Transform> node)
        {
            ring = node("DispatchRing");
            // Distance between slats of each belt, as hubExport.js prints it
            tiles = TubeLine(new Vector2(-43.7f, -10.15f), new Vector2(-43.7f, -14.2f), new Vector2(52.7f, -7.6f), new Vector2(50.6f, -7.6f),
                7.45f, 0.55f, (node("Slats_0"), 0.481f), (node("Slats_1"), 0.4767f));
            turrets = TubeLine(new Vector2(-35.95f, -11.3f), new Vector2(-32.8f, -11.3f), new Vector2(31.7f, -7.8f), new Vector2(35.3f, -7.8f),
                5.4f, 0.5f, (node("Slats_2"), 0.4938f), (node("Slats_3"), 0.4889f));
            quarry = new HubLine(_ => new[] { new Vector3(-54.4f, RestY, -10.6f), new Vector3(-51.2f, RestY, -10.6f) },
                99f, 0f, 0f, (node("Slats_4"), 0.5f));
        }

        private static HubLine TubeLine(Vector2 start, Vector2 up, Vector2 down, Vector2 end, float top, float entry, params (Transform, float)[] belts)
        {
            static Vector3 At(Vector2 p, float y) => new(p.x, y, p.y);
            return new HubLine(height =>
            {
                float y = top - height / 2f; // inside the tube the piece hangs around its axis
                return new[]
                {
                    At(start, RestY), At(up, RestY), At(up, y), new Vector3(up.x, y, TubeZ),
                    new Vector3(down.x, y, TubeZ), At(down, y), At(down, RestY), At(end, RestY),
                };
            }, Vector2.Distance(start, up), Vector2.Distance(down, end), entry, belts);
        }

        /// <summary>Drops a piece into the chute. <paramref name="gone"/> runs once it is lost at the bottom.</summary>
        public void Drop(HubItem item, Action<HubItem> gone) =>
            falling.Add(new Falling { item = item, gone = gone, from = item.pos, spin = item.euler.y });

        public void Update(float dt)
        {
            tiles.Update(dt);
            turrets.Update(dt);
            quarry.Update(dt);
            float glow = 0f;
            for (int i = falling.Count - 1; i >= 0; i--)
            {
                var f = falling[i];
                f.t += dt;
                float y = f.from.y + 3.4f * f.t - 4.9f * f.t * f.t;
                float k = Mathf.Min(1f, f.t / 0.5f);
                float roll = Mathf.Max(0f, f.t - 0.4f); // it only spins once it is past the curb
                f.item.pos = new Vector3(Mathf.Lerp(f.from.x, ChuteX, k), y, Mathf.Lerp(f.from.z, ChuteZ, k));
                f.item.euler = new Vector3(roll * 1.6f, f.spin + roll * 2f, 0f);
                if (y < 1.6f) glow = Mathf.Max(glow, Mathf.Min(1f, (y + 10.5f) / 6f));
                if (y > -11.3f) continue;
                falling.RemoveAt(i);
                f.item.euler = Vector3.zero;
                f.gone(f.item);
            }
            dropGlow += (glow - dropGlow) * Mathf.Min(1f, dt * 7f);
        }

        public void Draw()
        {
            tiles.Draw();
            turrets.Draw();
            quarry.Draw();
            float pulse = 1f + dropGlow * 0.05f;
            ring.localScale = new Vector3(pulse, 1f, pulse);
        }
    }
}
