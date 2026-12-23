Shader "Shadow Realms/Voxel Range"
{
    // Range of a turret: a circle of ground pixels with moving dashes and a soft dithered fill
    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent-300" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

        HLSLINCLUDE
        #pragma target 3.5
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        float4 _RangeColor;
        float4 _RangeCenter; // x, z, pixel size, time
        float4 _RangeShape;  // radius, fill, alpha

        struct Varyings
        {
            float4 positionCS : SV_POSITION;
            float2 xz : TEXCOORD0;
        };

        Varyings vert(float3 positionOS : POSITION)
        {
            Varyings o;
            float3 world = TransformObjectToWorld(positionOS);
            o.xz = world.xz;
            o.positionCS = TransformWorldToHClip(world);
            return o;
        }

        half4 Range(float2 xz, float fill)
        {
            float px = _RangeCenter.z, time = _RangeCenter.w, radius = _RangeShape.x;
            float2 cell = floor(xz / px); // the pixels belong to the ground: they do not move with the turret
            float2 p = (cell + 0.5) * px - _RangeCenter.xy;
            float d = length(p);
            float inside = radius - d;
            clip(inside + px * 1.5);
            if (inside < 0.0) return half4(0.02, 0.02, 0.05, 0.5); // dark outline, to read it over any ground

            float dashes = max(8.0, round(radius * 3.0));
            float along = frac(atan2(p.y, p.x) / 6.2831853 * dashes + time * 0.5);
            float dash = step(along, 0.6);
            float rim = step(inside, px * lerp(1.0, 3.0, dash));
            float inner = step(abs(inside - px * 4.5), px * 0.5) * (1.0 - dash);

            // Checkered and stronger toward the edge in three steps, with a wave that leaves from the turret
            float grow = floor(saturate(d / radius) * 3.0) / 3.0;
            float checker = fmod(abs(cell.x + cell.y), 2.0);
            float wave = frac(time * 0.4);
            float ring = step(abs(d - wave * radius), px * 1.5) * (1.0 - wave);
            float body = fill * (checker * (0.05 + 0.2 * grow) + 0.22 * ring);

            float3 col = lerp(_RangeColor.rgb, 1.0, rim * dash * 0.15);
            return half4(col, max(max(rim * lerp(0.35, 1.0, dash), inner * 0.45 * step(0.01, fill)), body));
        }
        ENDHLSL

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Off

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Varyings i) : SV_Target
            {
                half4 c = Range(i.xz, _RangeShape.y);
                c.a *= _RangeShape.z;
                return c;
            }
            ENDHLSL
        }

        // The part behind the fog or a turret stays visible, but weaker
        Pass
        {
            Tags { "LightMode" = "SRPDefaultUnlit" }
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            ZTest Greater
            Cull Off

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Varyings i) : SV_Target
            {
                half4 c = Range(i.xz, 0.0);
                c.a *= _RangeShape.z * 0.4;
                return c;
            }
            ENDHLSL
        }
    }
}
