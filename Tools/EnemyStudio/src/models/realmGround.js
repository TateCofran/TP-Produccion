// Suelo del reino Shadow: el pasto se seca y se abren zanjas de bloques enteros, en ángulo recto y con fondo.
// Mismas reglas que Assets/Shader/Voxel/VoxelTerrain.hlsl: si se cambia una, hay que cambiar la otra.
import { Vector2 } from 'three';

// uOrigin corre el mapa de zanjas: el visor individual lo usa para que a la celda sola le toque una
export const realmGround = { uShadow: { value: 0 }, uTime: { value: 0 }, uOrigin: { value: new Vector2() } };

const RULES = /* glsl */ `
uniform float uShadow;
uniform float uTime;
uniform vec2 uOrigin;
varying vec3 vGround;
const float GROUND = 0.375;
const float BLOCK = 0.25;     // 4 voxels finos: la zanja se lee como bloques que faltan
const float DEEP = 0.1875;    // 3 voxels finos

float gHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(vec3(i.x, 0.0, i.y)), gHash(vec3(i.x + 1.0, 0.0, i.y)), f.x), mix(gHash(vec3(i.x, 0.0, i.y + 1.0)), gHash(vec3(i.x + 1.0, 0.0, i.y + 1.0)), f.x), f.y);
}
// Losa a la que pertenece un bloque. Se mide en cuadrados, y de a tres bloques, así los bordes salen en tramos rectos con codos
float slabOf(vec2 b) {
  vec2 p = floor(b / 3.0) / 3.0; vec2 i = floor(p); float near = 9.0; float id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 c = i + vec2(float(x), float(y));
    vec2 d = abs(p - c - vec2(gHash(vec3(c, 3.0)), gHash(vec3(c, 11.0))));
    float m = max(d.x, d.y);
    if (m < near) { near = m; id = gHash(vec3(c, 19.0)); }
  }
  return id;
}
float trench(vec2 b) {
  if (gNoise(b * 0.09 + 31.0) < 0.5) return 0.0;
  float id = slabOf(b);
  return max(step(0.0001, abs(id - slabOf(b + vec2(1.0, 0.0)))), step(0.0001, abs(id - slabOf(b + vec2(0.0, 1.0)))));
}
`;

const PAINT = /* glsl */ `
vec3 gGlow = vec3(0.0);
if (uShadow > 0.5) {
  vec3 gc = pow(max(diffuseColor.rgb, 0.0), vec3(1.0 / 2.2));
  float hi = max(gc.r, max(gc.g, gc.b));
  float sat = (hi - min(gc.r, min(gc.g, gc.b))) / max(hi, 0.001);
  vec2 spot = vGround.xz + uOrigin;
  bool grass = gc.r < gc.g - 0.02 && gc.b < gc.g - 0.02 && sat < 0.56;
  if (grass) {
    float light = dot(gc, vec3(0.3, 0.59, 0.11));
    diffuseColor.rgb = light < 0.32 ? mix(vec3(0.024, 0.019, 0.034), vec3(0.078, 0.060, 0.092), light / 0.32) : mix(vec3(0.078, 0.060, 0.092), vec3(0.25, 0.20, 0.27), clamp((light - 0.32) / 0.25, 0.0, 1.0));
    vec3 face = cross(dFdx(vGround), dFdy(vGround));
    if (abs(vGround.y - GROUND) < 0.02 && abs(normalize(face).y) > 0.5) {
      vec2 at = floor(spot / BLOCK);
      if (trench(at) > 0.5) {
        vec3 ray = vGround - cameraPosition;
        vec2 slide = ray.xz / max(-ray.y, 0.001) * DEEP;
        vec2 mid = floor((spot + slide * 0.5) / BLOCK);
        vec2 low = spot + slide;
        if (trench(mid) < 0.5) diffuseColor.rgb = vec3(0.115, 0.080, 0.090);
        else if (trench(floor(low / BLOCK)) < 0.5) { diffuseColor.rgb = vec3(0.036, 0.022, 0.044); gGlow = vec3(0.05, 0.012, 0.13); }
        else {
          vec2 v = floor(low / BLOCK * 4.0);
          float h = gHash(vec3(v.x, 5.0, v.y));
          float beat = floor((0.5 + 0.5 * sin(uTime * 1.3 + gHash(vec3(floor(low.x / BLOCK), 7.0, floor(low.y / BLOCK))) * 6.28)) * 4.0) / 4.0;
          diffuseColor.rgb = vec3(0.012, 0.006, 0.02);
          gGlow = h < 0.3 ? vec3(0.36, 0.10, 0.95) * (0.45 + 0.75 * beat) : vec3(0.05, 0.013, 0.14);
        }
      }
    }
  } else {
    diffuseColor.rgb *= mix(vec3(0.66, 0.58, 0.82), vec3(1.0), smoothstep(0.44, 0.56, sat));
    #ifdef GRASS_CELL
    // Las flores y los hongos se encienden
    if (min(gc.r, min(gc.g, gc.b)) >= 0.8 || (sat >= 0.6 && gc.r >= gc.g)) {
      diffuseColor.rgb = sat > 0.5 ? vec3(0.10, 0.62, 0.66) : vec3(0.34, 0.20, 0.95);
      gGlow = diffuseColor.rgb * 0.9;
    }
    #endif
  }
}
`;

/** El material exporta igual que antes: el cambio vive solo en el visor. */
export function patchRealmGround(material, grassCell = false) {
  if (grassCell) material.defines = { ...material.defines, GRASS_CELL: '' };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, realmGround);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RULES}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
  };
}
