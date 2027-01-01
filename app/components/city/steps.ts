import * as T from "three";

/* Poeirinha dos passos: um punhado de discos macios que sobem, crescem e
   somem. Uma malha instanciada só, com as posições refeitas a cada quadro. */
const N = 24;
const LIFE = 0.55;

export function createPuffs(night: boolean) {
  const geo = new T.PlaneGeometry(1, 1);
  const age = new T.InstancedBufferAttribute(new Float32Array(N).fill(1), 1);
  geo.setAttribute("age", age);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint: { value: night ? new T.Color(0.5, 0.3, 0.55) : new T.Color(0.95, 0.88, 0.9) } },
    vertexShader: "attribute float age; varying float vAge; varying vec2 vUv; void main(){ vAge = age; vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform vec3 tint; varying float vAge; varying vec2 vUv; void main(){ float a = smoothstep(1., .15, length(vUv)) * (1. - vAge) * .5; if(a < .004) discard; gl_FragColor = vec4(tint, a); }",
  });
  const mesh = new T.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  mesh.layers.set(1); // o espelho do chão não precisa dela
  const list = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, s: 0, t: 1, path: 0 }));
  const m = new T.Matrix4();
  let next = 0;
  return {
    mesh,
    emit(x: number, y: number, z: number, path: number, face: number) {
      for (let i = 0; i < 4; i++) {
        const k = (next * 0.618) % 1;
        Object.assign(list[next++ % N], { x: x - face * k * 0.25, y, z: z + 0.02 * i, vx: -face * (0.3 + k * 0.6), vy: 0.15 + ((k * 7) % 1) * 0.45, s: 0.1 + k * 0.1, t: 0, path });
      }
    },
    /** `path`: quanto o personagem já andou (a poeira fica onde foi levantada) */
    update(dt: number, path: number) {
      list.forEach((p, i) => {
        p.t = Math.min(1, p.t + dt / LIFE);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const s = p.t < 1 ? p.s * (1 + p.t * 2.2) : 0;
        mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p.x - (path - p.path), p.y, p.z));
        age.setX(i, p.t);
      });
      mesh.instanceMatrix.needsUpdate = age.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}
