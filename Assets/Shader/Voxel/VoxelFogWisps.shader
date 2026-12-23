Shader "Shadow Realms/Voxel Fog Wisps"
{
    // Translucent slabs that drift over the fog and vanish over what is cleared
    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent-390" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #include "VoxelFog.hlsl"

            struct Attributes
            {
                float3 positionOS : POSITION;
                float4 wisp : TEXCOORD0; // x, z (0..1 of the window), height, size
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 a : TEXCOORD0; // alpha, world
            };

            Varyings vert(Attributes v)
            {
                Varyings o;
                float2 size = _FogWindow.zw * CELL;
                float2 xz = _FogWindow.xy + frac((v.wisp.xy * size + FOG_TIME * float2(0.42, 0.18) * UNIT) / size) * size;
                float4 m = FogMapAt(xz);
                float gone = max(smoothstep(0.02, 0.4, m.r), max(max(m.g, m.b), m.a));
                float s = v.wisp.w * (0.7 + 0.3 * sin(FOG_TIME * 0.6 + v.wisp.z * 30.0)) * (1.0 - gone);
                o.a = float2((1.0 - gone) * (1.0 - FogFarAt(xz)) * 0.34, FogWorldAt(xz));
                float3 p = v.positionOS * float3(s, 0.1 * step(0.02, s), s * 0.55);
                p.y += v.wisp.z + 0.06 * sin(FOG_TIME * 0.8 + v.wisp.x * 30.0);
                o.positionCS = TransformWorldToHClip(p * UNIT + float3(xz.x, _FogOrigin.z, xz.y));
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                clip(i.a.x - 0.01);
                return half4(lerp(_FogMortal[3].rgb, _FogShadow[3].rgb, i.a.y), i.a.x);
            }
            ENDHLSL
        }
    }
}
