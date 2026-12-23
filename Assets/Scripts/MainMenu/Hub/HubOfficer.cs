using System;
using System.Collections.Generic;
using UnityEngine;

namespace ShadowRealms.Hub
{
    /// <summary>Officers of the central hall: a fixed loop of poses, since they do not handle pieces.</summary>
    public class HubOfficer
    {
        private const float Floor = 0.25f;

        private struct Key
        {
            public float t, x, z, yaw, torso, headX, headY, armL, armR, walk;
            public bool linear;
        }

        private readonly HubRig rig;
        private readonly List<Key> keys = new();
        private readonly float phase, offset;
        private float duration;

        private HubOfficer(Transform root, float phase, int index)
        {
            rig = new HubRig(root);
            this.phase = phase;
            offset = index * 1.7f;
        }

        public static List<HubOfficer> Create(Func<string, Transform> node)
        {
            var list = new List<HubOfficer>
            {
                // From the north console to the holographic table and the south console, around the table
                new HubOfficer(node("C_OfficerNormal"), 0f, 0).Route(-1f),
                new HubOfficer(node("C_OfficerOther"), 0.45f, 1).Route(1f),
            };

            var engineer = new HubOfficer(node("C_TubeEngineer"), 0.15f, 2) { duration = 6.4f };
            var atDesk = new Key { x = -1.2f, z = -19.8f, yaw = Mathf.PI, torso = 0.14f, headX = -0.1f, armL = -1f, armR = -1.2f };
            engineer.keys.Add(atDesk);
            engineer.keys.Add(new Key { t = 0.35f, x = 1.2f, z = -19.8f, yaw = Mathf.PI / 2f, walk = 1f, torso = 0.04f, armL = -0.2f, armR = -0.3f });
            engineer.keys.Add(new Key { t = 0.65f, x = 1.2f, z = -19.8f, yaw = Mathf.PI, torso = -0.05f, headX = -0.45f, armL = -0.9f, armR = -1.4f });
            engineer.keys.Add(new Key { t = 0.92f, x = -1.2f, z = -19.8f, yaw = -Mathf.PI / 2f, walk = 1f, torso = 0.04f, armL = -0.2f, armR = -0.3f });
            atDesk.t = 1f;
            engineer.keys.Add(atDesk);
            list.Add(engineer);

            var captain = new HubOfficer(node("C_BridgeCaptain"), 0.5f, 3) { duration = 5.8f };
            var watching = new Key { x = -6f, z = -12f, yaw = Mathf.PI / 2f, torso = 0.02f, headX = -0.18f, armL = -0.9f, armR = -0.2f };
            captain.keys.Add(watching);
            captain.keys.Add(new Key { t = 0.4f, x = -6f, z = -12f, yaw = Mathf.PI / 2f, torso = 0.04f, headX = -0.25f, headY = 0.25f, armL = -0.95f, armR = -1.25f });
            captain.keys.Add(new Key { t = 0.72f, x = -6f, z = -12f, yaw = Mathf.PI / 2f, torso = 0.02f, headX = -0.12f, headY = -0.25f, armL = -0.9f, armR = -0.4f });
            watching.t = 1f;
            captain.keys.Add(watching);
            list.Add(captain);
            return list;
        }

        private HubOfficer Route(float s)
        {
            float yaw = s * Mathf.PI / 2f;
            float inner = s * 8.05f; // free lane between the table and the railing
            float outer = s * 9.6f;

            Stop(outer, -8.2f, 0f, yaw, 0.12f, 0f, -1.1f);
            Stop(outer, -8.2f, 1.6f, yaw, 0.16f, 0.25f, -1.3f);
            Walk(outer, -8.2f, inner, -9.6f, 0.4f);
            Walk(inner, -9.6f, inner, -12f, 0.16f);
            Stop(inner, -12f, 0.4f, yaw, 0.1f, -0.2f, -1.25f);
            Stop(inner, -12f, 1.8f, yaw, 0.14f, 0.3f, -1.35f);
            Walk(inner, -12f, inner, -14.4f, 0.4f);
            Walk(inner, -14.4f, outer, -15.6f, 0.16f);
            Stop(outer, -15.6f, 0.4f, yaw, 0.12f, 0f, -1.1f);
            Stop(outer, -15.6f, 1.8f, yaw, 0.16f, 0f, -1.3f);
            Walk(outer, -15.6f, inner, -14.4f, 0.4f);
            Walk(inner, -14.4f, inner, -9.6f, 0.16f);
            Walk(inner, -9.6f, outer, -8.2f, 0.16f);
            Stop(outer, -8.2f, 0.4f, yaw, 0.12f, 0f, -1.1f);

            for (int i = 0; i < keys.Count; i++)
            {
                var k = keys[i];
                k.t /= duration;
                keys[i] = k;
            }
            return this;
        }

        private void Stop(float x, float z, float time, float yaw, float torso, float headY, float armR)
        {
            duration += time;
            keys.Add(new Key { t = duration, x = x, z = z, yaw = yaw, torso = torso, headY = headY, armL = -1f, armR = armR });
        }

        private void Walk(float x0, float z0, float x1, float z1, float turnTime)
        {
            float yaw = Mathf.Atan2(x1 - x0, z1 - z0);
            var k = new Key { x = x0, z = z0, yaw = yaw, torso = 0.05f, armL = -0.8f, walk = 1f };
            k.t = duration += turnTime;
            keys.Add(k);
            k.t = duration += Vector2.Distance(new Vector2(x0, z0), new Vector2(x1, z1)) / 1.25f;
            k.x = x1;
            k.z = z1;
            k.linear = true;
            keys.Add(k);
        }

        public void Draw(float now)
        {
            float u = Mathf.Repeat(now / duration + phase, 1f);
            int i = 0;
            while (i < keys.Count - 2 && u > keys[i + 1].t) i++;
            Key a = keys[i], b = keys[i + 1];
            float f = Mathf.InverseLerp(a.t, b.t, u);
            if (!b.linear) f = HubSpace.Ease(f);

            float walk = Mathf.Lerp(a.walk, b.walk, f);
            float stride = Mathf.Sin(now * 9f + offset) * 0.6f * walk;
            float yaw = a.yaw + HubSpace.Wrap(b.yaw - a.yaw) * f;
            rig.root.SetLocalPositionAndRotation(
                HubSpace.Pos(new Vector3(Mathf.Lerp(a.x, b.x, f), Floor, Mathf.Lerp(a.z, b.z, f))), HubSpace.Rot(0f, yaw, 0f));
            rig.Stand(Mathf.Abs(stride) * 0.06f, 0f, stride);
            rig.torso.localRotation = HubSpace.Rot(Mathf.Lerp(a.torso, b.torso, f), 0f, 0f);
            rig.head.localRotation = HubSpace.Rot(Mathf.Lerp(a.headX, b.headX, f), Mathf.Lerp(a.headY, b.headY, f), 0f);
            rig.armL.localRotation = HubSpace.Rot(Mathf.Lerp(a.armL, b.armL, f) - stride * 0.25f, 0f, 0f);
            rig.armR.localRotation = HubSpace.Rot(Mathf.Lerp(a.armR, b.armR, f) + stride * 0.25f, 0f, 0f);
        }
    }
}
