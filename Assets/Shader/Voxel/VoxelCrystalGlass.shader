Shader "Shadow Realms/Voxel Crystal Glass"
{
    Properties
    {
        [MainColor] _BaseColor ("Core Color", Color) = (0.20, 0.85, 1.0, 0.55)
        _SecondaryColor ("Secondary Gradient Color", Color) = (0.95, 0.25, 0.45, 0.55)
        _GradientMix ("Vertical Gradient Mix", Range(0, 1)) = 0.0

        [HDR] _RimColor ("Rim Glow Color", Color) = (0.75, 0.96, 1.0, 1.0)
        _RimPower ("Rim Power", Range(0.5, 8.0)) = 2.4
        _RimStep ("Rim Cel Threshold", Range(0.0, 0.95)) = 0.32
        _RimSmooth ("Rim Cel Smoothness", Range(0.01, 0.35)) = 0.09

        _PulseSpeed ("Energy Pulse Speed", Range(0, 8)) = 2.0
        _PulseAmount ("Energy Pulse Amount", Range(0, 0.5)) = 0.14
        _HexScale ("Hex / Grid Pattern Scale", Range(0, 24)) = 0.0
        _HexIntensity ("Hex / Grid Intensity", Range(0, 1)) = 0.0

        [HDR] _EmissionColor ("Emission Color", Color) = (0.15, 0.55, 0.75, 1)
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
            Name "VoxelCrystalForward"
            Tags { "LightMode" = "UniversalForward" }

            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half4 _SecondaryColor;
                half _GradientMix;
                half4 _RimColor;
                half _RimPower;
                half _RimStep;
                half _RimSmooth;
                float _PulseSpeed;
                half _PulseAmount;
                float _HexScale;
                half _HexIntensity;
                half4 _EmissionColor;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                float2 uv : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv : TEXCOORD0;
                float3 positionOS : TEXCOORD1;
                float3 positionWS : TEXCOORD2;
                float3 normalWS : TEXCOORD3;
                float fogCoord : TEXCOORD4;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings vert(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);

                VertexPositionInputs pos = GetVertexPositionInputs(input.positionOS.xyz);
                output.positionCS = pos.positionCS;
                output.positionWS = pos.positionWS;
                output.positionOS = input.positionOS.xyz;
                output.normalWS = TransformObjectToWorldNormal(input.normalOS);
                output.uv = input.uv;
                output.fogCoord = ComputeFogFactor(pos.positionCS.z);
                return output;
            }

            half HexLines(float2 uv, float scale)
            {
                float2 p = uv * scale;
                float2 r = float2(1.0, 1.7320508);
                float2 h = r * 0.5;
                float2 a = fmod(p, r) - h;
                float2 b = fmod(p - h, r) - h;
                float2 gv = dot(a, a) < dot(b, b) ? a : b;
                float edge = max(abs(gv.x), dot(abs(gv), normalize(r)));
                return smoothstep(0.41, 0.48, edge);
            }

            half4 frag(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);

                float3 n = normalize(input.normalWS);
                float3 v = SafeNormalize(GetWorldSpaceViewDir(input.positionWS));

                half gradT = saturate(input.positionOS.x * 1.1 + 0.5);
                half3 baseCol = lerp(_BaseColor.rgb, _SecondaryColor.rgb, gradT * _GradientMix);

                half fresnel = pow(1.0h - saturate(dot(n, v)), _RimPower);
                half rimBand = smoothstep(_RimStep - _RimSmooth, _RimStep + _RimSmooth, fresnel);

                half pulse = 1.0h + sin(_Time.y * _PulseSpeed + input.positionOS.y * 4.0) * _PulseAmount;

                half hex = 0.0h;
                if (_HexScale > 0.1 && _HexIntensity > 0.001h)
                {
                    float2 triUV = input.positionOS.xy + float2(input.positionOS.z * 0.7, _Time.y * 0.06);
                    hex = HexLines(abs(triUV) + 10.0, _HexScale) * _HexIntensity;
                }

                // Crisp cel-shaded specular highlight
                half spec = smoothstep(0.86h, 0.92h, saturate(dot(n, normalize(v + float3(0.35, 0.75, 0.25)))));

                half3 col = baseCol * pulse + _RimColor.rgb * (rimBand + hex) + _EmissionColor.rgb * pulse + spec * 0.45h;
                half alpha = saturate(_BaseColor.a + rimBand * 0.42h + hex * 0.35h + spec * 0.2h);

                col = MixFog(col, input.fogCoord);
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }

    FallBack Off
}
