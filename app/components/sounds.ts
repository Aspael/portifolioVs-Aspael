/* Sons do site, feitos na hora com Web Audio (nenhum arquivo para baixar):
   passos, porta, banco e tablet. Cada um junta ruído filtrado (estalos, pano,
   madeira) e tons curtos. O contexto só nasce num gesto do visitante, como os
   navegadores exigem. */
let ctx: AudioContext | null = null;
let white: AudioBuffer | null = null;
let muted = false;

export function setMuted(v: boolean) {
  muted = v;
}

export function wakeAudio() {
  if (!ctx) {
    if (!("AudioContext" in window)) return;
    ctx = new AudioContext();
    white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

/** Volume que ataca rápido e some em `dur` segundos */
function envelope(c: AudioContext, t: number, dur: number, gain: number, attack = 0.004) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(c.destination);
  return g;
}

function hiss(at: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 0.8, attack?: number) {
  if (!ctx || !white) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = white;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  src.connect(filter).connect(envelope(ctx, t, dur, gain, attack));
  src.start(t, Math.random() * 0.5, dur + 0.02);
}

function tone(at: number, dur: number, gain: number, from: number, to: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  osc.connect(envelope(ctx, t, dur, gain));
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Rangido de madeira ou dobradiça: uma serra que treme, presa num filtro estreito */
function creak(at: number, dur: number, gain: number, from: number, to: number) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.linearRampToValueAtTime(to, t + dur);
  const shake = ctx.createOscillator();
  shake.frequency.value = 17;
  const depth = ctx.createGain();
  depth.gain.value = from * 0.16;
  shake.connect(depth).connect(osc.frequency);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from * 7, t);
  filter.frequency.linearRampToValueAtTime(to * 7, t + dur);
  filter.Q.value = 5;
  osc.connect(filter).connect(envelope(ctx, t, dur, gain, dur * 0.3));
  for (const o of [osc, shake]) {
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/** Liga o áudio (o som nasce de um clique ou tecla) e diz se pode tocar */
function ready() {
  if (muted) return false;
  wakeAudio();
  return !!ctx;
}

/** `indoors`: piso de madeira, mais grave que a pedra da calçada */
export function playStep(indoors: boolean) {
  if (muted || ctx?.state !== "running") return;
  const vary = 0.9 + Math.random() * 0.2;
  hiss(0, 0.07, indoors ? 0.16 : 0.11, "bandpass", (indoors ? 480 : 1500) * vary);
  tone(0, 0.1, indoors ? 0.14 : 0.08, (indoors ? 115 : 90) * vary, 45);
}

/** Maçaneta e dobradiça */
export function playDoorOpen() {
  if (!ready()) return;
  hiss(0, 0.03, 0.22, "bandpass", 2600, 3);
  hiss(0.07, 0.04, 0.16, "bandpass", 1700, 3);
  creak(0.1, 0.42, 0.14, 78, 132);
}

/** Batida da porta e o clique do trinco */
export function playDoorClose() {
  if (!ready()) return;
  tone(0, 0.24, 0.34, 130, 42);
  hiss(0, 0.13, 0.26, "lowpass", 620);
  hiss(0.07, 0.03, 0.16, "bandpass", 2300, 3);
}

/** Banco: o pano da roupa, o peso do corpo e a madeira cedendo */
export function playSit(down: boolean) {
  if (!ready()) return;
  hiss(0, 0.22, 0.09, "bandpass", down ? 900 : 1300, 0.6, 0.06);
  if (down) tone(0.2, 0.14, 0.2, 105, 48);
  creak(down ? 0.22 : 0.04, 0.2, 0.09, down ? 120 : 95, down ? 88 : 125);
}

/** Toque do dedo na tela do tablet */
export function playTap() {
  if (!ready()) return;
  hiss(0, 0.02, 0.1, "highpass", 2500);
  tone(0, 0.06, 0.1, 1320, 880);
}

/** Tablet ligando ou desligando */
export function playTablet(on: boolean) {
  if (!ready()) return;
  hiss(0, 0.02, 0.1, "highpass", 2500);
  (on ? [523, 784, 1047] : [784, 523]).forEach((f, i) => tone(i * 0.075, 0.13, 0.08, f, f * 1.01, "triangle"));
}
