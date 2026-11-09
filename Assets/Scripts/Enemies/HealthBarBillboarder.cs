using System.Collections.Generic;
using UnityEngine;

[DefaultExecutionOrder(100)]
public class HealthBarBillboarder : MonoBehaviour
{
    private static HealthBarBillboarder instance;

    private readonly List<EnemyHealthBar> bars = new List<EnemyHealthBar>();
    private Camera cam;

    public static int VisibleCount => instance != null ? instance.bars.Count : 0;
    public static HealthBarBillboarder Existing => instance;

    public static HealthBarBillboarder Instance
    {
        get
        {
            if (instance == null && Application.isPlaying)
                instance = new GameObject("HealthBarBillboarder").AddComponent<HealthBarBillboarder>();
            return instance;
        }
    }

    private void Awake()
    {
        if (instance != null && instance != this)
        {
            Destroy(this);
            return;
        }
        instance = this;
    }

    private void OnDestroy()
    {
        if (instance == this) instance = null;
    }

    public void Register(EnemyHealthBar bar)
    {
        if (bar == null || bar.BillboardIndex >= 0) return;
        bar.BillboardIndex = bars.Count;
        bars.Add(bar);
    }

    public void Unregister(EnemyHealthBar bar)
    {
        if (bar == null) return;
        int index = bar.BillboardIndex;
        if (index < 0 || index >= bars.Count || bars[index] != bar) return;
        int last = bars.Count - 1;
        var moved = bars[last];
        bars[index] = moved;
        moved.BillboardIndex = index;
        bars.RemoveAt(last);
        bar.BillboardIndex = -1;
    }

    private void LateUpdate()
    {
        if (cam == null || !cam.isActiveAndEnabled) cam = Camera.main;
        if (cam == null) return;

        Vector3 camPos = cam.transform.position;
        float now = Time.time;
        for (int i = bars.Count - 1; i >= 0; i--)
        {
            var bar = bars[i];
            if (bar == null)
            {
                int last = bars.Count - 1;
                bars[i] = bars[last];
                if (bars[i] != null) bars[i].BillboardIndex = i;
                bars.RemoveAt(last);
                continue;
            }
            if (bar.TickHide(now)) continue;
            var t = bar.BarTransform;
            if (t == null) continue;
            Vector3 dir = t.position - camPos;
            if (dir.sqrMagnitude > 0.0001f) t.rotation = Quaternion.LookRotation(dir, Vector3.up);
        }
    }
}
