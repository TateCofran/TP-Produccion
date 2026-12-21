Shader "Shadow Realms/Toon Vortex"
{
    Properties
    {
        _InnerColor ("Inner Void Color", Color) = (0.14, 0.03, 0.25, 1)
        _MidColor ("Swirl Mid Color", Color) = (0.55, 0.14, 0.88, 1)
        [HDR] _EdgeColor ("Outer Rim Glow", Color) = (1.6, 0.28, 0.72, 1)
        _SwirlSpeed ("Swirl Speed", Range(-6, 6)) = 2.4
        _SwirlArms ("Swirl Arms", Range(2, 10)) = 5.0
        _SwirlTwist ("Swirl Twist", Range(1, 12)) = 5.5
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Transparent"
            "Queue" = "Transparent"
            "RenderPipeline" = "UniversalPipeline"
            "IgnoreProjector" = "True"
        }

        Pass
        {
            Name "ToonVortexForward"
            Tags { "LightMode" = "UniversalForward" }

            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Off

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _InnerColor;
                half4 _MidColor;
                half4 _EdgeColor;
                float _SwirlSpeed;
                float _SwirlArms;
                float _SwirlTwist;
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
                float fogCoord : TEXCOORD1;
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
                output.fogCoord = ComputeFogFactor(pos.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);

                float2 centered = input.uv * 2.0 - 1.0;
                float r = length(centered);
                float mask = 1.0 - smoothstep(0.86, 0.99, r);
                if (mask <= 0.001) discard;

                float angle = atan2(centered.y, centered.x);
                float spiral = sin(angle * _SwirlArms + r * _SwirlTwist - _Time.y * _SwirlSpeed);
                half swirlBand = smoothstep(-0.1, 0.25, spiral);

                half coreDark = smoothstep(0.12, 0.58, r);
                half rimGlow = smoothstep(0.55, 0.88, r);

                half3 col = lerp(_InnerColor.rgb, _MidColor.rgb, saturate(coreDark * (0.55h + swirlBand * 0.65h)));
                col = lerp(col, _EdgeColor.rgb, saturate(rimGlow + swirlBand * rimGlow * 0.6h));
                col = MixFog(col, input.fogCoord);

                return half4(col, mask * 0.94h);
            }
            ENDHLSL
        }
    }

    FallBack Off
}
