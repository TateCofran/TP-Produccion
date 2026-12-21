Shader "Shadow Realms/Toon Dynamic FogOfWar"
{
    Properties
    {
        [Header(Normal World Voxel Fog)]
        _NormalDeepColor ("Normal Deep Voxel", Color) = (0.09, 0.13, 0.22, 0.97)
        _NormalMidColor  ("Normal Mid Voxel", Color)  = (0.14, 0.21, 0.34, 0.96)
        _NormalHighlight ("Normal Top Voxel", Color)  = (0.24, 0.38, 0.56, 1.0)
        [HDR] _NormalEdgeGlow ("Normal Reveal Glow", Color) = (0.35, 1.45, 2.2, 1.0)

        [Header(Other World Voxel Fog)]
        _OtherDeepColor  ("Other Deep Voxel", Color)  = (0.12, 0.05, 0.15, 0.98)
        _OtherMidColor   ("Other Mid Voxel", Color)   = (0.22, 0.08, 0.22, 0.97)
        _OtherHighlight  ("Other Top Voxel", Color)   = (0.42, 0.14, 0.32, 1.0)
        [HDR] _OtherEdgeGlow ("Other Reveal Glow", Color) = (2.1, 0.35, 0.62, 1.0)

        [Header(Voxel Grid and Motion)]
        _WorldBlend ("World Blend (0 Normal, 1 Other)", Range(0, 1)) = 0.0
        _CloudScale ("Voxel Density (blocks/m)", Range(0.1, 4.0)) = 2.0
        _FlowSpeed ("Voxel Pulse Speed", Range(0, 1.5)) = 0.35
        _WaveHeight ("Voxel Step Height", Range(0, 0.6)) = 0.14
        _SparkIntensity ("Voxel Glow Motes", Range(0, 2)) = 0.65

        [Header(Dissolve and Edge Softening)]
        _Dissolve ("Dissolve", Range(0, 1)) = 0.0
        _DissolveDirection ("Dissolve Direction", Vector) = (1, 0, 0, 0)
        _EdgeFade ("Edge Fade (-X,+X,-Z,+Z)", Vector) = (0, 0, 0, 0)
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Transparent"
            "Queue" = "Transparent+5"
            "RenderPipeline" = "UniversalPipeline"
            "IgnoreProjector" = "True"
        }

        Pass
        {
            Name "VoxelFogForward"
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
                half4 _NormalDeepColor;
                half4 _NormalMidColor;
                half4 _NormalHighlight;
                half4 _NormalEdgeGlow;

                half4 _OtherDeepColor;
                half4 _OtherMidColor;
                half4 _OtherHighlight;
                half4 _OtherEdgeGlow;

                half _WorldBlend;
                float _CloudScale;
                float _FlowSpeed;
                float _WaveHeight;
                half _SparkIntensity;

                float _Dissolve;
                float4 _DissolveDirection;
                float4 _EdgeFade;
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
                float3 positionWS : TEXCOORD1;
                float fogCoord : TEXCOORD2;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            float Hash21(float2 p)
            {
                p = frac(p * float2(127.1, 311.7));
                p += dot(p, p + 34.23);
                return frac(p.x * p.y);
            }

            // Altura discreta por bloque voxel que sube/baja suavemente en pasos cúbicos
            float VoxelCellHeight(float2 cellId, float t)
            {
                float h1 = Hash21(cellId);
                float h2 = Hash21(floor(cellId * 0.5));
                float pulse = 0.5 + 0.5 * sin(t * 1.4 + h1 * 6.28318);
                float raw = h2 * 0.65 + h1 * 0.25 + pulse * 0.18;
                // Cuantizar a 4 niveles de altura voxel bien marcados
                return floor(saturate(raw) * 4.0) / 3.0;
            }

            Varyings vert(Attributes input)
            {
                Varyings output;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);

                float3 posWS = TransformObjectToWorld(input.positionOS.xyz);
                float vDensity = max(2.0, round(_CloudScale * 4.0) * 0.5);
                float2 cellId = floor(posWS.xz * vDensity);
                float stepH = VoxelCellHeight(cellId, _Time.y * _FlowSpeed);

                posWS.y += (stepH - 0.35) * _WaveHeight * (1.0 - _Dissolve * 0.8);

                output.positionCS = TransformWorldToHClip(posWS);
                output.positionWS = posWS;
                output.uv = input.uv;
                output.fogCoord = ComputeFogFactor(output.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);

                float t = _Time.y * _FlowSpeed;
                // Grilla de bloques voxel nítidos (4 bloques por metro = 0.25m exactos!)
                const float voxPerMeter = 4.0;
                float2 gridPos = input.positionWS.xz * voxPerMeter;
                float2 cellId = floor(gridPos);
                float2 cellLocal = frac(gridPos);

                // Dos escalas de voxels: bloques macro (0.5m) + sub-voxels (0.25m)
                float2 macroId = floor(cellId * 0.5);
                float macroRnd = Hash21(macroId);
                float cellRnd = Hash21(cellId);

                // Respiración suave por bloque (cambia tono en pasos discretos sin ruido suave)
                float level = VoxelCellHeight(cellId, t);

                // Biselado cúbico voxel: borde superior-izquierdo un poco más claro, borde inferior-derecho sombra
                float edgeMask = step(0.08, cellLocal.x) * step(0.08, cellLocal.y) *
                                 step(cellLocal.x, 0.92) * step(cellLocal.y, 0.92);
                float topBevel = (1.0 - step(0.14, cellLocal.y)) + (1.0 - step(0.14, cellLocal.x));
                float botShade = step(0.88, cellLocal.x) + step(0.88, cellLocal.y);

                half3 deepCol = lerp(_NormalDeepColor.rgb, _OtherDeepColor.rgb, _WorldBlend);
                half3 midCol  = lerp(_NormalMidColor.rgb,  _OtherMidColor.rgb,  _WorldBlend);
                half3 hiCol   = lerp(_NormalHighlight.rgb, _OtherHighlight.rgb, _WorldBlend);
                half3 glowCol = lerp(_NormalEdgeGlow.rgb,  _OtherEdgeGlow.rgb,  _WorldBlend);
                half baseAlpha = lerp(_NormalDeepColor.a,  _OtherDeepColor.a,   _WorldBlend);

                // Paleta plana en 3 escalones voxel
                half3 col = deepCol;
                if (level > 0.30) col = midCol;
                if (level > 0.70) col = hiCol;

                // Variación sutil de tablero voxel + biselado de arista de cubo
                col *= (0.94h + (half)(macroRnd * 0.12));
                col += (half)(saturate(topBevel) * 0.055) * hiCol;
                col *= (1.0h - (half)(saturate(botShade) * 0.14));
                col *= lerp(0.86h, 1.0h, (half)edgeMask);

                // Cubitos emisivos raros titilando dentro de la niebla voxel
                float motePhase = floor(t * 1.5 + cellRnd * 8.0);
                float moteHash = Hash21(cellId + float2(motePhase * 3.1, motePhase * 1.7));
                if (moteHash > 0.975 && edgeMask > 0.5)
                {
                    col += glowCol * (_SparkIntensity * 0.42h);
                }

                // Frontera voxel escalonada (los bloques del borde se recortan como cubitos, no blur!)
                float2 uvVox = floor(input.uv * 4.0) / 4.0 + 0.125;
                float borderJitter = (cellRnd - 0.5) * 0.22;
                float edgeFactor = 1.0;
                if (_EdgeFade.x > 0.5) edgeFactor *= step(0.16, uvVox.x + borderJitter);
                if (_EdgeFade.y > 0.5) edgeFactor *= step(0.16, (1.0 - uvVox.x) + borderJitter);
                if (_EdgeFade.z > 0.5) edgeFactor *= step(0.16, uvVox.y + borderJitter);
                if (_EdgeFade.w > 0.5) edgeFactor *= step(0.16, (1.0 - uvVox.y) + borderJitter);

                float alpha = baseAlpha * edgeFactor;

                // Dissolve por bloques voxel completos con destello en el cubo que desaparece!
                if (_Dissolve > 0.001)
                {
                    float2 dir = normalize(_DissolveDirection.xz + float2(0.0001, 0.0));
                    float proj = dot(uvVox - 0.5, dir) + 0.5;
                    float dissolveField = proj * 0.58 + cellRnd * 0.42;
                    float cutoff = _Dissolve * 1.25;
                    if (dissolveField < cutoff) discard;
                    float rim = step(dissolveField, cutoff + 0.12);
                    col += glowCol * ((half)rim * 1.15h);
                }

                if (alpha < 0.05) discard;

                col = MixFog(col, input.fogCoord);
                return half4(col, saturate(alpha));
            }
            ENDHLSL
        }
    }

    FallBack Off
}
