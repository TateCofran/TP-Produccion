using UnityEngine;
using UnityEngine.UI;

/// <summary>Realm portal drawn block by block: the ring lights up with the charge and the inside spins.</summary>
[RequireComponent(typeof(RawImage))]
public class UiPortal : MonoBehaviour
{
    private const int Side = 40;
    private const float StepsPerSecond = 8f;

    [Tooltip("Half of the ring for each realm. Used in the hub.")]
    [SerializeField] private bool bothRealms;

    private Texture2D texture;
    private Color32[] pixels;
    private int drawnStep = -1;
    private float charge = 1f;
    private Color tone = Color.white;

    private bool hot;

    /// <summary>The mouse is over it: brighter and faster.</summary>
    public bool Hot
    {
        set
        {
            if (hot == value) return;
            hot = value;
            drawnStep = -1;
        }
    }

    public bool BothRealms { get => bothRealms; set => bothRealms = value; }

    public static UiPortal Create(RectTransform rt, bool both)
    {
        rt.gameObject.AddComponent<RawImage>().raycastTarget = false;
        var portal = rt.gameObject.AddComponent<UiPortal>();
        portal.bothRealms = both;
        return portal;
    }

    public void Show(Color realm, float ringCharge)
    {
        ringCharge = Mathf.Floor(Mathf.Clamp01(ringCharge) * 24f) / 24f;
        if (tone == realm && Mathf.Approximately(charge, ringCharge)) return;
        tone = realm;
        charge = ringCharge;
        drawnStep = -1;
    }

    private void Awake()
    {
        texture = new Texture2D(Side, Side, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp, hideFlags = HideFlags.DontSave };
        pixels = new Color32[Side * Side];
        GetComponent<RawImage>().texture = texture;
    }

    private void OnDestroy()
    {
        if (texture != null) Destroy(texture);
    }

    private void Update()
    {
        int step = Mathf.FloorToInt(Time.unscaledTime * StepsPerSecond * (hot ? 2f : 1f));
        if (step == drawnStep) return;
        drawnStep = step;
        Draw(step);
    }

    private void Draw(int step)
    {
        Color dark = VoxelArt.Hex("#0b0a12"), stone = VoxelArt.Hex("#34324a");
        for (int y = 0; y < Side; y++)
            for (int x = 0; x < Side; x++)
            {
                float dx = x - Side / 2f + 0.5f, dy = y - Side / 2f + 0.5f;
                float r = Mathf.Sqrt(dx * dx + dy * dy);
                int at = (Side - 1 - y) * Side + x;
                if (r >= 19.8f)
                {
                    pixels[at] = default;
                    continue;
                }
                float turn = Mathf.Repeat(Mathf.Atan2(dx, -dy) / (Mathf.PI * 2f), 1f);
                float h = VoxelArt.Hash(x, y, 2);
                Color color = !bothRealms ? tone : x < Side / 2 ? UiKit.NormalColor : UiKit.OtherColor;
                if (r > 18.6f) pixels[at] = dark;
                else if (r > 14.2f)
                {
                    int block = Mathf.FloorToInt(turn * 24f);
                    bool seam = turn * 24f % 1f < 0.14f;
                    bool lit = (block + 0.5f) / 24f <= charge;
                    pixels[at] = seam ? (Color32)dark
                        : lit ? VoxelArt.Shade(color, (VoxelArt.Hash(block, 1, 4) - 0.5f) * 0.3f + (r > 17.4f ? 0.3f : r < 15.3f ? -0.3f : 0f) + (hot ? 0.28f : 0f))
                        : VoxelArt.Shade(stone, (h - 0.5f) * 0.2f - (r < 15.3f ? 0.3f : 0f));
                }
                else
                {
                    // Dark in the middle so the text on top can be read
                    float swirl = Mathf.Sin(turn * Mathf.PI * 6f + r * 0.7f - step * 0.45f) + (h - 0.5f) * 0.9f;
                    float k = -0.9f + Mathf.Max(0f, (r - 7f) / 7f) * (swirl > 0.35f ? (hot ? 0.75f : 0.42f) : 0.1f);
                    pixels[at] = VoxelArt.Shade(color, Mathf.Min(hot ? -0.2f : -0.42f, k));
                }
            }
        texture.SetPixels32(pixels);
        texture.Apply(false);
    }
}
