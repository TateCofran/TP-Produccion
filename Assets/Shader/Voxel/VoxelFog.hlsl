#ifndef VOXEL_FOG_INCLUDED
#define VOXEL_FOG_INCLUDED

// Port of Tools/EnemyStudio/src/fogOfWar.js. FogVoxelRenderer fills everything in this file.
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

TEXTURE2D(_FogMap);   SAMPLER(sampler_FogMap); // per cell: cleared, reward, cursed, aimed at
TEXTURE2D(_FogEdge);  SAMPLER(sampler_FogEdge); // per cell: 1 where the fog ends and fades into the background

float4 _FogWindow;  // world x, z of the map corner; size in cells x, z
float4 _FogGrid;    // cell size, unit (m of the Studio), columns per side, time
float4 _FogWorld;   // from, to (0 Normal, 1 Other), radius of the sweep
float4 _FogOrigin;  // world x, z where the sweep starts
float4 _FogPulse[4]; // x, z, age, strength
float4 _FogMortal[4];
float4 _FogShadow[4];
float4 _FogBack;
float4 _FogGold;
float4 _FogCurse;

#define CELL _FogGrid.x
#define UNIT _FogGrid.y
#define FOG_TIME _FogGrid.w

float FogHash(float2 p)
{
    float3 q = frac(p.xyx * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return frac((q.x + q.y) * q.z);
}

float FogNoise(float2 p)
{
    float2 i = floor(p);
    float2 f = frac(p);
    f = f * f * (3.0 - 2.0 * f);
    return lerp(lerp(FogHash(i), FogHash(i + float2(1, 0)), f.x), lerp(FogHash(i + float2(0, 1)), FogHash(i + 1.0), f.x), f.y);
}

float2 FogUV(float2 xz) { return (xz - _FogWindow.xy) / CELL / _FogWindow.zw; }
float4 FogMapAt(float2 xz) { return SAMPLE_TEXTURE2D_LOD(_FogMap, sampler_FogMap, FogUV(xz), 0); }
float FogFarAt(float2 xz) { return smoothstep(0.05, 0.95, SAMPLE_TEXTURE2D_LOD(_FogEdge, sampler_FogEdge, FogUV(xz), 0).r); }
float FogWorldAt(float2 xz)
{
    return lerp(_FogWorld.y, _FogWorld.x, smoothstep(_FogWorld.z - 2.5 * UNIT, _FogWorld.z, distance(xz, _FogOrigin.xy)));
}

float3 FogRamp(float4 c[4], float t)
{
    float3 a = lerp(c[0].rgb, c[1].rgb, smoothstep(0.0, 0.3, t));
    a = lerp(a, c[2].rgb, smoothstep(0.3, 0.6, t));
    return lerp(a, c[3].rgb, smoothstep(0.6, 0.95, t));
}

#endif
