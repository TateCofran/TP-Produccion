Shader "Shadow Realms/Voxel Fog Of War"
{
    Properties
    {
        _Veil ("Veil (0 solid, 1 and 2 translucent layers)", Float) = 0
        [Enum(UnityEngine.Rendering.BlendMode)] _SrcBlend ("Src Blend", Float) = 1
        [Enum(UnityEngine.Rendering.BlendMode)] _DstBlend ("Dst Blend", Float) = 0
        [Toggle] _ZWrite ("ZWrite", Float) = 1
    }

    SubShader
    {
        // Drawn after the opaque pass so depth priming and SSAO do not need extra passes
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent-400" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

        Pass
        {
            Name "VoxelFog"
            Tags { "LightMode" = "UniversalForward" }
            Blend [_SrcBlend] [_DstBlend]
            ZWrite [_ZWrite]
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "VoxelFog.hlsl"

            CBUFFER_START(UnityPerMaterial)
                float _Veil;
                float _SrcBlend;
                float _DstBlend;
                float _ZWrite;
            CBUFFER_END

            struct Attributes
            {
                float3 positionOS : POSITION; // column corner around its own axis, y 0..1
                float3 normalOS : NORMAL;
                float2 uv : TEXCOORD0;
                float2 col : TEXCOORD1;       // column centre inside the cell
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv : TEXCOORD0;
                float4 a : TEXCOORD1; // top, rise, hash, world
                float3 b : TEXCOORD2; // far, side, mist
                float3 glow : TEXCOORD3; // reward, cursed, flash while clearing
            };

            Varyings vert(Attributes v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Varyings o;
                float3 cell = float3(UNITY_MATRIX_M._m03, UNITY_MATRIX_M._m13, UNITY_MATRIX_M._m23);
                float2 world = cell.xz + v.col;
                float2 col = world / UNIT; // noise in Studio meters
                float time = FOG_TIME;
                float4 own = FogMapAt(cell.xz);
                float4 soft = FogMapAt(world);
                float rnd = FogHash(floor(world * _FogGrid.z / CELL + 0.01) + 71.0);

                // Big clouds carried by the wind plus small curls, in voxel steps with a soft change
                float2 wind = time * float2(0.16, 0.07);
                float big = FogNoise(col * 0.33 + wind) * 0.68 + FogNoise(col * 0.85 + wind * 1.7 + 9.0) * 0.32;
                float curl = FogNoise(col * 1.9 - time * float2(0.12, 0.2));
                big = smoothstep(0.24, 0.92, big);
                float h = 0.2 + 1.35 * big * big + 0.34 * curl * big + 0.08 * rnd;

                for (int i = 0; i < 4; i++)
                {
                    float ring = distance(world, _FogPulse[i].xy) / UNIT - _FogPulse[i].z * 7.5;
                    h += _FogPulse[i].w * exp(-ring * ring * 1.6 - _FogPulse[i].z * 2.4);
                }

                // Reward: the fog turns around a clearing. Cursed: the rim bristles
                float r = length(v.col) / (CELL * 0.5);
                float hollow = smoothstep(0.95, 0.45, r);
                float zone = max(own.g, own.b);
                float arms = 0.5 + 0.5 * sin(atan2(v.col.y, v.col.x) * 3.0 + r * 4.0 - time * 2.4);
                h = lerp(h, lerp(0.55 + 0.45 * arms, 0.16 + 0.12 * arms, hollow), zone * 0.92);
                h += own.b * (1.0 - hollow) * step(0.6, rnd) * (0.45 + 0.3 * sin(time * 3.4 + rnd * 40.0));
                h *= 1.0 - 0.6 * own.a;

                // Next to what is cleared it goes down like a stair with a jagged end
                float open = soft.r * (1.0 - own.r);
                h *= 1.0 - 0.78 * smoothstep(0.04, 0.46, open);
                float keep = step(open, 0.36 + 0.13 * rnd);

                float far = FogFarAt(world);
                h *= 1.0 - 0.65 * far;
                float s = h * 8.0;
                h = (floor(s) + smoothstep(0.55, 1.0, frac(s))) / 8.0;

                // Clearing: the hole opens from the centre and pushes the cubes out
                float start = r * 0.42 + rnd * 0.26;
                float k = saturate((own.r * 1.02 - start) / 0.3);
                float swell = sin(min(1.0, own.r * 2.2) * 3.14159) * (1.0 - k);
                h *= 1.0 + 0.5 * swell;
                float2 away = normalize(v.col + 0.001);
                float size = keep * (1.0 - k * k);
                float3 p = v.positionOS;
                p.xz *= size;
                p.y = (p.y * (h + _Veil * (0.13 + 0.12 * curl)) * size + k * (0.55 + rnd * 0.5) * (1.0 - k * 0.4)) * UNIT;
                p.xz += v.col + away * k * (0.5 + rnd * 0.7) * UNIT;

                float core = lerp(0.72, 1.0, hollow);
                float mist = smoothstep(0.25, 0.85, FogNoise(col * 0.55 + wind * (2.0 + _Veil) + _Veil * 17.0)) * (1.0 - zone * 0.8) * (1.0 - k) * (1.0 - far);
                o.a = float4(step(0.5, v.normalOS.y), v.positionOS.y * saturate(h / 1.5), rnd, FogWorldAt(world));
                o.b = float3(far, abs(v.normalOS.x), mist);
                o.glow = float3(max(own.g * core, soft.g * 0.55), max(own.b * core, soft.b * 0.55), max(smoothstep(0.0, 0.35, k) * 0.9, swell * 0.45));
                o.uv = v.uv;
                o.positionCS = TransformWorldToHClip(p + cell);
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                float top = i.a.x, rise = i.a.y, rnd = i.a.z, world = i.a.w;
                if (_Veil > 0.5) clip(i.b.z - 0.02);
                float t = floor(rise * 9.0 + 0.52) / 9.0 + (rnd - 0.5) * 0.1;
                float3 col = lerp(FogRamp(_FogMortal, t), FogRamp(_FogShadow, t), world);
                col *= top > 0.5 ? 1.0 : lerp(0.9, 0.8, i.b.y);
                float2 e = step(0.1, i.uv) * step(i.uv, 0.9); // light edge on top of each cube
                col *= top > 0.5 ? lerp(1.07, 1.0, e.x * e.y) : 1.0;

                float beat = 0.82 + 0.18 * sin(FOG_TIME * 2.0);
                col = lerp(col, _FogGold.rgb * (0.7 + 0.5 * rise + 0.25 * top), clamp(i.glow.x * beat, 0.0, 0.85));
                float angry = 0.75 + 0.25 * sin(FOG_TIME * 4.2 + rnd * 6.0);
                col = lerp(col, _FogCurse.rgb * (0.55 + 0.6 * rise + 0.2 * top), clamp(i.glow.y * angry, 0.0, 0.85));
                float3 flash = lerp(float3(0.78, 0.95, 1.0), float3(1.0, 0.72, 0.84), world);
                col = lerp(col, flash * 1.25, saturate(i.glow.z));

                col = lerp(col, _FogBack.rgb, i.b.x);
                if (_Veil > 0.5) return half4(lerp(col, lerp(_FogMortal[3].rgb, _FogShadow[3].rgb, world), 0.45), i.b.z * 0.42);
                return half4(col, 1.0);
            }
            ENDHLSL
        }
    }
}
