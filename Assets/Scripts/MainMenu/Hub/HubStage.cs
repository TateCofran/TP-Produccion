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
        private const float ArriveTime = 0.95f;
        private const float SideStep = 5.5f; // meters that the camera moves on each side of the wall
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
        private readonly Transform[] wellMotes = new Transform[18];
        private Transform gateL, gateR, obelisk, motes, clouds, holoL, holoR;
        private Vector3 cloudsHome;
        private HubHalls halls;
        private Transform cameraPoint;
        private View view = Title;
        private HubWipe wipe;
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
            for (int i = 0; i < wellMotes.Length; i++) wellMotes[i] = Node($"WellMote_{i:00}");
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

        /// <summary>
        /// Takes the camera to the place of <paramref name="key"/>. The first call jumps straight there.
        /// <paramref name="arriving"/> is called a bit before the end, for the panel.
        /// </summary>
        public IEnumerator Travel(string key, Transform virtualCamera, System.Action arriving)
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
                arriving();
                yield break;
            }

            IsTravelling = true;
            if (from == startKey && key == playKey) yield return Enter(arriving);
            else if (from == playKey && key == startKey) yield return Leave(arriving);
            else if (from != key)
            {
                yield return Cross(from, key);
                // From a side hall there is no way out: it goes through the central one
                if (key == startKey) yield return Leave(arriving);
                else
                {
                    arriving();
                    yield return Arrive(goal, SideOf(from, key));
                }
            }
            else arriving();
            IsTravelling = false;
        }

        private static float EaseInOut(float t) => t < 0.5f ? 4f * t * t * t : 1f - Mathf.Pow(-2f * t + 2f, 3f) / 2f;

        /// <summary>From the title, through the gates, to the central hall.</summary>
        private IEnumerator Enter(System.Action arriving)
        {
            var start = view;
            bool told = false;
            for (float p = 0f; p < 1f;)
            {
                p = Mathf.Min(1f, p + Delta / EnterTime);
                if (!told && p > 0.84f)
                {
                    told = true;
                    arriving();
                }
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
        private IEnumerator Leave(System.Action arriving)
        {
            bool told = false;
            for (float p = 0f; p < 1f;)
            {
                p = Mathf.Min(1f, p + Delta / LeaveTime);
                if (!told && p > 0.7f)
                {
                    told = true;
                    arriving();
                }
                float k = EaseInOut(p);
                view = k < 0.25f ? View.Lerp(Play, GatePass, k / 0.25f) : k < 0.5f ? View.Lerp(GatePass, GateMid, (k - 0.25f) / 0.25f) : View.Lerp(GateMid, Title, (k - 0.5f) / 0.5f);
                inside = 1f - k;
                gate = 1f - EaseInOut(Mathf.Clamp01((p - 0.5f) / 0.5f));
                yield return null;
            }
        }

        private int SideOf(string from, string to) => ViewOf(to).pos.x >= ViewOf(from).pos.x ? 1 : -1;

        private static View Shifted(View v, float x, float turn) => new(v.pos + new Vector3(x, 0f, 0f), v.target + new Vector3(x + turn, 0f, 0f));

        /// <summary>Between halls there is a wall: the camera speeds up to one side until the columns cover the screen.</summary>
        private IEnumerator Cross(string from, string to)
        {
            if (wipe == null) wipe = HubWipe.Create(FindFirstObjectByType<HubTabs>(FindObjectsInactive.Include).GetComponentInParent<Canvas>(true).rootCanvas);
            int side = SideOf(from, to);
            var start = view;
            var closing = wipe.Close(side);
            for (float t = 0f; closing.MoveNext(); t += Delta)
            {
                float k = Mathf.Min(1f, t / 0.3f);
                view = Shifted(start, side * SideStep * k * k, side * 2f * k * k);
                yield return null;
            }
            inside = gate = 1f;
            view = Play;
            wipe.Open();
        }

        /// <summary>It comes in with the speed it had and slows down at its place.</summary>
        private IEnumerator Arrive(View goal, int side)
        {
            inside = gate = 1f;
            for (float t = 0f; t < 1f;)
            {
                float left = 1f - t;
                left *= left * left;
                view = Shifted(goal, -side * SideStep * left, side * 2f * left);
                yield return null;
                t = Mathf.Min(1f, t + Delta / ArriveTime);
            }
            view = goal;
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
            MoveWellMotes();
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

        /// <summary>From the bottom of the well to the tip of the crystal, as placeWellMotes in Enemy Studio.</summary>
        private void MoveWellMotes()
        {
            for (int i = 0; i < wellMotes.Length; i++)
            {
                float f = Mathf.Repeat(time * 0.16f + i / (float)wellMotes.Length, 1f);
                float a = i * 2.4f + f * 7f, r = 1.05f * (1f - f * f);
                wellMotes[i].SetLocalPositionAndRotation(HubSpace.Pos(new Vector3(Mathf.Cos(a) * r, -4.6f + f * 6.5f, -12f + Mathf.Sin(a) * r)), HubSpace.Rot(f * 5f, f * 7f, 0f));
            }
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
