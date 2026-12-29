Shader "Shadow Realms/Voxel Aura Ring"
{
    Properties
    {
        [HDR] _MainColor ("Ring Main Color", Color) = (0.35, 1.5, 0.55, 0.85)
        [HDR] _AccentColor ("Ring Accent Color", Color) = (1.4, 1.25, 0.25, 0.95)
        _InnerRadius ("Inner Radius", Range(0.05, 0.9)) = 0.55
        _OuterRadius ("Outer Radius", Range(0.1, 1.0)) = 0.95
        _Segments ("Pattern Segments", Range(3, 24)) = 8.0
        _SpinSpeed ("Spin Speed", Range(-8, 8)) = 2.2
        _PulseSpeed ("Pulse Speed", Range(0, 10)) = 3.5
        _ChevronStyle ("Chevron Style (0 Rune, 1 Chevron)", Range(0, 1)) = 1.0
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Transparent"
            "Queue" = "Transparent+2"
            "RenderPipeline" = "UniversalPipeline"
            "IgnoreProjector" = "True"
        }

        Pass
        {
            Name "VoxelAuraForward"
            Tags { "LightMode" = "UniversalForward" }

            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Off

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _MainColor;
                half4 _AccentColor;
                float _InnerRadius;
                float _OuterRadius;
                float _Segments;
                float _SpinSpeed;
                float _PulseSpeed;
                float _ChevronStyle;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings vert(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);
                VertexPositionInputs pos = GetVertexPositionInputs(input.positionOS.xyz);
                output.positionCS = pos.positionCS;
                output.uv = input.uv;
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);

                float2 p = input.uv * 2.0 - 1.0;
                float r = length(p);
                if (r > 1.0 || r < _InnerRadius * 0.7) discard;

                float angle = atan2(p.y, p.x) + _Time.y * _SpinSpeed;
                float radialT = saturate((r - _InnerRadius) / max(0.001, _OuterRadius - _InnerRadius));

                // Sharp cel-shaded ring borders
                float ringMask = smoothstep(_InnerRadius, _InnerRadius + 0.04, r) * (1.0 - smoothstep(_OuterRadius - 0.04, _OuterRadius, r));
                float borderRim = smoothstep(0.80, 0.92, radialT) + (1.0 - smoothstep(0.08, 0.20, radialT));

                // Chevron or segmented rune pattern
                float chevronShift = abs(radialT - 0.5) * 1.4 * _ChevronStyle;
                float wave = sin(angle * _Segments + chevronShift * 6.28318);
                half pattern = smoothstep(0.05h, 0.28h, (half)wave);

                half pulse = 0.85h + 0.15h * sin(_Time.y * _PulseSpeed);
                half3 col = lerp(_MainColor.rgb, _AccentColor.rgb, saturate(pattern * 0.75h + borderRim * 0.55h)) * pulse;
                half alpha = ringMask * saturate(0.32h + pattern * 0.52h + borderRim * 0.55h) * _MainColor.a;

                if (alpha <= 0.01h) discard;
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }

    FallBack Off
}
