// "Modelling Touch" shading layer shared by every asset material: contact darkening near the ground,
// warm sun-facing tops / cool sides, a soft silhouette lift on robots and world-space mottling on statics.
// Pure albedo shaping (nothing emits light), zero extra triangles, works with merged and instanced meshes.

const PRESETS = {
  //            contact AO       AO height  mottle  edge lift
  unit:   { ao: 0.62, aoH: 0.85, mottle: 0.0, rim: 0.55 },
  static: { ao: 0.64, aoH: 0.9, mottle: 0.2, rim: 0.12 },
  prop:   { ao: 0.68, aoH: 0.55, mottle: 0.14, rim: 0.18 },
};

const UNIFORMS = Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, {
  uStyle: { value: [p.ao, p.aoH, p.mottle, p.rim] },
}]));

const VERT_PARS = /* glsl */`
varying vec3 vStylePos;`;
const VERT = /* glsl */`
{
  vec4 sp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    sp = instanceMatrix * sp;
  #endif
  vStylePos = (modelMatrix * sp).xyz;
}`;
const FRAG_PARS = /* glsl */`
varying vec3 vStylePos;
uniform float uStyle[4];
float styleHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float styleNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(styleHash(i), styleHash(i + vec2(1.0, 0.0)), f.x), mix(styleHash(i + vec2(0.0, 1.0)), styleHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
const FRAG_ALBEDO = /* glsl */`
{
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float contact = mix(uStyle[0], 1.0, smoothstep(0.0, uStyle[1], vStylePos.y));
  contact = mix(contact, 1.0, smoothstep(0.7, 1.0, wn.y) * step(0.06, vStylePos.y) * 0.6);
  diffuseColor.rgb *= contact;
  diffuseColor.rgb *= mix(vec3(0.9, 0.89, 0.95), vec3(1.13, 1.08, 0.99), smoothstep(-0.25, 0.95, wn.y));
  if (uStyle[2] > 0.0) {
    vec2 q = vStylePos.xz + vStylePos.y * vec2(0.83, 0.57);
    float n = styleNoise(q * 0.55) * 0.65 + styleNoise(q * 2.1) * 0.35;
    diffuseColor.rgb *= 1.0 + (n - 0.5) * uStyle[2] * 1.6;
  }
}`;
const FRAG_RIM = /* glsl */`
{
  vec3 wn2 = inverseTransformDirection(normal, viewMatrix);
  float f = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
  // warm ground bounce on the faces turned away from the sun (the ones the game camera mostly sees)
  outgoingLight += diffuseColor.rgb * vec3(0.24, 0.18, 0.13) * clamp(dot(wn2, vec3(0.55, -0.1, 0.83)), 0.0, 1.0);
  outgoingLight += (diffuseColor.rgb * 0.9 + 0.025) * f * uStyle[3] * (0.45 + 0.55 * clamp(wn2.y + 0.4, 0.0, 1.0));
}
#include <opaque_fragment>`;

export function stylize(material, kind = 'static') {
  const uniforms = UNIFORMS[kind];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStyle = uniforms.uStyle;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERT_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${FRAG_ALBEDO}`)
      .replace('#include <opaque_fragment>', FRAG_RIM);
  };
  material.customProgramCacheKey = () => 'outpost-style-v1';
  return material;
}
