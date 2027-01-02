import * as T from "three";
import { BAYS } from "./textures";

/* Fachadas próximas: dois efeitos somados ao material PBR.

   1. Mistura de texturas: tijolo, reboco e sujeira se combinam pela altura do
      relevo (o reboco cobre primeiro as juntas, o tijolo aparece no desgaste).
   2. Mapeamento de interiores: atrás de cada vidro o shader traça o raio do
      olhar até as paredes de uma sala que não existe na geometria. Conforme a
      câmera passa, dá para ver o fundo, os lados, o teto e os móveis. */
export function facadeShader(mat: T.MeshStandardMaterial, noise: T.Texture, night: boolean) {
  mat.customProgramCacheKey = () => "facade" + night;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: noise };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
uniform sampler2D uNoise;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float plaster;
// sala de 1 × 1 × D vista pela janela: devolve a luz que chega ao olho
vec3 room(vec2 cell, vec2 p, vec3 d, float seed){
  float a = h21(cell + seed), b = h21(cell * 1.7 + seed + 3.1), c = h21(cell * 2.3 + seed + 7.7);
  const float D = 1.15;
  d.xy += step(abs(d.xy), vec2(1e-4)) * 1e-4;
  vec2 tw = (step(0., d.xy) - p) / d.xy;
  float tz = D / max(1e-3, -d.z);
  float t = min(tz, min(tw.x, tw.y));
  vec3 q = vec3(p, 0.) + d * t;
  vec3 wall = mix(vec3(.802,.608,.611), mix(vec3(.613,.572,.572), vec3(.799,.489,.493), step(.66, b)), step(.33, b));
  vec3 col = wall;
  float depth = -q.z / D;
  if(t == tz){
    // parede do fundo: quadro e porta
    vec2 f = abs(q.xy - vec2(.32 + .3 * c, .62)) - vec2(.13, .10);
    float fr = max(f.x, f.y);
    col = mix(col, vec3(.097,.085,.085), step(fr, 0.)); col = mix(col, mix(vec3(1.71,.489,.504), vec3(.756,.631,.633), c), step(fr, -.025));
    col = mix(col, wall * .35, step(abs(q.x - (.8 - .6 * step(.5, c))), .09) * step(q.y, .58));
  } else if(t == tw.y) col = d.y > 0. ? vec3(.86) : vec3(.459,.161,.165) * (.8 + .4 * step(.5, fract(q.x * 5.)));
  else col = wall * .78;
  // luminária: queda de luz pela distância e canto escuro (oclusão)
  vec3 L = vec3(.5, .9, -.55 * D) - q;
  float fall = 1. / (1. + dot(L, L) * 3.2);
  vec3 e = min(vec3(q.xy, depth), 1. - vec3(q.xy, depth * .5));
  col *= fall * (.55 + .45 * smoothstep(0., .16, min(e.x, e.y)));
  float bulb = 0.;
  { float k = -.55 * D / min(d.z, -1e-3); vec2 m = p + d.xy * k; bulb = k < t ? smoothstep(.085, .05, length((m - vec2(.5, .84)) * vec2(1., 1.5))) : 0.; }
  // plano do meio da sala: sofá, estante ou planta
  float k = -.72 * D / min(d.z, -1e-3);
  if(k < t){
    vec2 m = p + d.xy * k; float solid = 0.;
    if(a < .36) solid = step(abs(m.x - .5), .30) * step(m.y, .34) + step(abs(abs(m.x - .5) - .30), .05) * step(m.y, .42);
    else if(a < .68) solid = step(abs(m.x - .24), .15) * step(m.y, .72) * step(.18, fract(m.y * 5.5));
    else solid = step(length((m - vec2(.72, .46)) * vec2(1., .8)), .13 + .03 * sin(atan(m.y - .46, m.x - .72) * 9.)) + step(abs(m.x - .72), .05) * step(m.y, .3);
    col = mix(col, mix(vec3(.166,.074,.075), vec3(.126,.106,.106), step(.68, a)), min(solid, 1.));
  }
  vec3 tone = b < .5 ? vec3(1.69,.479,.494) : b < .74 ? vec3(1.07,.801,.805) : b < .88 ? vec3(1.12,.352,.362) : vec3(.878,.749,.751);
  float on = step(h21(cell + seed * 1.3 + 11.), ${night ? ".52" : ".14"});
  vec3 lit = col * tone * ${night ? "3.1" : "1.5"} + tone * bulb * ${night ? "5." : "2."};
  vec3 dark = col * ${night ? "vec3(.042,.03,.03)" : "vec3(.261,.242,.242) * (1. - depth * .6)"};
  vec3 o = mix(dark, lit, on);
  // cortinas logo atrás do vidro
  float open = .26 + .24 * c;
  float cu = step(.55, h21(cell + 5.5 + seed)) * step(open, abs(p.x - .5) + .10);
  vec3 cloth = mix(vec3(.744,.304,.309), vec3(.746,.746,.746), step(.5, a)) * (.65 + .35 * sin(p.x * 95.));
  return mix(o, cloth * (on * tone * ${night ? ".62" : ".4"} + ${night ? "vec3(.023,.016,.016)" : "vec3(.16)"}), cu);
}`)
      .replace("#include <map_fragment>", /* glsl */ `#include <map_fragment>
        vec3 tile = texture2D(roughnessMap, vRoughnessMapUv).rgb;
        float isWall = step(tile.b, .05);
        float id = floor(dot(vColor.rgb, vec3(37., 91., 53.)) + .5);
        {
          vec4 big = texture2D(uNoise, vMapUv * vec2(.53, .47) + id * .137);
          vec4 fine = texture2D(uNoise, vMapUv * 3.1 + id * .31);
          float brick = dot(texture2D(map, vMapUv).rgb, vec3(.333));
          // mistura por altura: quem está mais "alto" em cada ponto vence
          float wA = (1. - smoothstep(.40, .62, big.r)) + brick * .55;
          float wB = smoothstep(.40, .62, big.r) + fine.b * .55;
          float m = max(wA, wB) - .18;
          float bA = max(wA - m, 0.), bB = max(wB - m, 0.);
          plaster = bB / (bA + bB) * isWall;
          diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * (.74 + fine.g * .30), plaster);
          // sujeira escorrida, mais forte embaixo das janelas
          float cy = fract(vMapUv.y * ${BAYS}.0);
          float drip = smoothstep(.45, .75, texture2D(uNoise, vec2(vMapUv.x * 5., vMapUv.y * .35) + id).b) * (1. - smoothstep(0., .9, abs(cy - .1)));
          diffuseColor.rgb *= 1. - drip * .42 * isWall;
        }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, plaster * .82));")
      .replace("#include <emissivemap_fragment>", /* glsl */ `
        float glass = step(tile.g, .2) * step(.2, tile.b);
        if(glass > .5){
          vec3 look = -normalize(vViewPosition);
          vec3 tx = normalize(tbn[0]), ty = normalize(tbn[1]);
          vec3 d = vec3(dot(look, tx), dot(look, ty), dot(look, nonPerturbedNormal));
          vec2 g = vMapUv * ${BAYS}.0;
          totalEmissiveRadiance = room(floor(g), fract(g), d, id);
          diffuseColor.rgb *= .25;
        } else totalEmissiveRadiance = vec3(0.);`);
  };
}
