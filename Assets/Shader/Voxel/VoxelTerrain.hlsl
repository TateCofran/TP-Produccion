#ifndef VOXEL_TERRAIN_INCLUDED
#define VOXEL_TERRAIN_INCLUDED

// Ground of the map on top of URP Lit. RealmTerrain fills the globals; with all of them at 0 it looks like the Mortal realm.
#include "Packages/com.unity.render-pipelines.universal/Shaders/LitInput.hlsl"

float4 _RealmWave;    // from, to (0 Mortal, 1 Shadow), radius of the wave, glow of its front
float4 _RealmOrigin;  // world x, z where the wave starts
float _RealmFocus;    // 0 building, 1 enemies on the map

// Look of the zone that leaves (0) and of the one that arrives (1). ZoneController fills them; without it nothing changes.
float4 _ZoneRamp[6];  // three tones of grass each
float4 _ZoneStone[2];
float4 _ZoneVeil[2];
float4 _ZoneDeep[2];
float4 _ZoneFlags;    // paint the grass (0, 1), map split in two realms (0, 1)
float4 _ZoneWave;     // world x, z where it starts, radius, on
float4 _ZoneGlow;     // front of the wave, and if it is moving

#define GROUND_Y 0.375        // top of the ground, in mesh units
#define VOXEL_WORLD 0.03125   // side of a voxel on the map, in meters
#define TRENCH_BLOCK 0.125    // the broken ground misses blocks of 4 voxels
#define TRENCH_DEEP 0.09375

float TerrainHash(float3 p)
{
    p = frac(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return frac((p.x + p.y) * p.z);
}

float TerrainNoise(float3 p)
{
    float3 i = floor(p);
    float3 f = frac(p);
    f = f * f * (3.0 - 2.0 * f);
    float4 low = float4(TerrainHash(i), TerrainHash(i + float3(1, 0, 0)), TerrainHash(i + float3(0, 0, 1)), TerrainHash(i + float3(1, 0, 1)));
    float4 high = float4(TerrainHash(i + float3(0, 1, 0)), TerrainHash(i + float3(1, 1, 0)), TerrainHash(i + float3(0, 1, 1)), TerrainHash(i + 1.0));
    float4 y = lerp(low, high, f.y);
    return lerp(lerp(y.x, y.y, f.x), lerp(y.z, y.w, f.x), f.z);
}

// Broken ground of the Shadow realm. Same rules as realmGround.js in Enemy Studio: change both.
float GroundNoise(float2 p)
{
    float2 i = floor(p);
    float2 f = frac(p);
    f = f * f * (3.0 - 2.0 * f);
    float2 near = float2(TerrainHash(float3(i.x, 0, i.y)), TerrainHash(float3(i.x + 1, 0, i.y)));
    float2 far = float2(TerrainHash(float3(i.x, 0, i.y + 1)), TerrainHash(float3(i.x + 1, 0, i.y + 1)));
    float2 z = lerp(near, far, f.y);
    return lerp(z.x, z.y, f.x);
}

/// Slab of a block. Measured in squares and three blocks at a time: the borders are straight runs with elbows.
float SlabOf(float2 b)
{
    float2 p = floor(b / 3.0) / 3.0;
    float2 i = floor(p);
    float best = 9.0, id = 0.0;
    for (int x = -1; x <= 1; x++)
        for (int y = -1; y <= 1; y++)
        {
            float2 c = i + float2(x, y);
            float2 d = abs(p - c - float2(TerrainHash(float3(c, 3.0)), TerrainHash(float3(c, 11.0))));
            float m = max(d.x, d.y);
            if (m < best) { best = m; id = TerrainHash(float3(c, 19.0)); }
        }
    return id;
}

/// 1 where the block is missing: on the border between two slabs, and only in some places
float Trench(float2 b)
{
    [branch] if (GroundNoise(b * 0.09 + 31.0) < 0.5) return 0.0;
    float id = SlabOf(b);
    return max(step(0.0001, abs(id - SlabOf(b + float2(1, 0)))), step(0.0001, abs(id - SlabOf(b + float2(0, 1)))));
}

/// The mesh stays flat: the eye ray goes down to the wall or to the floor of the trench
void TrenchSurface(float3 positionWS, float3 deep, inout float3 albedo, inout float3 glow)
{
    [branch] if (Trench(floor(positionWS.xz / TRENCH_BLOCK)) < 0.5) return;
    float3 ray = -GetWorldSpaceNormalizeViewDir(positionWS);
    float2 slide = ray.xz / max(-ray.y, 0.001) * TRENCH_DEEP;
    float2 low = positionWS.xz + slide;
    glow = 0.0;
    if (Trench(floor((positionWS.xz + slide * 0.5) / TRENCH_BLOCK)) < 0.5)
    {
        albedo = float3(0.115, 0.080, 0.090);
        return;
    }
    if (Trench(floor(low / TRENCH_BLOCK)) < 0.5)
    {
        albedo = float3(0.036, 0.022, 0.044);
        glow = deep * 0.137;
        return;
    }
    float2 voxel = floor(low / VOXEL_WORLD);
    float2 block = floor(low / TRENCH_BLOCK);
    float beat = floor((0.5 + 0.5 * sin(_Time.y * 1.3 + TerrainHash(float3(block.x, 7, block.y)) * 6.28)) * 4.0) / 4.0;
    albedo = float3(0.012, 0.006, 0.02);
    glow = TerrainHash(float3(voxel.x, 5, voxel.y)) < 0.3 ? deep * (0.45 + 0.75 * beat) : deep * 0.147;
}

// Palette groups, read from the colour itself (gamma values)
float3 ToGamma(float3 c) { return pow(max(c, 0.0), 1.0 / 2.2); }
float Saturation(float3 c)
{
    float hi = max(c.r, max(c.g, c.b));
    return (hi - min(c.r, min(c.g, c.b))) / max(hi, 0.001);
}
float IsGrass(float3 c, float sat) { return step(c.r, c.g - 0.02) * step(c.b, c.g - 0.02) * step(sat, 0.56); }
float IsPetal(float3 c, float sat) { return saturate(step(0.8, min(c.r, min(c.g, c.b))) + step(0.6, sat) * step(c.g, c.r)); }

/// Grass, stems and flowers sway; stones and mud stay still. The higher the voxel, the more it moves.
float3 TerrainWind(float3 positionOS, float2 uv)
{
#if defined(_GRASS)
    float rise = positionOS.y - GROUND_Y - 0.01;
    if (rise <= 0.0) return positionOS;
    float3 c = ToGamma(SAMPLE_TEXTURE2D_LOD(_BaseMap, sampler_BaseMap, uv, 0).rgb);
    float sat = Saturation(c);
    float soft = IsGrass(c, sat);
    if (soft < 0.5) return positionOS;
    float3 world = TransformObjectToWorld(positionOS);
    float t = _Time.y;
    float gust = 0.35 + 0.65 * smoothstep(0.35, 0.8, TerrainNoise(float3(world.x * 0.45 - t * 0.8, 3.0, world.z * 0.45 - t * 0.35)));
    float sway = sin(t * 2.6 + world.x * 2.1 + world.z * 1.4) * 0.6 + 0.4;
    float push = rise * rise * 0.55 * gust * sway;
    world.xz += float2(0.9, 0.45) * push;
    return TransformWorldToObject(world);
#else
    return positionOS;
#endif
}

float3 DeadGrass(float light)
{
    float3 dark = float3(0.024, 0.019, 0.034);
    float3 mid = float3(0.078, 0.060, 0.092);
    float3 pale = float3(0.250, 0.200, 0.270);
    return light < 0.32 ? lerp(dark, mid, saturate(light / 0.32)) : lerp(mid, pale, saturate((light - 0.32) / 0.25));
}

/// Grass of the zone with the light and shade of the original voxel
float3 ZoneGrass(float light, int zone)
{
    float3 dark = _ZoneRamp[zone * 3].rgb, mid = _ZoneRamp[zone * 3 + 1].rgb, pale = _ZoneRamp[zone * 3 + 2].rgb;
    return light < 0.35 ? lerp(dark, mid, saturate((light - 0.18) / 0.17)) : lerp(mid, pale, saturate((light - 0.35) / 0.17));
}

void TerrainSurface(float2 uv, float3 positionWS, float3 normalWS, inout SurfaceData s)
{
    float3 base = s.albedo;
    float3 c = ToGamma(base);
    float sat = Saturation(c);
    float light = dot(c, float3(0.3, 0.59, 0.11));
    float grass = 0.0;

    // The front of the wave turns whole blocks, not a smooth line
    float3 blocks = floor((positionWS + normalWS * -0.002) / (VOXEL_WORLD * 4.0));
    float away = distance(positionWS.xz, _RealmOrigin.xy) + (TerrainHash(blocks) - 0.5) * 1.1;
    float passed = step(away, _RealmWave.z);
    float shadow = lerp(_RealmWave.x, _RealmWave.y, passed);

    // The zone also changes whole blocks
    float zoneAway = distance((blocks.xz + 0.5) * VOXEL_WORLD * 4.0, _ZoneWave.xy) + (TerrainHash(blocks + 17.0) - 0.5) * 0.8;
    int zone = zoneAway < _ZoneWave.z ? 1 : 0;
    float split = zone ? _ZoneFlags.w : _ZoneFlags.z;
    float seam = (blocks.x + 0.5) * VOXEL_WORLD * 4.0 - _RealmOrigin.x + (TerrainHash(float3(9.0, 4.0, floor(blocks.z / 4.0))) - 0.5) * 0.75;
    shadow = lerp(shadow, step(seam, 0.0), split);
    float3 veil = lerp(1.0, _ZoneVeil[zone].rgb, _ZoneWave.w);
    float3 deep = lerp(float3(0.36, 0.10, 0.95), _ZoneDeep[zone].rgb, _ZoneWave.w);
#if defined(_GRASS)
    base = lerp(base, ZoneGrass(light, zone), IsGrass(c, sat) * (zone ? _ZoneFlags.y : _ZoneFlags.x));
    float plain = 1.0 - max(IsGrass(c, sat), IsPetal(c, sat));
#else
    float plain = 1.0;
#endif
    base *= lerp(1.0, lerp(_ZoneStone[zone].rgb, 1.0, smoothstep(0.44, 0.56, sat)), plain * _ZoneWave.w);

    // Stone and dirt go cold; effect colours (lava, ice, poison) keep theirs because they are information
    float neutral = 1.0 - smoothstep(0.44, 0.56, sat);
    float3 other = lerp(base, base * float3(0.66, 0.58, 0.82), neutral);
    float3 glow = 0.0;

#if defined(_GRASS)
    grass = IsGrass(c, sat);
    float petal = IsPetal(c, sat);
    float3 local = TransformWorldToObject(positionWS);
    other = lerp(other, DeadGrass(light) * veil, grass);
    float3 bloom = sat > 0.5 ? float3(0.10, 0.62, 0.66) : float3(0.34, 0.20, 0.95);
    other = lerp(other, bloom, petal);
    glow += bloom * petal * 0.9;

    if (shadow > 0.5 && normalWS.y > 0.5 && abs(local.y - GROUND_Y) < 0.02) TrenchSurface(positionWS, deep, other, glow);
#endif

    s.albedo = lerp(base, other, shadow);
    s.emission += glow * shadow;

    // Enemies on the map: the ground steps back
    float3 dim = lerp(dot(s.albedo, float3(0.3, 0.59, 0.11)).xxx, s.albedo, 0.8) * 0.72;
    s.albedo = lerp(s.albedo, dim, _RealmFocus * (grass > 0.5 ? 1.0 : 0.3 * neutral));

    float front = passed * saturate(1.0 - (_RealmWave.z - away) / 1.3) * _RealmWave.w;
    s.emission += lerp(float3(0.35, 0.9, 0.5), float3(0.62, 0.25, 1.0), _RealmWave.y) * front * front * 1.4;
    s.emission += _ZoneGlow.rgb * _ZoneGlow.a * (1.0 - smoothstep(0.0, 0.55, abs(zoneAway - _ZoneWave.z)));
}

#endif
