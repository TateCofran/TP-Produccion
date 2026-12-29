// Light and passes shared by the body that falls apart (VoxelDeath) and by its pieces (VoxelDeathBits).
#ifndef SR_VOXEL_DEATH_LIT
#define SR_VOXEL_DEATH_LIT

#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

float3 _LightDirection;
float3 _LightPosition;

float4 ShadowPosition(float3 world, float3 normal)
{
    #if _CASTING_PUNCTUAL_LIGHT_SHADOW
    float3 light = normalize(_LightPosition - world);
    #else
    float3 light = _LightDirection;
    #endif
    return ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(world, normal, light)));
}

half3 Lit(float4 positionCS, float3 world, float3 normal, half3 albedo, half metallic, half smoothness, half3 emission)
{
    InputData input = (InputData)0;
    input.positionWS = world;
    input.positionCS = positionCS;
    input.normalWS = normalize(normal);
    input.viewDirectionWS = GetWorldSpaceNormalizeViewDir(world);
    input.shadowCoord = TransformWorldToShadowCoord(world);
    input.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(positionCS);
    input.bakedGI = SampleSH(input.normalWS);
    input.shadowMask = half4(1, 1, 1, 1);

    SurfaceData surface = (SurfaceData)0;
    surface.albedo = albedo;
    surface.metallic = metallic;
    surface.smoothness = smoothness;
    surface.occlusion = 1;
    surface.emission = emission;
    surface.alpha = 1;
    return UniversalFragmentPBR(input, surface).rgb;
}
#endif
