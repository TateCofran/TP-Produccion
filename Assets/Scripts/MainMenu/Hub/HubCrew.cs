using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace ShadowRealms.Hub
{
    /// <summary>
    /// The hub simulation runs in Enemy Studio coordinates (right-handed, same numbers as hubCrew.js).
    /// glTFast mirrors X on import, so every value goes through here when it is written to a Transform.
    /// </summary>
    public static class HubSpace
    {
        public static Vector3 Pos(Vector3 v) => new(-v.x, v.y, v.z);

        /// <summary>Studio Euler angles in radians (order XYZ) to a Unity rotation.</summary>
        public static Quaternion Rot(float x, float y, float z) =>
            Quaternion.AngleAxis(x * Mathf.Rad2Deg, Vector3.right) *
            Quaternion.AngleAxis(-y * Mathf.Rad2Deg, Vector3.up) *
            Quaternion.AngleAxis(-z * Mathf.Rad2Deg, Vector3.forward);

        public static float Wrap(float a) => a - Mathf.PI * 2f * Mathf.Round(a / (Mathf.PI * 2f));
        public static float Ease(float k) => k * k * (3f - 2f * k);
    }

    public struct Pose
    {
        public float torso, armL, armR, head, crouch, hammer;

        public Pose(float torso, float armL, float armR, float head, float crouch = 0f, float hammer = 0f)
        {
            this.torso = torso;
            this.armL = armL;
            this.armR = armR;
            this.head = head;
            this.crouch = crouch;
            this.hammer = hammer;
        }

        public static readonly Pose Idle = new(0.02f, 0f, 0f, 0f);
        public static readonly Pose Wait = new(0f, -0.25f, -0.25f, -0.12f);
        public static readonly Pose Carry = new(-0.06f, -1.5f, -1.5f, -0.05f);
        public static readonly Pose Low = new(0.45f, -1.1f, -1.1f, 0.15f, 0.2f);
        public static readonly Pose Reach = new(0.14f, -1.62f, -1.62f, 0.12f);
        public static readonly Pose High = new(-0.08f, -2.45f, -2.45f, -0.3f);
        public static readonly Pose Push = new(0.12f, -1.7f, -1.7f, 0.15f);
        public static readonly Pose Work = new(0.1f, -1.6f, -2.05f, 0.26f, 0f, 0.75f);
        public static readonly Pose Write = new(0.04f, -1.4f, -1.6f, 0.24f);
        public static readonly Pose Look = new(0.02f, -0.9f, -0.4f, -0.15f);

        public void MoveTo(in Pose goal, float k)
        {
            torso += (goal.torso - torso) * k;
            armL += (goal.armL - armL) * k;
            armR += (goal.armR - armR) * k;
            head += (goal.head - head) * k;
            crouch += (goal.crouch - crouch) * k;
            hammer += (goal.hammer - hammer) * k;
        }
    }

    /// <summary>A piece that exists only once and goes from hand to hand.</summary>
    public class HubItem
    {
        public Transform node;
        public string id;
        public float half = 0.2f;
        public float height;
        public bool turns;
        public Vector3 pos;
        public Vector3 euler;
        public Vector3 scale = Vector3.one;
        public bool visible = true;

        public void Draw()
        {
            if (node.gameObject.activeSelf != visible) node.gameObject.SetActive(visible);
            if (!visible) return;
            node.SetLocalPositionAndRotation(HubSpace.Pos(pos), HubSpace.Rot(euler.x, euler.y, euler.z));
            node.localScale = scale;
        }
    }

    /// <summary>Joints of a builder exported from the Studio.</summary>
    public class HubRig
    {
        public readonly Transform root, body, torso, head, armL, armR, legL, legR;
        private readonly Vector3 bodyPos, legLPos, legRPos;

        public HubRig(Transform root)
        {
            this.root = root;
            body = root.Find("Body");
            torso = body.Find("Torso");
            head = torso.Find("Head");
            armL = torso.Find("Arm_L");
            armR = torso.Find("Arm_R");
            legL = body.Find("Leg_L");
            legR = body.Find("Leg_R");
            bodyPos = body.localPosition;
            legLPos = legL.localPosition;
            legRPos = legR.localPosition;
        }

        /// <summary>Crouching lowers the body, not the feet: the legs slide up into the torso the same amount.</summary>
        public void Stand(float bounce, float crouch, float stride)
        {
            body.localPosition = bodyPos + Vector3.up * (bounce - crouch);
            legL.localPosition = legLPos + Vector3.up * crouch;
            legR.localPosition = legRPos + Vector3.up * crouch;
            legL.localRotation = HubSpace.Rot(stride, 0f, 0f);
            legR.localRotation = HubSpace.Rot(-stride, 0f, 0f);
        }
    }

    /// <summary>A hall with furniture (rectangles x0, x1, z0, z1) and platforms a builder can step on.</summary>
    public class HubRoom
    {
        private const float Cell = 0.2f;

        private readonly float x0, x1, z0, z1;
        private readonly int nx, nz;
        private readonly Vector4[] solid;
        private readonly (Vector4 area, float height)[] steps;
        private readonly float[] cost;
        private readonly int[] prev;
        private readonly List<(float f, int n)> open = new();
        private readonly List<Vector2> points = new();
        public readonly List<Agent> crew = new();

        public HubRoom(Vector3 origin, Vector4[] solid, (Vector4, float)[] steps = null)
        {
            x0 = origin.x - 11.8f;
            x1 = origin.x + 11.8f;
            z0 = origin.z - 8.1f;
            z1 = origin.z + 8.8f;
            var shift = new Vector4(origin.x, origin.x, origin.z, origin.z);
            this.solid = Array.ConvertAll(solid, s => s + shift);
            this.steps = Array.ConvertAll(steps ?? Array.Empty<(Vector4, float)>(), s => (s.Item1 + shift, s.Item2));
            nx = Mathf.RoundToInt((x1 - x0) / Cell);
            nz = Mathf.RoundToInt((z1 - z0) / Cell);
            cost = new float[nx * nz];
            prev = new int[nx * nz];
        }

        public bool Hits(float x, float z, float r)
        {
            foreach (var s in solid)
                if (x > s.x - r && x < s.y + r && z > s.z - r && z < s.w + r) return true;
            return false;
        }

        public bool Inside(float x, float z) => x > x0 + 0.3f && x < x1 - 0.3f && z > z0 + 0.3f && z < z1 - 0.3f;

        /// <summary>The edge is one step early so the foot rises before it touches the stair.</summary>
        public float GroundAt(float x, float z)
        {
            float h = 0f;
            foreach (var (s, height) in steps)
                if (x > s.x - 0.2f && x < s.y + 0.2f && z > s.z - 0.2f && z < s.w + 0.2f) h = Mathf.Max(h, height);
            return h;
        }

        private Vector2 Center(int n) => new(x0 + (n % nx + 0.5f) * Cell, z0 + (n / nx + 0.5f) * Cell);

        private int Near(Vector2 p, Func<float, float, bool> free)
        {
            int ci = Mathf.Clamp(Mathf.FloorToInt((p.x - x0) / Cell), 0, nx - 1);
            int cj = Mathf.Clamp(Mathf.FloorToInt((p.y - z0) / Cell), 0, nz - 1);
            int best = -1;
            float bestD = float.MaxValue;
            for (int j = Mathf.Max(0, cj - 6); j <= Mathf.Min(nz - 1, cj + 6); j++)
            {
                for (int i = Mathf.Max(0, ci - 6); i <= Mathf.Min(nx - 1, ci + 6); i++)
                {
                    int n = j * nx + i;
                    var c = Center(n);
                    float d = Vector2.Distance(c, p);
                    if (d < bestD && free(c.x, c.y)) (best, bestD) = (n, d);
                }
            }
            return best;
        }

        /// <summary>Shortest way around the furniture, or null.</summary>
        public Queue<Vector2> Path(Vector2 from, Vector2 to, Func<float, float, bool> free)
        {
            int start = Near(from, free);
            int goal = Near(to, free);
            if (start < 0 || goal < 0) return null;

            Array.Fill(cost, 1e9f);
            Array.Fill(prev, -1);
            open.Clear();
            open.Add((0f, start));
            cost[start] = 0f;
            var g = Center(goal);
            while (open.Count > 0)
            {
                int b = 0;
                for (int k = 1; k < open.Count; k++) if (open[k].f < open[b].f) b = k;
                int n = open[b].n;
                open[b] = open[^1];
                open.RemoveAt(open.Count - 1);
                if (n == goal) break;
                int i = n % nx;
                int j = n / nx;
                for (int dj = -1; dj <= 1; dj++)
                {
                    for (int di = -1; di <= 1; di++)
                    {
                        int a = i + di;
                        int c = j + dj;
                        if ((di == 0 && dj == 0) || a < 0 || c < 0 || a >= nx || c >= nz) continue;
                        int m = c * nx + a;
                        float v = cost[n] + (di != 0 && dj != 0 ? 1.41421f : 1f);
                        if (v >= cost[m]) continue;
                        var p = Center(m);
                        if (!free(p.x, p.y)) continue;
                        cost[m] = v;
                        prev[m] = n;
                        open.Add((v + Vector2.Distance(p, g) / Cell, m));
                    }
                }
            }
            if (prev[goal] < 0 && goal != start) return null;

            points.Clear();
            points.Add(to);
            for (int n = goal; n >= 0; n = prev[n]) points.Add(Center(n));
            points.Add(from);
            points.Reverse();

            // Skips the points that can be reached in a straight line
            var path = new Queue<Vector2>();
            for (int i = 0; i < points.Count - 1;)
            {
                int j = points.Count - 1;
                while (j > i + 1 && !Sees(points[i], points[j], free)) j--;
                path.Enqueue(points[j]);
                i = j;
            }
            return path;
        }

        private static bool Sees(Vector2 a, Vector2 b, Func<float, float, bool> free)
        {
            float d = Vector2.Distance(a, b);
            for (float s = 0.1f; s < d; s += 0.1f)
            {
                var p = Vector2.Lerp(a, b, s / d);
                if (!free(p.x, p.y)) return false;
            }
            return true;
        }
    }

    /// <summary>
    /// Tasks are enumerators: "yield return null" waits one step and "yield return Other()" runs a whole action
    /// (walk, take, put) within the same step, like yield* in the Studio.
    /// </summary>
    public class CrewSim
    {
        public const float Floor = 0.5f;

        public class Tween
        {
            public HubItem item;
            public Func<Vector3> to;
            public Func<float> yaw;
            public float? over;
            public float dur;
            public bool done;
            private readonly Vector3 from;
            private readonly float yaw0;
            private float t;

            public Tween(HubItem item)
            {
                this.item = item;
                from = item.pos;
                yaw0 = item.euler.y;
            }

            private static float Part(float u, float a, float b) => HubSpace.Ease(Mathf.Clamp01((u - a) / (b - a)));

            public void Step(float dt)
            {
                t += dt;
                float u = Mathf.Min(1f, t / dur);
                var target = to();
                var p = Vector3.Lerp(from, target, over == null ? HubSpace.Ease(u) : Part(u, 0.25f, 0.8f));
                if (over is { } top)
                    p.y = u < 0.5f ? Mathf.Lerp(from.y, top, Part(u, 0f, 0.28f)) : Mathf.Lerp(top, target.y, Part(u, 0.76f, 1f));
                item.pos = p;
                if (yaw != null) item.euler.y = yaw0 + HubSpace.Wrap(yaw() - yaw0) * HubSpace.Ease(u);
                done = t >= dur;
            }
        }

        public float now;
        public float dt;
        public readonly List<Agent> agents = new();
        private readonly List<Tween> tweens = new();

        /// <summary>With <paramref name="over"/> the piece goes up (or down) to that height first, then across, then down.</summary>
        public Tween Move(HubItem item, Func<Vector3> to, float dur, float? over = null, Func<float> yaw = null)
        {
            var t = new Tween(item) { to = to, dur = dur, over = over, yaw = yaw };
            tweens.Add(t);
            return t;
        }

        public Tween Move(HubItem item, Vector3 to, float dur, float? over = null, float? yaw = null) =>
            Move(item, () => to, dur, over, yaw is { } y ? () => y : null);

        public void Step(float delta)
        {
            dt = delta;
            now += delta;
            foreach (var a in agents) a.Tick();
            foreach (var a in agents) a.Settle();
            for (int i = 0; i < tweens.Count; i++) tweens[i].Step(delta);
            tweens.RemoveAll(t => t.done);
            foreach (var a in agents)
            {
                if (a.item == null) continue;
                a.item.pos = a.Hand(a.item);
                a.item.euler.y = a.ItemYaw;
            }
        }
    }

    public class Agent
    {
        private const float CarryHeight = 0.5f;
        protected const float BodyRadius = 0.34f;

        protected readonly CrewSim sim;
        protected readonly HubRoom room;
        private readonly HubRig rig;
        private readonly int index;
        private readonly Stack<IEnumerator> script = new();

        public float x, z, y, yaw;
        public HubItem item;
        public Pose pose = Pose.Idle;
        public Pose goal = Pose.Idle;
        public float speed = 1.35f;
        public float liftGoal = CarryHeight;
        protected float lift = CarryHeight; // height of the piece in the hands, from where it stands
        protected float armUp; // raised arms, to hold over a railing
        private CrewSim.Tween grab;
        private float walking, stuck, stride, gait;

        public virtual bool IsPair => false;
        public virtual float ItemYaw => yaw;

        public Agent(CrewSim sim, HubRoom room, HubRig rig, float x, float z, float yaw = 0f)
        {
            this.sim = sim;
            this.room = room;
            this.rig = rig;
            this.x = x;
            this.z = z;
            this.yaw = yaw;
            y = room.GroundAt(x, z);
            index = sim.agents.Count;
            room.crew.Add(this);
            sim.agents.Add(this);
        }

        public void Run(Func<Agent, IEnumerator> task) => script.Push(task(this));

        public void Tick()
        {
            while (script.Count > 0)
            {
                var top = script.Peek();
                if (!top.MoveNext()) script.Pop();
                else if (top.Current is IEnumerator inner) script.Push(inner);
                else return;
            }
        }

        public IEnumerator Wait(float t)
        {
            float end = sim.now + t;
            while (sim.now < end) yield return null;
        }

        public IEnumerator Until(Func<bool> test) => Until(test, Pose.Wait);

        public IEnumerator Until(Func<bool> test, Pose waiting)
        {
            if (test()) yield break;
            var before = goal;
            if (item == null) goal = waiting;
            while (!test()) yield return null;
            goal = before;
        }

        public IEnumerator Act(Pose p, float t)
        {
            goal = p;
            yield return Wait(t);
        }

        private Pose PoseFor(float height)
        {
            float h = height - CrewSim.Floor - y;
            return h < 0.35f ? Pose.Low : h > 1f ? Pose.High : Pose.Reach;
        }

        /// <summary>Raises or lowers the load to <paramref name="h"/>, measured from where it stands.</summary>
        public IEnumerator Hoist(float h)
        {
            liftGoal = h;
            goal = h > 0.95f ? Pose.High : Pose.Carry;
            while (Mathf.Abs(lift - h) > 0.01f) yield return null;
        }

        /// <param name="release">Called when the piece leaves the place where it was, such as the belt.</param>
        /// <param name="over">Height it comes out at, in case there is an edge in between.</param>
        public IEnumerator Take(HubItem piece, Action release = null, float? over = null)
        {
            float top = over ?? piece.pos.y + 0.05f;
            goal = PoseFor(piece.pos.y);
            yield return Wait(0.4f);
            release?.Invoke();
            lift = liftGoal = Mathf.Max(0.35f, top - CrewSim.Floor - y);
            grab = sim.Move(piece, () => Hand(piece), 0.8f, top, () => ItemYaw);
            yield return Wait(0.3f);
            goal = lift > 0.95f ? Pose.High : Pose.Carry;
            while (!grab.done) yield return null;
            grab = null;
            item = piece;
        }

        /// <summary>Brings the load to the height of <paramref name="pos"/>, slides it in and lets go.</summary>
        public IEnumerator Put(Vector3 pos, float dur = 0.8f)
        {
            yield return Hoist(Mathf.Max(0.35f, pos.y + 0.05f - CrewSim.Floor - y));
            goal = PoseFor(pos.y);
            var piece = item;
            item = null;
            var t = sim.Move(piece, pos, dur, pos.y + 0.05f, 0f);
            while (!t.done) yield return null;
            liftGoal = CarryHeight;
            goal = Pose.Idle;
            yield return Wait(0.15f);
        }

        protected virtual bool Free(float px, float pz) => room.Inside(px, pz) && !room.Hits(px, pz, BodyRadius);

        /// <summary>Someone standing still or coming the other way. The lower number has priority.</summary>
        private bool Blocked(float dx, float dz)
        {
            if (IsPair) return false;
            foreach (var o in room.crew)
            {
                if (o == this || o.IsPair) continue;
                float ox = o.x - x;
                float oz = o.z - z;
                float d = Mathf.Sqrt(ox * ox + oz * oz);
                if (d < 0.72f && (ox * dx + oz * dz) / Mathf.Max(d, 0.001f) > 0.35f && (o.walking == 0f || o.index < index)) return true;
            }
            return false;
        }

        private Queue<Vector2> Plan(Vector2 target, bool avoid) => room.Path(new Vector2(x, z), target, (px, pz) =>
        {
            if (!Free(px, pz)) return false;
            if (!avoid) return true;
            foreach (var o in room.crew)
            {
                if (o == this || o.IsPair) continue;
                if (Vector2.Distance(new Vector2(o.x, o.z), new Vector2(px, pz)) < 0.6f && Vector2.Distance(target, new Vector2(px, pz)) > 0.3f) return false;
            }
            return true;
        });

        public IEnumerator Go(float tx, float tz, float? endYaw = null)
        {
            var target = new Vector2(tx, tz);
            float gone = 0f;
            var path = Plan(target, true) ?? Plan(target, false) ?? new Queue<Vector2>(new[] { target });
            if (item == null) goal = Pose.Idle;
            while (path.Count > 0)
            {
                var p = path.Peek();
                float dx = p.x - x;
                float dz = p.y - z;
                float d = Mathf.Sqrt(dx * dx + dz * dz);
                if (d < 0.03f)
                {
                    path.Dequeue();
                    continue;
                }
                float heading = Mathf.Atan2(dx, dz);
                Face(heading, 9f);
                float aligned = IsPair ? 1f : Mathf.Clamp01(1.25f - Mathf.Abs(HubSpace.Wrap(heading - yaw)));
                if (Blocked(dx / d, dz / d))
                {
                    walking = 0f;
                    stuck += sim.dt;
                    if (stuck > 0.7f)
                    {
                        path = Plan(target, true) ?? path;
                        stuck = 0f;
                    }
                    yield return null;
                    continue;
                }
                float s = Mathf.Min(d, speed * aligned * sim.dt);
                x += dx / d * s;
                z += dz / d * s;
                gone += s;
                if (item != null && gone > 0.4f)
                {
                    liftGoal = CarryHeight; // comfortable height for walking
                    goal = Pose.Carry;
                }
                walking = aligned;
                yield return null;
            }
            walking = 0f;
            if (endYaw is { } e) yield return Turn(e);
        }

        /// <summary>Short steps without turning: along a bench or to get closer to it.</summary>
        public virtual IEnumerator StepTo(float tx, float tz)
        {
            while (true)
            {
                float dx = tx - x;
                float dz = tz - z;
                float d = Mathf.Sqrt(dx * dx + dz * dz);
                if (d <= 0.01f) break;
                float s = Mathf.Min(d, 0.8f * sim.dt);
                x += dx / d * s;
                z += dz / d * s;
                walking = 0.6f;
                yield return null;
            }
            walking = 0f;
        }

        protected virtual void Face(float heading, float rate) =>
            yaw += Mathf.Clamp(HubSpace.Wrap(heading - yaw), -rate * sim.dt, rate * sim.dt);

        public virtual IEnumerator Turn(float to)
        {
            while (Mathf.Abs(HubSpace.Wrap(to - yaw)) > 0.02f)
            {
                Face(to, 7f);
                yield return null;
            }
        }

        public virtual Vector3 Hand(HubItem piece)
        {
            float r = 0.17f + piece.half;
            return new Vector3(x + Mathf.Sin(yaw) * r, CrewSim.Floor + y + lift - pose.crouch, z + Mathf.Cos(yaw) * r);
        }

        public virtual void Settle()
        {
            float dt = sim.dt;
            pose.MoveTo(goal, 1f - Mathf.Exp(-dt * 9f));
            lift = Mathf.MoveTowards(lift, liftGoal, 1.3f * dt);
            y = Mathf.MoveTowards(y, room.GroundAt(x, z), 2f * dt);
            if (walking > 0f) stride += dt * 9f;
            gait += (walking - gait) * Mathf.Min(1f, dt * 10f);
        }

        public virtual void Draw() => Dress(rig, x, z, yaw, 1f);

        protected void Dress(HubRig w, float px, float pz, float facing, float side)
        {
            bool holding = item != null || grab != null;
            float free = holding ? 0f : 0.6f;
            float up = pose.armL < -0.9f ? armUp : 0f;
            float swing = Mathf.Sin(stride) * 0.58f * gait * side;
            float hit = pose.hammer > 0.1f ? Mathf.Sin(sim.now * 11.5f + x) * 0.65f * pose.hammer : 0f;
            float spread = holding ? 0.14f : 0f;
            w.root.SetLocalPositionAndRotation(HubSpace.Pos(new Vector3(px, CrewSim.Floor + y, pz)), HubSpace.Rot(0f, facing, 0f));
            w.Stand(Mathf.Abs(Mathf.Sin(stride)) * 0.036f * gait, pose.crouch, swing);
            w.torso.localRotation = HubSpace.Rot(pose.torso + hit * 0.14f, 0f, 0f);
            w.head.localRotation = HubSpace.Rot(pose.head, 0f, 0f);
            w.armL.localRotation = HubSpace.Rot(pose.armL - up - swing * free, 0f, spread);
            w.armR.localRotation = HubSpace.Rot(pose.armR - up + swing * free + hit, 0f, -spread);
        }
    }

    /// <summary>Two builders carrying one piece, one on each side along Z.</summary>
    public class AgentPair : Agent
    {
        private const float Spread = 0.92f;
        private readonly HubRig one, two;
        private float side; // how much they turn towards where they walk
        private float sideGoal;

        public override bool IsPair => true;
        public override float ItemYaw => 0f;

        public AgentPair(CrewSim sim, HubRoom room, HubRig one, HubRig two, float x, float z) : base(sim, room, one, x, z)
        {
            this.one = one;
            this.two = two;
            armUp = 0.3f;
            speed = 1.25f;
        }

        protected override bool Free(float px, float pz)
        {
            for (int i = -1; i <= 1; i++)
                if (!room.Inside(px, pz + i * Spread) || room.Hits(px, pz + i * Spread, i != 0 ? BodyRadius : 0.5f)) return false;
            return true;
        }

        protected override void Face(float heading, float rate) => sideGoal = Mathf.Sin(heading) * 0.9f;

        public override IEnumerator Turn(float to)
        {
            sideGoal = 0f;
            yield return null;
        }

        public override IEnumerator StepTo(float tx, float tz)
        {
            sideGoal = 0f;
            return base.StepTo(tx, tz);
        }

        public override Vector3 Hand(HubItem piece) => new(x, CrewSim.Floor + y + lift - pose.crouch, z);

        public override void Settle()
        {
            base.Settle();
            side += (sideGoal - side) * Mathf.Min(1f, sim.dt * 7f);
        }

        public override void Draw()
        {
            Dress(one, x, z - Spread, side, 1f);
            Dress(two, x, z + Spread, Mathf.PI - side, -1f);
        }
    }
}
