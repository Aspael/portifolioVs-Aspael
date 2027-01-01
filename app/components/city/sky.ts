import * as T from "three";

/* Dispersão de Rayleigh e Mie: a luz do sol (ou da lua) atravessa a atmosfera
   e cada cor se espalha de um jeito; o azul, 5,7 vezes mais que o vermelho.
   Por isso o céu é azul no alto e quente perto do horizonte. O cálculo
   completo (16 passos no olhar × 6 até o astro) é feito uma vez só e guardado
   numa textura HDR, que o céu e a iluminação por imagem consultam. */
const SCATTER = /* glsl */ `
uniform vec3 sun; varying vec2 vUv;
const float RE = 6371e3, RA = 6471e3;
float far(vec3 o, vec3 d, float r){ float b = dot(o, d); return -b + sqrt(max(0., b * b - dot(o, o) + r * r)); }
void main(){
  float az = (vUv.x - .5) * 6.2831853;
  float el = vUv.y * vUv.y * 1.5707963;
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  vec3 o = vec3(0., RE + 60., 0.);
  vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6);
  float bM = 6e-6;
  float ds = far(o, d, RA) / 16.;
  float oR = 0., oM = 0.;
  vec3 sR = vec3(0.), sM = vec3(0.);
  for(int i = 0; i < 16; i++){
    vec3 p = o + d * ds * (float(i) + .5);
    float h = max(0., length(p) - RE);
    float dR = exp(-h / 8000.) * ds, dM = exp(-h / 1200.) * ds;
    oR += dR; oM += dM;
    float dl = far(p, sun, RA) / 6.;
    float lR = 0., lM = 0.;
    for(int j = 0; j < 6; j++){ float q = max(0., length(p + sun * dl * (float(j) + .5)) - RE); lR += exp(-q / 8000.) * dl; lM += exp(-q / 1200.) * dl; }
    vec3 a = exp(-(bR * (oR + lR) + bM * 1.1 * (oM + lM)));
    sR += a * dR; sM += a * dM;
  }
  float mu = dot(d, sun);
  float g = .76;
  float pR = .0596831 * (1. + mu * mu);
  float pM = .1193662 * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(max(1e-3, 1. + g * g - 2. * g * mu), 1.5));
  gl_FragColor = vec4((sR * bR * pR + sM * bM * pM) * 20., 1.);
}`;

/** Consulta da atmosfera pela direção do olhar */
export const ATMOSPHERE = /* glsl */ `
uniform sampler2D air;
vec3 atmosphere(vec3 d){
  float el = asin(clamp(d.y, 0., 1.)) / 1.5707963;
  return texture2D(air, vec2(atan(d.x, -d.z) / 6.2831853 + .5, sqrt(el))).rgb;
}`;

export function bakeAtmosphere(renderer: T.WebGLRenderer, sun: T.Vector3) {
  const rt = new T.WebGLRenderTarget(192, 96, { type: T.HalfFloatType, depthBuffer: false });
  rt.texture.wrapS = T.RepeatWrapping;
  const mat = new T.ShaderMaterial({ uniforms: { sun: { value: sun.clone().normalize() } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: SCATTER, depthTest: false, depthWrite: false });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  renderer.setRenderTarget(rt);
  renderer.render(quad, new T.OrthographicCamera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  mat.dispose();
  return rt;
}
