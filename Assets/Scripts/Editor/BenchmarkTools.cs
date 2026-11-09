using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.Profiling;
using UnityEditorInternal;
using UnityEngine;

public static class BenchmarkTools
{
    public const string BuildFolder = "../TP-Produccion-Builds/Benchmark";
    public const string ExeName = "ShadowRealmsBenchmark.exe";

    [MenuItem("Tools/Shadow Realms/Benchmark/Build Development Player")]
    public static string BuildDevelopmentPlayer()
    {
        var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();
        var options = new BuildPlayerOptions
        {
            scenes = scenes,
            locationPathName = Path.Combine(BuildFolder, ExeName),
            target = BuildTarget.StandaloneWindows64,
            options = BuildOptions.Development
        };
        var report = BuildPipeline.BuildPlayer(options);
        string result = $"{report.summary.result} in {report.summary.totalTime.TotalSeconds:0}s, errors {report.summary.totalErrors}";
        Debug.Log("[BenchmarkTools] Build " + result);
        return result;
    }

    public static string AnalyzeProfile(string rawPath, int top = 12, int step = 5)
    {
        if (!File.Exists(rawPath)) return "missing " + rawPath;
        ProfilerDriver.ClearAllFrames();
        if (!ProfilerDriver.LoadProfile(rawPath, false)) return "could not load " + rawPath;

        var totals = new Dictionary<string, double>();
        int first = ProfilerDriver.firstFrameIndex;
        int last = ProfilerDriver.lastFrameIndex;
        int frames = 0;
        var children = new List<int>();
        var skip = new HashSet<string> { "PlayerLoop", "Main Thread" };

        for (int f = first; f <= last; f += Mathf.Max(1, step))
        {
            using (var view = ProfilerDriver.GetHierarchyFrameDataView(f, 0, HierarchyFrameDataView.ViewModes.MergeSamplesWithTheSameName, HierarchyFrameDataView.columnTotalTime, false))
            {
                if (view == null || !view.valid) continue;
                frames++;
                Walk(view, view.GetRootItemID(), 0, totals, children, skip);
            }
        }

        var sb = new StringBuilder();
        sb.AppendLine($"frames analyzed={frames}");
        foreach (var kv in totals.OrderByDescending(k => k.Value).Take(top))
            sb.AppendLine($"{kv.Key}: {kv.Value / Mathf.Max(1, frames):0.000} ms/frame");
        return sb.ToString();
    }

    private static void Walk(HierarchyFrameDataView view, int id, int depth, Dictionary<string, double> totals, List<int> buffer, HashSet<string> skip)
    {
        if (depth > 8) return;
        var kids = new List<int>();
        view.GetItemChildren(id, kids);
        foreach (var child in kids)
        {
            string name = view.GetItemName(child);
            float total = view.GetItemColumnDataAsFloat(child, HierarchyFrameDataView.columnTotalTime);
            if (!skip.Contains(name))
            {
                totals.TryGetValue(name, out double current);
                totals[name] = current + total;
            }
            Walk(view, child, depth + 1, totals, buffer, skip);
        }
    }
}
