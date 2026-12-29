Shader "Shadow Realms/Voxel Death"
{
    // The body of an enemy that goes away voxel by voxel. EnemyDissolve writes everything per renderer.
    // Same count as src/deathFx.js of EnemyStudio.
    Properties
    {
        [MainTexture] _BaseMap ("Palette", 2D) = "white" {}
        [MainColor] _BaseColor ("Color", Color) = (1,1,1,1)
        [HDR] _Glow ("Emission", Color) = (0,0,0,0)
        _Surface2 ("Metallic, smoothness", Vector) = (0.1, 0.2, 0, 0)
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" "RenderPipeline" = "UniversalPipeline" "UniversalMaterialType" = "Lit" "IgnoreProjector" = "True" }
        Cull Off

        HLSLINCLUDE
        #pragma target 3.5
        #include "VoxelDeathLit.hlsl"

        TEXTURE2D(_BaseMap);

        CBUFFER_START(UnityPerMaterial)
            float4 _BaseMap_ST;
            half4 _BaseColor;
            half4 _Glow;
            float4 _Surface2;
            float4x4 _Body;  // from the mesh to the enemy, in the pose it had at the start
            float4 _Cell;    // xyz: offset of the voxel grid, w: side of a voxel
            float4 _Axis;    // xyz: where it advances to, w: offset
            float4 _Point;   // xyz: centre, w: 1 / radius
            float4 _Shape;   // x: 0 plane, 1 from the centre, 2 to the centre, 3 from a cut. y: noise. z: half (-1, 0, 1). w: progress
            float4 _Width;   // x: edge, y: burnt part, z: flash of the whole body
            half4 _Edge;
            half4 _Hot;
            half4 _Char;
            half4 _Inner;
        CBUFFER_END

        struct Attributes
        {
            float3 position : POSITION;
            float3 normal : NORMAL;
            float2 uv : TEXCOORD0;
        };

        struct Varyings
        {
            float4 positionCS : SV_POSITION;
            float2 uv : TEXCOORD0;
            float3 world : TEXCOORD1;
            float3 normalWS : TEXCOORD2;
            float3 local : TEXCOORD3;
            float3 normal : TEXCOORD4;
            float fog : TEXCOORD5;
        };

        float Hash(int3 c)
        {
            uint h = ((uint)c.x * 374761393u) ^ ((uint)c.y * 668265263u) ^ ((uint)c.z * 1274126177u);
            h = (h ^ (h >> 13)) * 1103515245u;
            return float((h ^ (h >> 16)) >> 8) / 16777216.0;
        }

        /// How much is left for this voxel. Below 0 it is gone.
        float Left(float3 local, float3 normal)
        {
            int3 c = (int3)floor((local - normalize(normal) * _Cell.w * 0.02 - _Cell.xyz) / _Cell.w);
            float3 p = mul(_Body, float4(((float3)c + 0.5) * _Cell.w + _Cell.xyz, 1.0)).xyz;
            float side = dot(p, _Axis.xyz) + _Axis.w;
            if (_Shape.z * side < 0.0) return -1.0;
            float far = length(p - _Point.xyz) * _Point.w;
            float f = _Shape.x < 0.5 ? side : _Shape.x < 1.5 ? far : _Shape.x < 2.5 ? 1.0 - far : abs(side) * _Point.w;
            return clamp(lerp(saturate(f), Hash(c), _Shape.y), 0.0, 0.999) - _Shape.w;
        }

        Varyings vert(Attributes v)
        {
            Varyings o;
            o.world = TransformObjectToWorld(v.position);
            o.positionCS = TransformWorldToHClip(o.world);
            o.normalWS = TransformObjectToWorldNormal(v.normal);
            o.uv = v.uv;
            o.local = v.position;
            o.normal = v.normal;
            o.fog = ComputeFogFactor(o.positionCS.z);
            return o;
        }

        Varyings vertShadow(Attributes v)
        {
            Varyings o = vert(v);
            o.positionCS = ShadowPosition(o.world, o.normalWS);
            return o;
        }
        ENDHLSL

        Pass
        {
            Name "Forward"
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _ADDITIONAL_LIGHTS
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile_fog

            half4 frag(Varyings i, bool front : SV_IsFrontFace) : SV_Target
            {
                float left = Left(i.local, i.normal);
                clip(left);
                half3 albedo = SAMPLE_TEXTURE2D(_BaseMap, sampler_PointClamp, i.uv).rgb * _BaseColor.rgb;
                half3 c = Lit(i.positionCS, i.world, front ? i.normalWS : -i.normalWS, albedo, _Surface2.x, _Surface2.y, _Glow.rgb);
                if (left < _Width.y) c = lerp(c, _Char.rgb * (0.45 + dot(c, 0.6)), ceil((1.0 - left / _Width.y) * 3.0) / 3.0);
                if (left < _Width.x) c = left < _Width.x * 0.45 ? _Hot.rgb * 1.5 : _Edge.rgb * 1.4;
                if (!front) c = _Inner.rgb;
                c = lerp(c, _Hot.rgb * 1.4, _Width.z);
                return half4(MixFog(c, i.fog), 1.0);
            }
            ENDHLSL
        }

        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex vertShadow
            #pragma fragment frag
            #pragma multi_compile_vertex _ _CASTING_PUNCTUAL_LIGHT_SHADOW
            half4 frag(Varyings i) : SV_Target { clip(Left(i.local, i.normal)); return 0; }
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
            half frag(Varyings i) : SV_Target { clip(Left(i.local, i.normal)); return i.positionCS.z; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Varyings i, bool front : SV_IsFrontFace) : SV_Target
            {
                clip(Left(i.local, i.normal));
                return half4(normalize(front ? i.normalWS : -i.normalWS), 0.0);
            }
            ENDHLSL
        }
    }
}
