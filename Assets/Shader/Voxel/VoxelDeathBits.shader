Shader "Shadow Realms/Voxel Death Bits"
{
    // The pieces that an enemy leaves when it falls apart: cubes with their own colour and glow (DeathBits)
    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" "RenderPipeline" = "UniversalPipeline" "UniversalMaterialType" = "Lit" "IgnoreProjector" = "True" }

        HLSLINCLUDE
        #pragma target 3.5
        #pragma multi_compile_instancing
        #pragma instancing_options assumeuniformscaling
        #include "VoxelDeathLit.hlsl"

        UNITY_INSTANCING_BUFFER_START(Props)
            UNITY_DEFINE_INSTANCED_PROP(float4, _BitColor) // a: glow
        UNITY_INSTANCING_BUFFER_END(Props)

        struct Attributes
        {
            float3 position : POSITION;
            float3 normal : NORMAL;
            UNITY_VERTEX_INPUT_INSTANCE_ID
        };

        struct Varyings
        {
            float4 positionCS : SV_POSITION;
            float3 world : TEXCOORD0;
            float3 normalWS : TEXCOORD1;
            nointerpolation float4 color : TEXCOORD2;
            float fog : TEXCOORD3;
        };

        Varyings vert(Attributes v)
        {
            UNITY_SETUP_INSTANCE_ID(v);
            Varyings o;
            o.world = TransformObjectToWorld(v.position);
            o.positionCS = TransformWorldToHClip(o.world);
            o.normalWS = TransformObjectToWorldNormal(v.normal);
            o.color = UNITY_ACCESS_INSTANCED_PROP(Props, _BitColor);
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
            half4 frag(Varyings i) : SV_Target
            {
                half3 c = Lit(i.positionCS, i.world, i.normalWS, i.color.rgb, 0.0, 0.15, i.color.rgb * i.color.a);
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
            half4 frag(Varyings i) : SV_Target { return 0; }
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
            half frag(Varyings i) : SV_Target { return i.positionCS.z; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Varyings i) : SV_Target { return half4(normalize(i.normalWS), 0.0); }
            ENDHLSL
        }
    }
}
