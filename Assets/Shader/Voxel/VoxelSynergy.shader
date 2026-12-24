Shader "Shadow Realms/Voxel Synergy"
{
    // Everything that glows in the joined tiles, the clashes and the turrets with synergy. GlowMesh.cs says in
    // the vertices what each quad is: a piece of the channel or a cube that moves. Values from tileSynergy.js
    Properties
    {
        _Brightness("Brightness", Range(0, 3)) = 1
        [MainColor] _BaseColor("Color", Color) = (1,1,1,1)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

        HLSLINCLUDE
        #pragma target 3.5
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        CBUFFER_START(UnityPerMaterial)
            float _Brightness;
            half4 _BaseColor;
        CBUFFER_END

        // dps, slow, stun, anti-heal, steam (gamma colours)
        static const float3 GLOW[5] = { float3(1.0, 0.478, 0.122), float3(0.498, 0.878, 1.0), float3(0.957, 0.969, 1.0), float3(0.604, 0.878, 0.361), float3(0.914, 0.933, 0.949) };
        static const float3 DEEP[5] = { float3(0.722, 0.094, 0.0), float3(0.106, 0.580, 0.910), float3(0.663, 0.737, 1.0), float3(0.302, 0.604, 0.125), float3(0.62, 0.68, 0.74) };
        static const float POWER[5] = { 2.1, 1.2, 2.2, 1.5, 0.5 };
        static const float SPEED[5] = { 2.2, 1.1, 7.0, 1.4, 1.0 };
        static const float RISE[5] = { 0.55, 0.22, 0.9, 0.35, 1.0 };

        #define GROUND 0.375

        struct Attributes
        {
            float3 position : POSITION;
            float3 normal : NORMAL;
            float2 kind : TEXCOORD0;
            float4 a : TEXCOORD1;
            float4 b : TEXCOORD2;
            UNITY_VERTEX_INPUT_INSTANCE_ID
        };

        struct Varyings
        {
            float4 positionCS : SV_POSITION;
            float4 flow : TEXCOORD0; // xyz where the pattern is read, w how much the face is lit
            nointerpolation float2 kind : TEXCOORD1;
            float3 normalWS : TEXCOORD2;
            float fog : TEXCOORD3;
        };

        float Hash(float3 p)
        {
            p = frac(p * 0.1031 + 0.137);
            p += dot(p, p.zyx + 31.32);
            return frac((p.x + p.y) * p.z);
        }

        float3 Turn(float3 p, float angle)
        {
            float s, c;
            sincos(angle, s, c);
            return float3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
        }

        float3 Move(float3 p, inout float3 n, int effect, int mode, float4 a, float4 b)
        {
            float t = _Time.y;
            if (mode == 2) // motes
            {
                float base = 0.34375;
                float run = t * RISE[effect] + a.z, k = frac(run);
                if (effect == 2)
                {
                    float step = floor(run);
                    float on = k < 0.22 ? 1.0 : 0.0;
                    float3 size = float3(a.w * 0.8, b.x * (1.0 - k * 3.0), a.w * 0.8) * on;
                    return float3(a.x + (Hash(float3(step, 61, a.z)) - 0.5) * 0.3, base + b.x * 0.4, a.y + (Hash(float3(step, 62, a.z)) - 0.5) * 0.3) + p * size;
                }
                float up = effect == 1 ? 1.0 - k : k;
                float s = a.w * min(1.0, k * 6.0) * (effect == 1 ? min(1.0, (1.0 - k) * 6.0) : 1.0 - k * 0.8);
                return float3(a.x + sin(t + a.z * 9.0) * 0.05, base + up * b.x * (effect == 1 ? 1.6 : 1.0), a.y) + p * s;
            }
            if (mode == 3) // steam: a = index, lane
            {
                float k = frac(t * 0.42 + a.x / 9.0);
                float s = 0.34 * min(1.0, k * 2.2) * min(1.0, (1.0 - k) * 2.5);
                n = Turn(n, k * 1.5 + a.x);
                return float3(sin(k * 4.0 + a.x) * 0.12, GROUND + 0.1 + k * 1.25, a.y * 0.5 + sin(a.x * 2.4) * 0.08) + Turn(p, k * 1.5 + a.x) * s;
            }
            if (mode == 4) // bolt from a needle to the next one: a = y, z, y, z  b = part, bolt
            {
                float step = floor(t * 10.0 + b.y * 4.0);
                float on = Hash(float3(floor(step * 0.5), 91, b.y)) < 0.5 ? 1.0 : 0.0;
                float m = (b.x + 0.5) / 3.0;
                float3 c = float3((Hash(float3(step, 92, b.x + b.y * 3.0)) - 0.5) * 0.3, lerp(a.x, a.z, m) + (Hash(float3(step, 93, b.x)) - 0.5) * 0.15, lerp(a.y, a.w, m));
                return c + p * float3(0.09, 0.09, 0.24) * on;
            }
            if (mode == 5) // bolt across the border: a = part
            {
                float step = floor(t * 9.0);
                float on = Hash(float3(floor(step * 0.25), 94, 1)) < 0.7 ? 1.0 : 0.0;
                return float3((a.x - 1.5) * 0.36, GROUND + 0.55 + (Hash(float3(step, 95, a.x)) - 0.5) * 0.4, (Hash(float3(step, 96, a.x)) - 0.5) * 0.25) + p * float3(0.38, 0.09, 0.09) * on;
            }
            if (mode == 6 || mode == 7) // bubble that bursts into sparks: a = bubble, spark
            {
                float k = frac(t * 0.45 + a.x * 0.37), z = (a.x - 1.0) * 0.52;
                if (mode == 6)
                {
                    float grow = min(1.0, k / 0.7);
                    float s = k < 0.7 ? 0.12 + 0.36 * grow + sin(t * 14.0) * 0.02 * grow : 0.0;
                    return float3(0.0, GROUND + 0.06 + s * 0.5, z) + p * s;
                }
                float far = max(0.0, (k - 0.7) / 0.3), angle = a.y / 6.0 * 6.2831853 + a.x;
                return float3(cos(angle) * far * 0.6, GROUND + 0.25 + sin(far * 3.14159) * 0.6, z + sin(angle) * far * 0.6) + p * (far > 0.0 ? 0.15 * (1.0 - far) : 0.0);
            }
            if (mode == 8) // frame that opens: a = ring, side
            {
                float k = frac(t * 0.55 + a.x * 0.5);
                float r = 0.1 + k * 0.85, thick = 0.1 * (1.0 - k), s = fmod(a.y, 2.0) > 0.5 ? 1.0 : -1.0;
                bool along = a.y < 1.5;
                return float3(along ? s * r : 0.0, GROUND + 0.12, along ? 0.0 : s * r) + p * float3(along ? thick : r * 2.0, thick, along ? r * 2.0 : thick);
            }
            // Ornaments of the turret: a = place, width  b = height, depth, number, seed
            float3 size = float3(a.w, b.x, b.y);
            if (mode == 9)
            {
                float s = 0.75 + 0.45 * abs(sin(t * (6.0 + b.z) + b.w + b.z));
                return a.xyz + float3(0.0, (s - 1.0) * b.x * 0.5, 0.0) + p * size * float3(1.0, s, 1.0);
            }
            if (mode == 10)
            {
                n = Turn(n, t + b.w);
                return a.xyz + float3(0.0, sin(t * 1.6 + b.w) * 0.08, 0.0) + Turn(p * size, t + b.w);
            }
            if (mode == 11)
            {
                float step = floor(t * 9.0 + b.z * 5.0);
                float on = Hash(float3(floor(step * 0.5), 81, b.z)) < 0.3 ? 1.0 : 0.0;
                return a.xyz + float3(0.0, (Hash(float3(step, 82, b.z)) - 0.5) * 0.12, 0.0) + p * size * on;
            }
            if (mode == 12) return a.xyz + p * size * (0.9 + 0.18 * sin(t * 2.4 + b.w + b.z));
            // 13: cubes that turn around the turret
            float turn = t * 0.9 + a.x;
            n = Turn(n, -turn);
            return float3(cos(turn) * 0.95, 0.75 + sin(t * 1.8) * 0.08, sin(turn) * 0.95) + Turn(p * 0.15, -turn);
        }

        Varyings vert(Attributes v)
        {
            UNITY_SETUP_INSTANCE_ID(v);
            Varyings o;
            int effect = (int)(v.kind.x + 0.5), mode = (int)(v.kind.y + 0.5);
            float3 n = v.normal;
            float3 p = mode < 2 ? v.position : Move(v.position, n, effect, mode, v.a, v.b);
            float3 world = TransformObjectToWorld(p);
            o.positionCS = TransformWorldToHClip(world);
            o.normalWS = TransformObjectToWorldNormal(n);
            // The studio works at twice the size of the map
            o.flow = float4(mode == 1 ? p : world * 2.0, 0.78 + 0.22 * o.normalWS.y + 0.08 * o.normalWS.x);
            o.kind = float2(effect, mode);
            o.fog = ComputeFogFactor(o.positionCS.z);
            return o;
        }

        float3 Linear(float3 c) { return pow(c, 2.2); }

        half4 Surface(Varyings i)
        {
            int effect = (int)(i.kind.x + 0.5), mode = (int)(i.kind.y + 0.5);
            float power = POWER[effect];
            float3 glow = Linear(GLOW[effect]), deep = Linear(DEEP[effect]), color;
            if (mode < 2)
            {
                // In blocks and in steps, like the rest of the art
                float2 at = floor(i.flow.xz * 8.0) / 8.0;
                float way = mode == 1 ? max(abs(at.x), abs(at.y)) * 7.0 : dot(at, float2(2.1, 1.3));
                float wave = floor((0.5 + 0.5 * sin(way + _Time.y * SPEED[effect])) * 4.0) / 4.0;
                float2 block = floor(i.flow.xz * 5.333);
                float heat = saturate(wave * 0.75 + Hash(float3(block.x, 3, block.y)) * 0.45 - 0.1);
                color = lerp(deep, glow, heat) * (0.7 + power * 0.55 * heat);
            }
            else color = (glow * 0.6 + deep * power * 0.55) * i.flow.w;
            return half4(MixFog(color * _BaseColor.rgb * _Brightness, i.fog), 1.0);
        }
        ENDHLSL

        Pass
        {
            Name "Forward"
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_fog
            half4 frag(Varyings i) : SV_Target { return Surface(i); }
            ENDHLSL
        }

        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }
            ColorMask R
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            half frag(Varyings i) : SV_Target { return i.positionCS.z; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            half4 frag(Varyings i) : SV_Target { return half4(normalize(i.normalWS), 0.0); }
            ENDHLSL
        }
    }
}
