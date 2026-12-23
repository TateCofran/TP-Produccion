using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
public class AuraVisual : MonoBehaviour
{
    [SerializeField] private Color color = new Color(1f, 0.8f, 0.3f, 0.6f);
    [SerializeField, Min(0.005f)] private float linkWidth = 0.025f;

    private readonly RangeDisc ring = new();
    private readonly List<LineRenderer> links = new();
    private Material material;
    private Turret turret;
    private bool hasRadius;

    public void SetColor(Color c) => color = c;

    private void Awake()
    {
        turret = GetComponent<Turret>();
    }

    public void SetRadius(float newRadius)
    {
        ring.Show(newRadius);
        hasRadius = true;
    }

    private bool IsSelected => turret != null && TurretInfoPanel.Instance != null && TurretInfoPanel.Instance.Current == turret;

    private void LateUpdate()
    {
        if (!hasRadius) return;
        // While it is selected its range already draws the same circle
        ring.Draw(transform.position, IsSelected ? Color.clear : color, 0f);
    }

    public void SetLinks(IReadOnlyList<Transform> targets)
    {
        int needed = IsSelected && targets != null ? targets.Count : 0;

        while (links.Count < needed) links.Add(CreateLine("AuraLink", linkWidth));
        for (int i = 0; i < links.Count; i++)
        {
            bool on = i < needed && targets[i] != null;
            links[i].enabled = on;
            if (!on) continue;
            float y = GroundY() + 0.5f;
            links[i].SetPosition(0, new Vector3(transform.position.x, y, transform.position.z));
            links[i].SetPosition(1, new Vector3(targets[i].position.x, y, targets[i].position.z));
        }
    }

    // Turrets stand on top of the cell (BaseAnchor is at their origin), so their own height is the ground.
    private float GroundY() => transform.position.y;

    private LineRenderer CreateLine(string name, float lineWidth)
    {
        var go = new GameObject(name);
        go.transform.SetParent(transform, false);
        var lr = go.AddComponent<LineRenderer>();
        lr.useWorldSpace = true;
        lr.widthMultiplier = lineWidth;
        lr.positionCount = 2;
        lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        lr.receiveShadows = false;
        if (material == null) material = new Material(Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
        lr.sharedMaterial = material;
        lr.startColor = color;
        lr.endColor = color;
        return lr;
    }

    private void OnDestroy()
    {
        if (material != null) Destroy(material);
    }
}
