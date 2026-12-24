using UnityEngine;

/// <summary>Swaps the visual of a cell for the one of the zone. It never touches the collider or the anchors.</summary>
[DisallowMultipleComponent]
public sealed class SynergySkin : MonoBehaviour
{
    private const string VisualName = "Visual_Voxel";

    private GameObject original;
    private Transform root;
    private MeshFilter solid, glow;
    private MeshRenderer glowRenderer;

    public ulong Key { get; private set; }

    /// <param name="scale">Size of the models on the map, for the objects that have no visual of their own.</param>
    public void Show(ulong key, SynergyModel model, Material[] ground, Material light, float scale = 0.5f)
    {
        Key = key;
        if (root == null) Create(scale);
        solid.sharedMesh = model.solid;
        solid.GetComponent<MeshRenderer>().sharedMaterials = ground;
        glow.sharedMesh = model.glow;
        glowRenderer.sharedMaterial = light;
        glowRenderer.enabled = model.glow != null;
        root.gameObject.SetActive(true);
        if (original != null) original.SetActive(false);
        if (TryGetComponent<PathCellEffect>(out var path)) path.VisualChanged();
    }

    public void Hide()
    {
        Key = 0;
        if (root != null) root.gameObject.SetActive(false);
        if (original != null) original.SetActive(true);
    }

    private void Create(float scale)
    {
        root = new GameObject("SynergySkin").transform;
        root.SetParent(transform, false);
        root.gameObject.layer = gameObject.layer;

        // Only the cells replace something: a turret keeps its model
        var visual = GetComponent<Turret>() == null ? transform.Find(VisualName) : null;
        if (visual != null)
        {
            original = visual.gameObject;
            root.localPosition = visual.localPosition;
            root.localScale = visual.localScale;
        }
        else root.localScale = Vector3.one * scale;
        // The tiles are turned, but the sides of the model are the ones of the map
        root.rotation = Quaternion.identity;

        solid = Part("Solid", out _);
        glow = Part("Glow", out glowRenderer);
        glowRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        glowRenderer.receiveShadows = false;
    }

    private MeshFilter Part(string partName, out MeshRenderer part)
    {
        var go = new GameObject(partName) { layer = gameObject.layer };
        go.transform.SetParent(root, false);
        part = go.AddComponent<MeshRenderer>();
        return go.AddComponent<MeshFilter>();
    }
}
