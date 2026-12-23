using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace ShadowRealms.Hub
{
    /// <summary>
    /// What happens in the halls (port of hubWorkers.js).
    /// Workshop: quarry -> carving bench -> belt, and furnace + gears + essence -> assembly bench -> belt.
    /// Depot: belt -> shelf or pile -> chute. Each piece exists once from start to end.
    /// </summary>
    public class HubHalls
    {
        private const float StepTime = 0.05f;
        private const int WarmUpSteps = 2400; // the halls are already busy when the player gets there
        private const float North = Mathf.PI, South = 0f, East = Mathf.PI / 2f, West = -Mathf.PI / 2f;
        private const float BenchY = 0.64f;
        private const float TileH = 0.28f;
        private const float StackX = 6.2f, StackZ = -0.9f, StackBase = 0.16f;
        private const int StackMax = 5;

        private static readonly Vector3 LeftOrigin = new(-42f, 0.5f, -12f);
        private static readonly Vector3 RightOrigin = new(42f, 0.5f, -12f);
        private static readonly float[] ShelfX = { -8.3f, -5.7f, -3.1f };

        // half depth, height
        private static readonly Dictionary<string, (float half, float height)> Sizes = new()
        {
            ["tile"] = (0.46f, 0.3f), ["slab"] = (0.46f, 0.3f), ["turret"] = (0.28f, 0.92f),
            ["casting"] = (0.28f, 0.36f), ["gears"] = (0.18f, 0.24f), ["flask"] = (0.12f, 0.37f),
        };

        private class Slot
        {
            public float x, y, since;
            public HubItem item;
        }

        private readonly Transform root;
        private readonly Func<string, Transform> node;
        private readonly CrewSim sim = new();
        private readonly HubConveyors conveyors;
        private readonly HubRoom shop, depot;

        private readonly Dictionary<string, Transform> models = new();
        private readonly Dictionary<string, Stack<HubItem>> pools = new();
        private readonly List<HubItem> items = new();

        // Workshop
        private readonly HubItem flask;
        private readonly Transform flaskFill, valve, stream, forgeSparks, tileSparks;
        private HubItem carvingSlab, casting, gears, assembling;
        private bool carvingSpark, assemblySpark, pouring, flaskOnBench;
        private float essence, valveOpen, valveAngle;
        private int nextTile, nextTurret;

        // Depot
        private readonly List<Slot> slots = new();
        private readonly List<HubItem> pile = new();
        private Agent shelfTurn, stackTurn; // one at a time on the shelf platform and at the pile

        private readonly List<HubOfficer> officers;

        public float DropGlow => conveyors.DropGlow;

        public HubHalls(Transform root, Func<string, Transform> node)
        {
            this.root = root;
            this.node = node;
            conveyors = new HubConveyors(node);
            foreach (Transform t in node("Pieces")) models[t.name] = t;

            shop = new HubRoom(LeftOrigin, new Vector4[]
            {
                new(-5.6f, -2.56f, 0.48f, 2.24f), // carving bench
                new(-2.7f, -0.7f, -3.2f, 1.9f), // tile belt and tube
                new(-12f, -9.1f, 0.7f, 2.1f), // quarry belt
                new(-10.9f, -9.1f, -5.5f, -3.6f), // spare stone
                new(-0.7f, 0.8f, -1.2f, -0.1f), // lectern
                new(3.2f, 5.95f, 0f, 1.76f), // assembly bench
                new(5.95f, 10.3f, -0.35f, 1.75f), // turret belt and tube
                new(6.4f, 8.48f, -4.5f, -2.4f), // furnace
                new(3.36f, 4.8f, -4.8f, -3.68f), // gears
                new(0.3f, 1f, -5.95f, -5.25f), // tap stand
                new(-3.8f, 3.6f, -8.2f, -5.75f), // tanks
            });
            depot = new HubRoom(RightOrigin, new Vector4[]
            {
                new(-9.6f, -1.6f, -5.8f, -3.66f), // shelf
                new(-1.36f, 1.36f, 1.04f, 3.76f), // chute
                new(-11.4f, -6.65f, 3.5f, 4.9f), // turret belt
                new(8.55f, 11.8f, 3.7f, 5.1f), // tile belt
                new(5.65f, 6.75f, -1.45f, -0.35f), // pile
                new(4.5f, 5.7f, -6.6f, -5.4f), // spare tiles
                new(6.9f, 10.9f, -7.8f, -6.7f), // armoury
            }, new[] { (new Vector4(-9.6f, -1.6f, -3.68f, -2.4f), 0.32f), (new Vector4(-9.6f, -1.6f, -2.4f, -1.92f), 0.16f) });

            flask = Make("flask", null, L(0.64f, 0.8f, -5.62f));
            flaskFill = flask.node.Find("Fill");
            valve = node("ValveWheel");
            stream = node("EssenceStream");
            forgeSparks = node("ForgeSparks");
            tileSparks = node("TileSparks");

            BuildWorkshop();
            BuildDepot();
            officers = HubOfficer.Create(node);

            for (int i = 0; i < WarmUpSteps; i++) Step(StepTime);
            Draw();
        }

        public void Update(float dt)
        {
            for (float rest = dt; rest > 1e-4f; rest -= StepTime) Step(Mathf.Min(rest, StepTime));
            valveAngle += valveOpen * dt * 3.2f;
            Draw();
        }

        private void Step(float dt)
        {
            // Stone comes out of the quarry whenever there is room on the belt
            if (conveyors.quarry.CanEnter && conveyors.quarry.Count < 3) conveyors.quarry.Enter(Make("slab", null, L(-12.4f, 0.9f, 1.4f)));
            sim.Step(dt);
            conveyors.Update(dt);
        }

        private void Draw()
        {
            foreach (var a in sim.agents) a.Draw();
            foreach (var i in items) i.Draw();
            conveyors.Draw();
            foreach (var o in officers) o.Draw(sim.now);

            flaskFill.gameObject.SetActive(essence > 0.01f);
            flaskFill.localScale = new Vector3(1f, Mathf.Max(0.001f, essence), 1f);
            stream.gameObject.SetActive(pouring);
            valve.localRotation = HubSpace.Rot(0f, 0f, valveAngle);
            if (carvingSpark && carvingSlab != null) tileSparks.localPosition = HubSpace.Pos(carvingSlab.pos);
            if (assembling != null)
            {
                var p = assembling.pos;
                p.y = LeftOrigin.y + BenchY + 0.3f + assembling.scale.y * 0.4f;
                forgeSparks.localPosition = HubSpace.Pos(p);
            }
            Blink(tileSparks, carvingSpark);
            Blink(forgeSparks, assemblySpark);
        }

        private void Blink(Transform sparks, bool on)
        {
            float s = Mathf.Sin(sim.now * 11.5f);
            bool show = on && s > 0.4f;
            sparks.gameObject.SetActive(show);
            if (show) sparks.localScale = Vector3.one * (0.55f + s * 0.8f);
        }

        private static Vector3 L(float x, float y, float z) => LeftOrigin + new Vector3(x, y, z);
        private static Vector3 R(float x, float y, float z) => RightOrigin + new Vector3(x, y, z);

        // ---- Pieces ----

        private HubItem Make(string type, string kind, Vector3 pos)
        {
            string id = kind == null ? type : $"{type}_{kind}";
            if (!pools.TryGetValue(id, out var pool)) pools[id] = pool = new Stack<HubItem>();
            HubItem item;
            if (pool.Count > 0) item = pool.Pop();
            else
            {
                var (half, height) = Sizes[type];
                var copy = UnityEngine.Object.Instantiate(models[id], root);
                copy.name = id;
                item = new HubItem { node = copy, id = id, half = half, height = height, turns = type == "turret" };
                items.Add(item);
            }
            item.visible = true;
            item.scale = Vector3.one;
            item.euler = Vector3.zero;
            item.pos = pos;
            return item;
        }

        private void Recycle(HubItem item)
        {
            item.visible = false;
            pools[item.id].Push(item);
        }

        // ---- Shared moves. x and z are relative to the hall ----

        private Agent Man(HubRoom room, Vector3 origin, string rig, float x, float z, float yaw) =>
            new(sim, room, new HubRig(node(rig)), origin.x + x, origin.z + z, yaw);

        private static IEnumerator GoTo(Agent a, Vector3 o, float x, float z, float? yaw = null) => a.Go(o.x + x, o.z + z, yaw);
        private static IEnumerator StepTo(Agent a, Vector3 o, float x, float z) => a.StepTo(o.x + x, o.z + z);

        /// <summary>Gets to a piece of furniture of height <paramref name="h"/> with the load already above its edge.</summary>
        private static IEnumerator Approach(Agent a, Vector3 o, float x, float z, float yaw, float h)
        {
            yield return GoTo(a, o, x - Mathf.Sin(yaw) * 0.6f, z - Mathf.Cos(yaw) * 0.6f, yaw);
            yield return a.Hoist(h + 0.06f);
            yield return StepTo(a, o, x, z);
        }

        /// <summary>Stays in place and looks, in order, at what it controls.</summary>
        private static Func<Agent, IEnumerator> Watcher(params (float yaw, Pose pose, float t)[] spots)
        {
            IEnumerator Watch(Agent a)
            {
                while (true)
                {
                    foreach (var (yaw, pose, t) in spots)
                    {
                        yield return a.Turn(yaw);
                        yield return a.Act(pose, t);
                    }
                }
            }
            return Watch;
        }

        // ---- Workshop (left, Progression) ----

        private void BuildWorkshop()
        {
            Man(shop, LeftOrigin, "L_StoneHauler", -8.2f, 1.4f, West).Run(HaulStone);
            Man(shop, LeftOrigin, "L_TileSculptor", -4.2f, 2.95f, North).Run(CarveTiles);
            Man(shop, LeftOrigin, "L_Alchemist", 0.2f, -4.8f, North).Run(BringEssence);
            Man(shop, LeftOrigin, "L_GearTech", 7.4f, -1.9f, North).Run(BringParts);
            Man(shop, LeftOrigin, "L_TurretSmith", 4.6f, 2.5f, North).Run(ForgeTurrets);
            Man(shop, LeftOrigin, "L_Master", 0.05f, 0.4f, North).Run(Watcher(
                (North, Pose.Write, 3f), (-1.3f, Pose.Look, 1.8f), (North, Pose.Write, 2.4f), (1.35f, Pose.Look, 1.8f)));
        }

        private IEnumerator HaulStone(Agent a)
        {
            var o = LeftOrigin;
            var quarry = conveyors.quarry;
            while (true)
            {
                yield return GoTo(a, o, -8.65f, 1.4f, West);
                yield return a.Until(() => quarry.Ready && carvingSlab == null);
                var slab = quarry.Front;
                yield return a.Take(slab, quarry.Take);
                yield return StepTo(a, o, -8.1f, 1.4f);
                yield return Approach(a, o, -6.1f, 1.36f, East, BenchY);
                yield return a.Put(L(-5.05f, BenchY, 1.36f));
                carvingSlab = slab;
            }
        }

        private IEnumerator CarveTiles(Agent a)
        {
            var o = LeftOrigin;
            string[] kinds = { "slow", "dps", "basic", "stun", "curse" };
            while (true)
            {
                yield return a.Until(() => carvingSlab != null);
                var slab = carvingSlab;
                yield return StepTo(a, o, -4.8f, 2.7f);
                a.goal = Pose.Push;
                sim.Move(slab, L(-4.1f, BenchY, 1.66f), 0.9f);
                yield return StepTo(a, o, -4.1f, 2.7f);
                yield return a.Wait(0.3f);
                a.goal = Pose.Work;
                carvingSpark = true;
                yield return a.Wait(4.2f);
                // The tile shows up little by little under the slab, behind the sparks
                var tile = Make("tile", kinds[nextTile++ % kinds.Length], slab.pos);
                tile.scale.y = 0.9f;
                for (float t = 0f; t < 1f; t += sim.dt / 1.6f)
                {
                    slab.scale = new Vector3(1f - t * 0.06f, 1f - t * 0.5f, 1f - t * 0.06f);
                    yield return null;
                }
                tile.scale.y = 1f;
                Recycle(slab);
                yield return a.Wait(1.2f);
                carvingSpark = false;
                carvingSlab = null;
                yield return a.Act(Pose.Write, 0.8f);
                yield return a.Until(() => conveyors.tiles.CanEnter);
                a.goal = Pose.Push;
                var slide = sim.Move(tile, L(-1.7f, 0.65f, 1.3f), 1.5f, o.y + 0.8f);
                yield return StepTo(a, o, -3f, 2.7f);
                while (!slide.done) yield return null;
                conveyors.tiles.Enter(tile);
                a.goal = Pose.Idle;
                yield return StepTo(a, o, -4.2f, 2.95f);
            }
        }

        private IEnumerator BringEssence(Agent a)
        {
            var o = LeftOrigin;
            var atTap = Pose.Reach;
            atTap.torso = 0.1f;
            while (true)
            {
                a.goal = atTap;
                valveOpen = 1f;
                yield return a.Wait(0.5f);
                pouring = true;
                while (essence < 1f)
                {
                    essence = Mathf.Min(1f, essence + sim.dt / 2.6f);
                    yield return null;
                }
                pouring = false;
                yield return a.Wait(0.4f);
                valveOpen = 0f;
                yield return GoTo(a, o, 0.64f, -4.85f, North);
                yield return a.Take(flask);
                yield return Approach(a, o, 2.82f, 0.6f, East, BenchY);
                yield return a.Until(() => assembling == null);
                yield return a.Put(L(3.55f, BenchY, 0.6f));
                flaskOnBench = true;
                yield return a.Until(() => essence <= 0f, Pose.Look);
                yield return a.Wait(0.4f);
                yield return a.Take(flask);
                flaskOnBench = false;
                yield return GoTo(a, o, 0.64f, -4.85f, North);
                yield return a.Put(L(0.64f, 0.8f, -5.62f));
                yield return GoTo(a, o, 0.1f, -4.85f, North);
            }
        }

        private IEnumerator BringParts(Agent a)
        {
            var o = LeftOrigin;
            a.speed = 1.55f;
            while (true)
            {
                yield return GoTo(a, o, 7.44f, -1.8f, North);
                var hot = Make("casting", null, L(7.44f, 0.48f, -3f));
                yield return a.Take(hot);
                yield return GoTo(a, o, 4.6f, -1.1f, South);
                yield return a.Until(() => casting == null && assembling == null);
                yield return Approach(a, o, 4.6f, -0.42f, South, BenchY);
                yield return a.Put(L(4.6f, BenchY, 0.95f));
                casting = hot;
                yield return GoTo(a, o, 4.1f, -3.25f, North);
                var box = Make("gears", null, L(4.1f, 0.48f, -4.2f));
                yield return a.Take(box, null, o.y + 0.7f);
                yield return Approach(a, o, 5.4f, -0.42f, South, BenchY);
                yield return a.Put(L(5.4f, BenchY, 0.55f));
                gears = box;
            }
        }

        private IEnumerator ForgeTurrets(Agent a)
        {
            var o = LeftOrigin;
            string[] kinds = { "fire", "basic", "tesla", "mortar", "purifier", "sniper" };
            while (true)
            {
                yield return a.Until(() => casting != null && gears != null && flaskOnBench);
                yield return StepTo(a, o, 4.6f, 2.2f);
                // The gears go inside the base
                a.goal = Pose.Reach;
                var inside = sim.Move(gears, L(4.6f, BenchY + 0.14f, 0.95f), 0.7f, o.y + BenchY + 0.42f);
                while (!inside.done) yield return null;
                var turret = assembling = Make("turret", kinds[nextTurret++ % kinds.Length], L(4.6f, BenchY, 0.95f));
                a.goal = Pose.Work;
                assemblySpark = true;
                // Grows from the base blow by blow while the flask empties into it
                bool used = false;
                for (float t = 0f; t < 1f; t += sim.dt / 5f)
                {
                    turret.scale.y = 0.36f + 0.64f * (Mathf.Floor(t * 9f) / 9f);
                    essence = Mathf.Max(0f, 1f - t * 1.25f);
                    if (t > 0.2f && !used)
                    {
                        used = true; // only once: a recycled piece may already be in other hands
                        Recycle(gears);
                        Recycle(casting);
                    }
                    yield return null;
                }
                turret.scale.y = 1f;
                essence = 0f;
                assemblySpark = false;
                yield return a.Act(Pose.Write, 0.7f);
                yield return a.Until(() => conveyors.turrets.CanEnter);
                a.goal = Pose.Push;
                var slide = sim.Move(turret, L(6.55f, 0.65f, 0.7f), 1.6f);
                yield return StepTo(a, o, 5.7f, 2.3f);
                while (!slide.done) yield return null;
                conveyors.turrets.Enter(turret);
                casting = gears = assembling = null;
                a.goal = Pose.Idle;
                yield return StepTo(a, o, 4.6f, 2.5f);
            }
        }

        // ---- Depot (right, Loadout) ----

        private void BuildDepot()
        {
            foreach (float y in new[] { 0.32f, 1.6f })
                foreach (float x in ShelfX) slots.Add(new Slot { x = x, y = y });
            Store(0, "basic", -9f);
            Store(2, "fire", -8f);
            Store(3, "sniper", -7f);
            Store(4, "purifier", -6f);
            foreach (var kind in new[] { "basic", "dps", "slow" })
                pile.Add(Make("tile", kind, R(StackX, StackBase + pile.Count * TileH, StackZ)));

            Man(depot, RightOrigin, "R_TurretStocker", -5.7f, 3f, West).Run(StoreTurrets);
            Man(depot, RightOrigin, "R_ChuteTurretDropper", -2.4f, 2.4f, East).Run(DispatchTurrets);
            Man(depot, RightOrigin, "R_TurretInspector", -7.7f, 5.75f, North).Run(InspectTurrets);
            Pair("R_TilePairA_1", "R_TilePairA_2", 7.4f, 3f).Run(PileTiles);
            Pair("R_TilePairB_1", "R_TilePairB_2", 3.4f, 1.6f).Run(DispatchTiles);
            Man(depot, RightOrigin, "R_TileForeman", 6.2f, -3.6f, South).Run(Watcher(
                (0.45f, Pose.Look, 2.2f), (0f, Pose.Write, 2.4f), (-0.7f, Pose.Look, 2.2f)));
        }

        private AgentPair Pair(string one, string two, float x, float z) =>
            new(sim, depot, new HubRig(node(one)), new HubRig(node(two)), RightOrigin.x + x, RightOrigin.z + z);

        private static Vector3 SlotPos(Slot s) => R(s.x, s.y, -4.4f);

        private void Store(int i, string kind, float since)
        {
            slots[i].item = Make("turret", kind, SlotPos(slots[i]));
            slots[i].since = since;
        }

        private IEnumerator StoreTurrets(Agent a)
        {
            var o = RightOrigin;
            var line = conveyors.turrets;
            while (true)
            {
                yield return GoTo(a, o, -6.2f, 4.2f, West);
                yield return a.Until(() => line.Ready && slots.Any(s => s.item == null));
                var turret = line.Front;
                yield return a.Take(turret, line.Take);
                yield return GoTo(a, o, -5.7f, -1.4f, North);
                yield return a.Until(() => shelfTurn == null);
                shelfTurn = a;
                var slot = slots.First(s => s.item == null);
                yield return GoTo(a, o, slot.x, -2.8f, North);
                yield return a.Put(SlotPos(slot));
                slot.item = turret;
                slot.since = sim.now;
                yield return GoTo(a, o, -6.6f, -1.4f);
                shelfTurn = null;
            }
        }

        /// <summary>Takes the turret that has been stored the longest to the chute.</summary>
        private IEnumerator DispatchTurrets(Agent a)
        {
            var o = RightOrigin;
            while (true)
            {
                yield return GoTo(a, o, -3.1f, -1.4f, North);
                yield return a.Until(() => slots.Count(s => s.item != null) > 3 && shelfTurn == null);
                shelfTurn = a;
                var slot = slots.Where(s => s.item != null).OrderBy(s => s.since).First();
                yield return GoTo(a, o, slot.x, -2.8f, North);
                yield return a.Take(slot.item);
                slot.item = null;
                yield return StepTo(a, o, slot.x, -2.2f);
                yield return GoTo(a, o, -3.1f, -1.4f);
                shelfTurn = null;
                yield return Approach(a, o, -2f, 2.4f, East, 1.06f);
                yield return ThrowIn(a);
            }
        }

        /// <summary>Lifts the piece over the curb and lets it fall.</summary>
        private IEnumerator ThrowIn(Agent a)
        {
            yield return a.Hoist(1.12f);
            yield return a.Wait(0.2f);
            var piece = a.item;
            a.item = null;
            conveyors.Drop(piece, Recycle);
            a.liftGoal = 0.5f;
            var watch = Pose.Reach;
            watch.head = 0.45f;
            yield return a.Act(watch, 0.9f);
            a.goal = Pose.Idle;
        }

        private IEnumerator InspectTurrets(Agent a)
        {
            while (true)
            {
                yield return a.Until(() => conveyors.turrets.Ready, Pose.Look);
                yield return a.Act(Pose.Write, 2.6f);
                yield return a.Until(() => !conveyors.turrets.Ready, Pose.Look);
            }
        }

        private IEnumerator PileTiles(Agent a)
        {
            var o = RightOrigin;
            var line = conveyors.tiles;
            while (true)
            {
                yield return GoTo(a, o, 7.75f, 4.4f, 0f);
                yield return a.Until(() => line.Ready && pile.Count < StackMax);
                yield return StepTo(a, o, 9f, 4.4f);
                var tile = line.Front;
                yield return a.Take(tile, line.Take);
                yield return StepTo(a, o, 7.75f, 4.4f);
                yield return a.Hoist(0.55f);
                yield return GoTo(a, o, 7.75f, StackZ, 0f);
                yield return a.Until(() => stackTurn == null);
                stackTurn = a;
                float y = StackBase + pile.Count * TileH;
                yield return a.Hoist(Mathf.Max(0.55f, y + 0.06f));
                yield return StepTo(a, o, StackX, StackZ);
                yield return a.Put(R(StackX, y, StackZ), 0.5f);
                pile.Add(tile);
                yield return StepTo(a, o, 7.75f, StackZ);
                stackTurn = null;
            }
        }

        private IEnumerator DispatchTiles(Agent a)
        {
            var o = RightOrigin;
            while (true)
            {
                yield return GoTo(a, o, 4.6f, StackZ, 0f);
                yield return a.Until(() => pile.Count > 2 && stackTurn == null);
                stackTurn = a;
                yield return StepTo(a, o, StackX, StackZ);
                var tile = pile[^1];
                pile.RemoveAt(pile.Count - 1);
                yield return a.Take(tile);
                yield return StepTo(a, o, 4.6f, StackZ);
                stackTurn = null;
                yield return a.Hoist(0.55f);
                yield return GoTo(a, o, 2.05f, 2.4f, 0f);
                yield return ThrowIn(a);
            }
        }
    }
}
