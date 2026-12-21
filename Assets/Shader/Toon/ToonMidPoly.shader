Shader "Shadow Realms/Toon MidPoly"
{
    Properties
    {
        [Header(Base Surface)]
        [MainTexture] _BaseMap ("Base Map", 2D) = "white" {}
        [MainColor] _BaseColor ("Base Color", Color) = (1, 1, 1, 1)
        _ColorBoost ("Saturation / Vibrance", Range(0.5, 1.5)) = 1.08

        [Header(Cel Shading)]
        _ShadowColor ("Shadow Tint", Color) = (0.36, 0.34, 0.52, 1)
        _ShadowThreshold ("Shadow Threshold", Range(-0.5, 0.8)) = 0.08
        _ShadowSmoothness ("Shadow Smoothness", Range(0.001, 0.25)) = 0.045
        _MidtoneThreshold ("Midtone Threshold", Range(0.0, 1.0)) = 0.52
        _MidtoneStrength ("Midtone Lift", Range(0.0, 0.35)) = 0.12
        _AmbientStrength ("Ambient SH Strength", Range(0.0, 1.0)) = 0.55

        [Header(Toon Specular)]
        _SpecularColor ("Specular Color", Color) = (1, 0.98, 0.92, 0.35)
        _SpecularSize ("Specular Threshold", Range(0.5, 0.999)) = 0.91
        _SpecularSmoothness ("Specular Smoothness", Range(0.001, 0.15)) = 0.025

        [Header(Toon Rim Light)]
        _RimColor ("Rim Color", Color) = (0.72, 0.90, 1.0, 0.55)
        _RimPower ("Rim Power", Range(0.5, 8.0)) = 3.2
        _RimThreshold ("Rim Threshold", Range(0.0, 1.0)) = 0.45
        _RimSmoothness ("Rim Smoothness", Range(0.005, 0.3)) = 0.08

        [Header(Emission)]
        [HDR] _EmissionColor ("Emission Color", Color) = (0, 0, 0, 1)
        _EmissionMap ("Emission Map", 2D) = "white" {}

        [Header(Toon Outline)]
        _OutlineColor ("Outline Color", Color) = (0.09, 0.10, 0.16, 1)
        _OutlineWidth ("Outline Width", Range(0.0, 0.06)) = 0.014
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Opaque"
            "Queue" = "Geometry"
            "RenderPipeline" = "UniversalPipeline"
        }

        // =====================================================================
        // PASS 1: TOON CEL-SHADED FORWARD LIGHTING
        // =====================================================================
        Pass
        {
            Name "ToonForward"
            Tags { "LightMode" = "UniversalForward" }

            Cull Back
            ZWrite On
            ZTest LEqual

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag

            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile _ _ADDITIONAL_LIGHTS_VERTEX _ADDITIONAL_LIGHTS
            #pragma multi_compile_fog
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            TEXTURE2D(_EmissionMap);
            SAMPLER(sampler_EmissionMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseMap_ST;
                half4 _BaseColor;
                half _ColorBoost;

                half4 _ShadowColor;
                half _ShadowThreshold;
                half _ShadowSmoothness;
                half _MidtoneThreshold;
                half _MidtoneStrength;
                half _AmbientStrength;

                half4 _SpecularColor;
                half _SpecularSize;
                half _SpecularSmoothness;

                half4 _RimColor;
                half _RimPower;
                half _RimThreshold;
                half _RimSmoothness;

                half4 _EmissionColor;
                float4 _EmissionMap_ST;

                half4 _OutlineColor;
                float _OutlineWidth;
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
                float3 positionWS : TEXCOORD1;
                float3 normalWS : TEXCOORD2;
                float fogCoord : TEXCOORD3;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            half3 BoostSaturation(half3 col, half boost)
            {
                half luma = dot(col, half3(0.299h, 0.587h, 0.114h));
                return max(0.0h, lerp(half3(luma, luma, luma), col, boost));
            }

            Varyings vert(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);

                VertexPositionInputs posInputs = GetVertexPositionInputs(input.positionOS.xyz);
                VertexNormalInputs normInputs = GetVertexNormalInputs(input.normalOS);

                output.positionCS = posInputs.positionCS;
                output.positionWS = posInputs.positionWS;
                output.normalWS = normInputs.normalWS;
                output.uv = TRANSFORM_TEX(input.uv, _BaseMap);
                output.fogCoord = ComputeFogFactor(posInputs.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);

                half4 tex = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, input.uv);
                half3 albedo = BoostSaturation(tex.rgb * _BaseColor.rgb, _ColorBoost);

                float3 normalWS = normalize(input.normalWS);
                float3 viewDirWS = SafeNormalize(GetWorldSpaceViewDir(input.positionWS));

                // Main directional light + shadows
                float4 shadowCoord = TransformWorldToShadowCoord(input.positionWS);
                Light mainLight = GetMainLight(shadowCoord);
                half shadowAtten = mainLight.shadowAttenuation * mainLight.distanceAttenuation;

                half ndl = dot(normalWS, mainLight.direction);
                half litFactor = smoothstep(_ShadowThreshold - _ShadowSmoothness, _ShadowThreshold + _ShadowSmoothness, ndl * shadowAtten);
                half midFactor = smoothstep(_MidtoneThreshold - _ShadowSmoothness, _MidtoneThreshold + _ShadowSmoothness, ndl * shadowAtten);

                half3 shadowTint = _ShadowColor.rgb;
                half3 lightBand = lerp(shadowTint, half3(1.0h, 1.0h, 1.0h) + midFactor * _MidtoneStrength, litFactor);
                half3 directLight = lightBand * mainLight.color;

                // Subtle ambient SH lift so toon colors stay clean and readable
                half3 ambient = SampleSH(normalWS) * _AmbientStrength;

                // Crisp stepped Blinn-Phong toon specular
                float3 halfVec = SafeNormalize(mainLight.direction + viewDirWS);
                half ndh = saturate(dot(normalWS, halfVec));
                half specStep = smoothstep(_SpecularSize - _SpecularSmoothness, _SpecularSize + _SpecularSmoothness, ndh);
                half3 specular = _SpecularColor.rgb * (_SpecularColor.a * specStep * litFactor);

                // Crisp cel-stepped rim light
                half fresnel = pow(1.0h - saturate(dot(normalWS, viewDirWS)), _RimPower);
                half rimMask = smoothstep(_RimThreshold - _RimSmoothness, _RimThreshold + _RimSmoothness, fresnel * saturate(ndl * 0.5h + 0.65h));
                half3 rim = _RimColor.rgb * (_RimColor.a * rimMask);

                // Additional point/spot lights (non-Forward+ fallback; safe in Forward)
                half3 extraLight = half3(0.0h, 0.0h, 0.0h);
                #if defined(_ADDITIONAL_LIGHTS) && !defined(_FORWARD_PLUS)
                uint lightCount = GetAdditionalLightsCount();
                for (uint i = 0u; i < lightCount; ++i)
                {
                    Light addLight = GetAdditionalLight(i, input.positionWS);
                    half addNdl = saturate(dot(normalWS, addLight.direction));
                    half addBand = smoothstep(0.05h, 0.20h, addNdl * addLight.distanceAttenuation * addLight.shadowAttenuation);
                    extraLight += addLight.color * (addBand * 0.65h);
                }
                #endif

                // Always-active emission (supports MaterialPropertyBlock HitFlash & LevelUpFeedback)
                half3 emissionTex = SAMPLE_TEXTURE2D(_EmissionMap, sampler_EmissionMap, input.uv).rgb;
                half3 emission = _EmissionColor.rgb * emissionTex;

                half3 finalColor = albedo * (directLight + ambient + extraLight) + specular + rim + emission;
                finalColor = MixFog(finalColor, input.fogCoord);

                return half4(finalColor, 1.0h);
            }
            ENDHLSL
        }

        // =====================================================================
        // PASS 2: INVERTED-HULL TOON OUTLINE
        // =====================================================================
        Pass
        {
            Name "ToonOutline"
            Tags { "LightMode" = "SRPDefaultUnlit" }

            Cull Front
            ZWrite On
            ZTest LEqual

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex vertOutline
            #pragma fragment fragOutline
            #pragma multi_compile_fog
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseMap_ST;
                half4 _BaseColor;
                half _ColorBoost;

                half4 _ShadowColor;
                half _ShadowThreshold;
                half _ShadowSmoothness;
                half _MidtoneThreshold;
                half _MidtoneStrength;
                half _AmbientStrength;

                half4 _SpecularColor;
                half _SpecularSize;
                half _SpecularSmoothness;

                half4 _RimColor;
                half _RimPower;
                half _RimThreshold;
                half _RimSmoothness;

                half4 _EmissionColor;
                float4 _EmissionMap_ST;

                half4 _OutlineColor;
                float _OutlineWidth;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float fogCoord : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings vertOutline(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);

                float3 posWS = TransformObjectToWorld(input.positionOS.xyz);
                float3 normWS = normalize(TransformObjectToWorldNormal(input.normalOS));

                // Mild distance compensation so outlines stay crisp across zoom levels
                float camDist = length(_WorldSpaceCameraPos - posWS);
                float distScale = clamp(camDist * 0.08, 0.65, 2.2);
                posWS += normWS * (_OutlineWidth * distScale);

                output.positionCS = TransformWorldToHClip(posWS);
                output.fogCoord = ComputeFogFactor(output.positionCS.z);
                return output;
            }

            half4 fragOutline(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);
                half3 col = MixFog(_OutlineColor.rgb, input.fogCoord);
                return half4(col, 1.0h);
            }
            ENDHLSL
        }

        // =====================================================================
        // PASS 3: SHADOW CASTER
        // =====================================================================
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }

            ZWrite On
            ZTest LEqual
            ColorMask 0
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex ShadowPassVertex
            #pragma fragment ShadowPassFragment
            #pragma multi_compile_instancing
            #pragma multi_compile_vertex _ _CASTING_PUNCTUAL_LIGHT_SHADOW

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"

            float3 _LightDirection;
            float3 _LightPosition;

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings ShadowPassVertex(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);

                float3 positionWS = TransformObjectToWorld(input.positionOS.xyz);
                float3 normalWS = TransformObjectToWorldNormal(input.normalOS);

                #if _CASTING_PUNCTUAL_LIGHT_SHADOW
                    float3 lightDirectionWS = normalize(_LightPosition - positionWS);
                #else
                    float3 lightDirectionWS = _LightDirection;
                #endif

                float4 positionCS = TransformWorldToHClip(ApplyShadowBias(positionWS, normalWS, lightDirectionWS));
                #if UNITY_REVERSED_Z
                    positionCS.z = min(positionCS.z, UNITY_NEAR_CLIP_VALUE);
                #else
                    positionCS.z = max(positionCS.z, UNITY_NEAR_CLIP_VALUE);
                #endif
                output.positionCS = positionCS;
                return output;
            }

            half4 ShadowPassFragment(Varyings input) : SV_Target
            {
                return 0;
            }
            ENDHLSL
        }

        // =====================================================================
        // PASS 4: DEPTH ONLY
        // =====================================================================
        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }

            ZWrite On
            ColorMask R
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex DepthOnlyVertex
            #pragma fragment DepthOnlyFragment
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings DepthOnlyVertex(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);
                output.positionCS = TransformObjectToHClip(input.positionOS.xyz);
                return output;
            }

            half4 DepthOnlyFragment(Varyings input) : SV_Target
            {
                return 0;
            }
            ENDHLSL
        }

        // =====================================================================
        // PASS 5: DEPTH NORMALS (for URP SSAO)
        // =====================================================================
        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }

            ZWrite On
            Cull Back

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex DepthNormalsVertex
            #pragma fragment DepthNormalsFragment
            #pragma multi_compile_instancing

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 normalWS : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            Varyings DepthNormalsVertex(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);
                output.positionCS = TransformObjectToHClip(input.positionOS.xyz);
                output.normalWS = TransformObjectToWorldNormal(input.normalOS);
                return output;
            }

            half4 DepthNormalsFragment(Varyings input) : SV_Target
            {
                return half4(NormalizeNormalPerPixel(input.normalWS), 0.0h);
            }
            ENDHLSL
        }
    }

    FallBack "Universal Render Pipeline/Lit"
}
