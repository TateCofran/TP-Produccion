Shader "Shadow Realms/Voxel Enemy Marker"
{
    // Pixel art sign over the enemies that can't be hurt now. EnemyMarkers draws all of them together
    Properties
    {
        [NoScaleOffset] _MainTex ("Glyph", 2D) = "white" {}
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent+51" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            ZTest Always
            Cull Off

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);

            UNITY_INSTANCING_BUFFER_START(Props)
                UNITY_DEFINE_INSTANCED_PROP(float4, _MarkerColor) // w: how much it shines
            UNITY_INSTANCING_BUFFER_END(Props)

            struct Attributes
            {
                float3 positionOS : POSITION;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 px : TEXCOORD0;
                nointerpolation float4 color : TEXCOORD1;
            };

            static const float Size = 17.0; // 11 of glyph and 3 of plate on each side

            Varyings vert(Attributes v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Varyings o;
                o.color = UNITY_ACCESS_INSTANCED_PROP(Props, _MarkerColor);
                o.px = (v.positionOS.xy + 0.5) * Size;
                o.positionCS = TransformObjectToHClip(v.positionOS);
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                float2 p = floor(i.px);
                float2 edge = min(p, Size - 1.0 - p);
                float corner = edge.x + edge.y;
                if (corner < 2.0) discard;
                float3 tone = i.color.rgb;
                float border = min(edge.x, edge.y);
                if (border < 1.0 || corner < 3.0) return half4(0.008, 0.007, 0.015, 0.95);
                if (border < 2.0 || corner < 4.0) return half4(lerp(tone, 1.0, i.color.w * 0.6) * (p.y > Size * 0.5 ? 1.15 : 0.75), 1.0);
                float glyph = SAMPLE_TEXTURE2D(_MainTex, sampler_PointClamp, (p - 3.0 + 0.5) / 11.0).a;
                bool inside = min(p.x, p.y) >= 3.0 && max(p.x, p.y) < Size - 3.0;
                float3 plate = tone * 0.12 + 0.01;
                return half4(inside && glyph > 0.1 ? lerp(tone, 1.0, 0.55 + 0.45 * i.color.w) : plate, 1.0);
            }
            ENDHLSL
        }
    }
}
