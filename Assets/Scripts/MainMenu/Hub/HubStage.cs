using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowRealms.Hub
{
    /// <summary>
    /// Entrance and hub of the main menu: camera trips, gates, light from outside to inside and everything that moves.
    /// CameraPanelManager asks for each trip and shows the panel when it ends.
    /// </summary>
    [DisallowMultipleComponent]
    public class HubStage : MonoBehaviour
    {
        private const float EnterTime = 3.4f;
        private const float LeaveTime = 2.2f;
        private const float GateAngle = 108f * Mathf.Deg2Rad;

        [SerializeField] private Transform model;
        [SerializeField] private Camera cam;
        [SerializeField] private Light sun;
        [SerializeField] private Light rim;
        [SerializeField, Min(0f)] private float pointLightScale = 1f;

        [Header("Keys of CameraPanelManager")]
        [SerializeField] private string startKey = "CameraStart";
        [SerializeField] private string playKey = "CameraPlay";
        [SerializeField] private string progressionKey = "CameraLab";
        [SerializeField] private string loadoutKey = "CameraMechanic";

        private readonly struct View
        {
            public readonly Vector3 pos, target;

            public View(Vector3 pos, Vector3 target)
            {
                this.pos = pos;
                this.target = target;
            }

            public static View Lerp(View a, View b, float k) => new(Vector3.LerpUnclamped(a.pos, b.pos, k), Vector3.LerpUnclamped(a.target, b.target, k));
        }

        // Same framing as Enemy Studio, already with X mirrored
        private static readonly View Title = new(new Vector3(0f, 4.6f, 21.5f), new Vector3(0f, 6.6f, 2.2f));
        private static readonly View GateMid = new(new Vector3(0f, 2.1f, 4.2f), new Vector3(0f, 2.1f, -6.5f));
        private static readonly View GatePass = new(new Vector3(0f, 2.2f, -1.6f), new Vector3(0f, 2.4f, -12f));
        private static readonly View Play = new(new Vector3(0f, 6.2f, -1.8f), new Vector3(0f, 2.7f, -13.2f));
        private static readonly View Progression = new(new Vector3(42f, 7.6f, 3.2f), new Vector3(42f, 1.5f, -12f));
        private static readonly View Loadout = new(new Vector3(-42f, 7.8f, 3.6f), new Vector3(-42f, 1.5f, -11.6f));

        private readonly Dictionary<string, Transform> nodes = new();
        private readonly List<(Light light, float intensity)> lamps = new();
        private readonly Vector3[] linkTops = new Vector3[4];
        private readonly Vector3[] linkAnchors = new Vector3[4];
        private Transform[] links;
        private Transform gateL, gateR, obelisk, motes, clouds, holoL, holoR;
        private Vector3 cloudsHome;
        private HubHalls halls;
        private Transform cameraPoint;
        private View view = Title;
        private string current;
        private float gate, inside, time, motesYaw, holoLYaw, holoRYaw;

        public bool IsTravelling { get; private set; }

        private void Awake()
        {
            foreach (var t in model.GetComponentsInChildren<Transform>(true)) nodes.TryAdd(t.name, t);
            gateL = Node("Gate_L");
            gateR = Node("Gate_R");
            obelisk = Node("Obelisk");
            motes = Node("Motes");
            clouds = Node("Clouds");
            cloudsHome = clouds.localPosition;
            holoL = Node("Holo_L");
            holoR = Node("Holo_R");
            Node("Pieces").gameObject.SetActive(false);

            links = new Transform[76];
            for (int i = 0; i < links.Length; i++) links[i] = Node($"Link_{i:00}");
            for (int c = 0; c < 4; c++)
            {
                float a = c * Mathf.PI / 2f + Mathf.PI / 4f;
                linkTops[c] = HubSpace.Pos(new Vector3(Mathf.Cos(a) * 1.9f, 12.2f, -12f + Mathf.Sin(a) * 1.9f));
                linkAnchors[c] = HubSpace.Pos(new Vector3(Mathf.Sign(Mathf.Cos(a)) * 0.605f, 2.596f, Mathf.Sign(Mathf.Sin(a)) * 0.605f));
            }

            foreach (var l in model.GetComponentsInChildren<Light>(true)) lamps.Add((l, l.intensity));
            halls = new HubHalls(model, Node);
            ApplyLight();
        }

        private Transform Node(string id) =>
            nodes.TryGetValue(id, out var t) ? t : throw new MissingReferenceException($"[HubStage] '{id}' is not in {model.name}. Export the hub again from Enemy Studio");

        private View ViewOf(string key) => key == playKey ? Play : key == progressionKey ? Progression : key == loadoutKey ? Loadout : Title;

        /// <summary>Takes the camera to the place of <paramref name="key"/>. The first call jumps straight there.</summary>
        public IEnumerator Travel(string key, Transform virtualCamera)
        {
            string from = current;
            current = key;
            cameraPoint = virtualCamera;
            var goal = ViewOf(key);

            if (from == null)
            {
                view = goal;
                inside = gate = key == startKey ? 0f : 1f;
                PlaceCamera();
                yield break;
            }

            IsTravelling = true;
            if (from == startKey && key != startKey) yield return Enter();
            else if (from != startKey && key == startKey) yield return Leave();
            if (key != startKey && key != playKey || from != startKey && key == playKey) yield return Settle(goal);
            IsTravelling = false;
        }

        private static float EaseInOut(float t) => t < 0.5f ? 4f * t * t * t : 1f - Mathf.Pow(-2f * t + 2f, 3f) / 2f;

        /// <summary>From the title, through the gates, to the central hall.</summary>
        private IEnumerator Enter()
        {
            var start = view;
            for (float p = 0f; p < 1f;)
            {
                p = Mathf.Min(1f, p + Delta / EnterTime);
                gate = Mathf.Max(gate, EaseInOut(Mathf.Clamp01(p / 0.48f)));
                if (p < 0.35f)
                {
                    float k = EaseInOut(p / 0.35f);
                    view = View.Lerp(start, GateMid, k);
                    inside = k * 0.25f;
                }
                else if (p < 0.7f)
                {
                    float k = EaseInOut((p - 0.35f) / 0.35f);
                    view = View.Lerp(GateMid, GatePass, k);
                    inside = 0.25f + k * 0.65f;
                }
                else
                {
                    float k = EaseInOut((p - 0.7f) / 0.3f);
                    view = View.Lerp(GatePass, Play, k);
                    inside = 0.9f + k * 0.1f;
                }
                yield return null;
            }
        }

        /// <summary>Back out through the gates, which close behind.</summary>
        private IEnumerator Leave()
        {
            for (float p = 0f; p < 1f;)
            {
                p = Mathf.Min(1f, p + Delta / LeaveTime);
                float k = EaseInOut(p);
                view = k < 0.25f ? View.Lerp(Play, GatePass, k / 0.25f) : k < 0.5f ? View.Lerp(GatePass, GateMid, (k - 0.25f) / 0.25f) : View.Lerp(GateMid, Title, (k - 0.5f) / 0.5f);
                inside = 1f - k;
                gate = 1f - EaseInOut(Mathf.Clamp01((p - 0.5f) / 0.5f));
                yield return null;
            }
        }

        /// <summary>Between halls there is a wall: it cuts and settles from a little higher and further back.</summary>
        private IEnumerator Settle(View goal)
        {
            view = new View(goal.pos + new Vector3(0f, 0.9f, 2.6f), goal.target);
            inside = gate = 1f;
            for (float t = 0f; t < 0.9f; t += Delta)
            {
                view = View.Lerp(view, goal, Mathf.Min(1f, Delta * 4.2f));
                yield return null;
            }
        }

        private static float Delta => Mathf.Min(Time.unscaledDeltaTime, 0.05f);

        private void Update()
        {
            float dt = Delta;
            time += dt;
            halls.Update(dt);

            obelisk.SetLocalPositionAndRotation(new Vector3(0f, 2.65f + Mathf.Sin(time * 1.4f) * 0.14f, -12f), HubSpace.Rot(0f, Mathf.Sin(time * 0.45f) * 0.2f, 0f));
            HangChains();
            motesYaw -= dt * 0.65f;
            holoLYaw += dt * 0.9f;
            holoRYaw -= dt * 0.85f;
            motes.localRotation = HubSpace.Rot(0f, motesYaw, 0f);
            SetHeight(motes, 2.8f + Mathf.Sin(time * 2.1f) * 0.14f);
            holoL.localRotation = HubSpace.Rot(0f, holoLYaw, 0f);
            SetHeight(holoL, 1.75f + Mathf.Sin(time * 2.2f) * 0.08f);
            holoR.localRotation = HubSpace.Rot(0f, holoRYaw, 0f);
            SetHeight(holoR, 1.75f + Mathf.Cos(time * 2.2f) * 0.08f);
            clouds.localPosition = cloudsHome + Vector3.left * (Mathf.Sin(time * 0.12f) * 2.4f);
        }

        private void LateUpdate()
        {
            gateL.localRotation = HubSpace.Rot(0f, gate * GateAngle, 0f);
            gateR.localRotation = HubSpace.Rot(0f, -gate * GateAngle, 0f);
            ApplyLight();
            PlaceCamera();
        }

        private static void SetHeight(Transform t, float y)
        {
            var p = t.localPosition;
            p.y = y;
            t.localPosition = p;
        }

        private void HangChains()
        {
            for (int c = 0; c < 4; c++)
            {
                var top = linkTops[c];
                var bottom = obelisk.localPosition + obelisk.localRotation * linkAnchors[c];
                var rot = Quaternion.FromToRotation(Vector3.up, top - bottom);
                for (int i = 0; i < 19; i++) links[c * 19 + i].SetLocalPositionAndRotation(Vector3.Lerp(top, bottom, i / 18f), rot);
            }
        }

        private void PlaceCamera()
        {
            if (cameraPoint == null) return;
            var pos = view.pos;
            if (current == startKey && !IsTravelling) pos += new Vector3(Mathf.Sin(time * 0.4f) * 0.22f, Mathf.Cos(time * 0.55f) * 0.1f, 0f);
            cameraPoint.SetPositionAndRotation(transform.TransformPoint(pos), Quaternion.LookRotation(transform.TransformDirection(view.target - pos)));
        }

        private static Color Mix(uint a, uint b, float k) => Color.Lerp(Hex(a), Hex(b), k);
        private static Color Hex(uint c) => new Color32((byte)(c >> 16), (byte)(c >> 8), (byte)c, 255);

        /// <summary>RenderSettings takes sRGB colours, so the intensity goes in linear.</summary>
        private static Color Dim(Color c, float intensity) => (c.linear * intensity).gamma;

        private void ApplyLight()
        {
            float k = inside;
            var sky = Mix(0x2e82c8, 0x161b26, k);
            if (cam != null) cam.backgroundColor = sky;
            float ambient = Mathf.Lerp(0.27f, 0.34f, k);
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Dim(Mix(0xe8f4ff, 0xaec4e8, k), ambient);
            RenderSettings.ambientGroundColor = Dim(Mix(0x5c4738, 0x1a1e28, k), ambient);
            RenderSettings.ambientEquatorColor = Color.Lerp(RenderSettings.ambientSkyColor, RenderSettings.ambientGroundColor, 0.5f);
            sun.color = Mix(0xfff5e0, 0xffe4c4, k);
            sun.intensity = Mathf.Lerp(0.85f, 0.6f, k);
            // The ceilings of the side halls would leave them dark: there the sun is only fill light
            sun.shadows = Mathf.Abs(view.pos.x) > 20f ? LightShadows.None : LightShadows.Soft;
            rim.color = Mix(0x7cb8ff, 0x55d8ff, k);
            rim.intensity = Mathf.Lerp(0.2f, 0.4f, k);

            for (int i = 0; i < lamps.Count; i++)
            {
                var (light, intensity) = lamps[i];
                float f = 1f;
                if (light.name.StartsWith("Light_45e8ff")) f = 1f + Mathf.Sin(time * 3f) * 0.15f; // the obelisk
                else if (light.name.StartsWith("Light_45d8ff")) f = 1f + halls.DropGlow * 1.2f; // the chute
                light.intensity = intensity * pointLightScale * f;
            }
        }
    }
}
