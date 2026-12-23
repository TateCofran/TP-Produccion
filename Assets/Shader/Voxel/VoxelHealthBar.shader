Shader "Shadow Realms/Voxel Health Bar"
{
    // Pixel art bar over an enemy. HealthBarBillboarder draws all of them in one call
    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent+50" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }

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

            UNITY_INSTANCING_BUFFER_START(Props)
                UNITY_DEFINE_INSTANCED_PROP(float4, _BarValue) // health, health just lost, shield, flash
                UNITY_DEFINE_INSTANCED_PROP(float4, _BarShape) // width and height in pixels, pixels per block, alpha
                UNITY_DEFINE_INSTANCED_PROP(float4, _BarColor) // color of the health; w: 1 when it can't be hurt now
                UNITY_DEFINE_INSTANCED_PROP(float4, _BarFrame) // color of the frame; w: 1 with side studs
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
                nointerpolation float4 value : TEXCOORD1;
                nointerpolation float4 shape : TEXCOORD2;
                nointerpolation float4 color : TEXCOORD3;
                nointerpolation float4 frame : TEXCOORD4;
            };

            Varyings vert(Attributes v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Varyings o;
                o.value = UNITY_ACCESS_INSTANCED_PROP(Props, _BarValue);
                o.shape = UNITY_ACCESS_INSTANCED_PROP(Props, _BarShape);
                o.color = UNITY_ACCESS_INSTANCED_PROP(Props, _BarColor);
                o.frame = UNITY_ACCESS_INSTANCED_PROP(Props, _BarFrame);
                float2 size = o.shape.xy + 6.0; // 2 of frame and 1 of studs on each side
                o.px = (v.positionOS.xy + 0.5) * size - 3.0;
                o.positionCS = TransformObjectToHClip(float3(v.positionOS.xy * size, 0.0));
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                float2 p = floor(i.px);
                float2 size = i.shape.xy;
                float2 out2 = max(-1.0 - p, p - size); // how many pixels past the inside, minus one
                float beyond = max(out2.x, out2.y);
                float alpha = i.shape.w;

                if (beyond >= 0.0)
                {
                    float2 q = max(0.0, out2 + 1.0);
                    float middle = abs(p.y + 0.5 - size.y * 0.5);
                    bool stud = i.frame.w > 0.5 && q.x > 0.0 && q.x < 3.5 && middle < size.y * 0.5 - 0.5;
                    bool shell = q.x + q.y < 2.5 && max(q.x, q.y) < 1.5 && !(q.x > 0.5 && q.y > 0.5);
                    bool dark = max(q.x, q.y) < 2.5 && q.x + q.y < 3.5;
                    float3 frame = i.frame.rgb * (p.y >= size.y * 0.5 ? 1.15 : 0.8);
                    if (shell || (stud && q.x < 2.5)) return half4(lerp(frame, 1.0, i.value.w * 0.8), alpha);
                    if (dark || stud) return half4(0.008, 0.007, 0.015, alpha * 0.9);
                    discard;
                }

                float x = (p.x + 0.5) / size.x;
                float row = p.y / max(1.0, size.y - 1.0);
                float light = row > 0.99 ? 1.45 : row < 0.01 ? 0.62 : 1.0;
                float gap = step(fmod(p.x + 1.0, i.shape.z), 0.5) * step(p.x, size.x - 1.5);

                float3 col = float3(0.03, 0.02, 0.045) * (row > 0.99 ? 0.5 : 1.0);
                if (x < i.value.y) col = lerp(float3(1.0, 0.86, 0.55), i.color.rgb, 0.15) * light;
                if (x < i.value.x)
                {
                    col = i.color.rgb * light;
                    if (x > i.value.x - i.value.z) col = float3(0.1, 0.62, 1.0) * light;
                    if (i.color.w > 0.5) col = lerp(dot(col, float3(0.3, 0.6, 0.1)), col, 0.35) * 0.7;
                    col *= 1.0 - 0.38 * gap;
                    // The last column of health shines
                    if (x + 1.0 / size.x >= i.value.x) col = lerp(col, 1.0, 0.45);
                }
                col = lerp(col, 1.0, i.value.w * (x < i.value.y ? 0.9 : 0.25));
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }
}
