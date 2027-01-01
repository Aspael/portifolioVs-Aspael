/* Som dos passos, feito na hora com Web Audio (nenhum arquivo para baixar):
   um estalo curto de ruído filtrado e o baque do calcanhar. O contexto só nasce
   quando o visitante anda, como os navegadores exigem. */
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function wakeAudio() {
  if (!ctx) {
    if (!("AudioContext" in window)) return;
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

/** `indoors`: piso de madeira, mais grave que a pedra da calçada */
export function playStep(indoors: boolean) {
  if (!ctx || !noise || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const vary = 0.9 + Math.random() * 0.2;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = vary;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = (indoors ? 480 : 1500) * vary;
  filter.Q.value = 0.8;
  const click = ctx.createGain();
  click.gain.value = indoors ? 0.16 : 0.11;
  src.connect(filter).connect(click).connect(ctx.destination);
  src.start(t);

  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime((indoors ? 115 : 90) * vary, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.08);
  const thud = ctx.createGain();
  thud.gain.setValueAtTime(indoors ? 0.14 : 0.08, t);
  thud.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  osc.connect(thud).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.11);
}
