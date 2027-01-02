/* Sons do site, feitos na hora com Web Audio (nenhum arquivo para baixar):
   passos, porta, banco, tablet, máquina e o ambiente da rua. Cada um junta
   ruído filtrado (estalos, pano, madeira) e tons curtos. O contexto só nasce
   num gesto do visitante, como os navegadores exigem. */
let ctx: AudioContext | null = null;
let white: AudioBuffer | null = null;

/* ---------------- Preferências ----------------
   Efeitos e ambiente ligam e desligam à parte; a escolha fica no navegador. */
export type SoundPrefs = { effects: boolean; ambience: boolean };
const KEY = "sound";
const DEFAULTS: SoundPrefs = { effects: true, ambience: true };
let prefs: SoundPrefs | null = null;
const listeners = new Set<() => void>();

export function readPrefs(): SoundPrefs {
  if (prefs) return prefs;
  prefs = DEFAULTS;
  try {
    prefs = { ...DEFAULTS, ...JSON.parse(window.localStorage.getItem(KEY) ?? "{}") };
  } catch {}
  return prefs!;
}
export const serverPrefs = () => DEFAULTS;
export function subscribePrefs(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function setPrefs(change: Partial<SoundPrefs>) {
  prefs = { ...readPrefs(), ...change };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {}
  wakeAudio();
  updateAmbience();
  listeners.forEach((cb) => cb());
}

/* ---------------- Peças ---------------- */

export function wakeAudio() {
  if (!ctx) {
    if (!("AudioContext" in window)) return;
    ctx = new AudioContext();
    white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // com a aba escondida, silêncio
    document.addEventListener("visibilitychange", () => void (document.hidden ? ctx?.suspend() : ctx?.resume()));
    updateAmbience();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

/** Volume que ataca rápido e some em `dur` segundos */
function envelope(c: AudioContext, t: number, dur: number, gain: number, attack = 0.004, out: AudioNode = c.destination) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}

function hiss(at: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 0.8, attack?: number, out?: AudioNode) {
  if (!ctx || !white) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = white;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  src.connect(filter).connect(envelope(ctx, t, dur, gain, attack, out));
  src.loop = true;
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function tone(at: number, dur: number, gain: number, from: number, to: number, type: OscillatorType = "sine", out?: AudioNode) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  osc.connect(envelope(ctx, t, dur, gain, undefined, out));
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
  if (!readPrefs().effects) return false;
  wakeAudio();
  return !!ctx;
}

/** `indoors`: piso de madeira, mais grave que a pedra da calçada */
export function playStep(indoors: boolean) {
  if (!readPrefs().effects || ctx?.state !== "running") return;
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

/** Máquina de lanches: a ficha cai e o visor acende; ao fechar, ele apaga */
export function playMachine(on: boolean) {
  if (!ready()) return;
  hiss(0, 0.03, 0.14, "bandpass", 2400, 3);
  if (on) {
    [2100, 2750, 2350].forEach((f, i) => tone(0.05 + i * 0.07, 0.16, 0.06, f, f * 0.98, "triangle"));
    tone(0.3, 0.12, 0.05, 660, 660, "square");
    tone(0.43, 0.18, 0.05, 990, 990, "square");
  } else {
    tone(0.03, 0.1, 0.05, 880, 660, "square");
    tone(0.13, 0.2, 0.16, 150, 50);
  }
}

/** Tecla da máquina; `ok` falso é o aviso de código errado */
export function playKey(ok: boolean) {
  if (!ready()) return;
  tone(0, ok ? 0.07 : 0.22, 0.045, ok ? 1050 : 210, ok ? 1050 : 180, "square");
}

/** A mola gira e o pacote cai na gaveta */
export function playVend() {
  if (!ready()) return;
  tone(0, 0.07, 0.045, 1050, 1050, "square");
  tone(0.08, 0.52, 0.05, 62, 74, "sawtooth");
  hiss(0.08, 0.52, 0.06, "bandpass", 1100, 2, 0.05);
  tone(0.84, 0.18, 0.32, 140, 48);
  hiss(0.84, 0.1, 0.2, "lowpass", 900);
  hiss(0.9, 0.12, 0.07, "highpass", 3000); // o papel do pacote
}

/* ---------------- Ambiente ----------------
   Manhã: brisa e passarinhos. Noite: grilos e o rumor da cidade. De vez em
   quando passa um carro ao longe. Dentro das salas, tudo chega abafado. */
const place = { night: null as boolean | null, indoors: false };
let air: { night: boolean; out: GainNode; wall: BiquadFilterNode; stop: () => void } | null = null;

export function setAmbience(night: boolean | null, indoors: boolean) {
  place.night = night;
  place.indoors = indoors;
  updateAmbience();
}

function updateAmbience() {
  if (!ctx) return;
  const on = readPrefs().ambience && place.night !== null;
  if (air && (!on || air.night !== place.night)) {
    air.stop();
    air = null;
  }
  if (on && !air) air = startAmbience(ctx, place.night!);
  if (!air) return;
  const t = ctx.currentTime;
  air.out.gain.setTargetAtTime(place.indoors ? 0.3 : 0.5, t, 0.5);
  air.wall.frequency.setTargetAtTime(place.indoors ? 480 : 14000, t, 0.15);
}

function startAmbience(c: AudioContext, night: boolean) {
  const out = c.createGain();
  out.gain.value = 0;
  const wall = c.createBiquadFilter();
  wall.type = "lowpass";
  wall.frequency.value = 14000;
  wall.connect(out).connect(c.destination);

  // fundo contínuo: ruído grave de 7 s (longo, para a repetição não aparecer)
  const buffer = c.createBuffer(1, c.sampleRate * 7, c.sampleRate);
  const d = buffer.getChannelData(0);
  const fade = c.sampleRate;
  let low = 0;
  for (let i = 0; i < d.length; i++) d[i] = (low = low * 0.985 + (Math.random() * 2 - 1) * 0.12);
  // o fim se mistura ao começo: a emenda não estala
  for (let i = 0; i < fade; i++) d[i] = d[i] * (i / fade) + d[d.length - fade + i] * (1 - i / fade);
  const bed = c.createBufferSource();
  bed.buffer = buffer;
  bed.loop = true;
  bed.loopEnd = 6;
  const tint = c.createBiquadFilter();
  tint.type = night ? "lowpass" : "bandpass";
  tint.frequency.value = night ? 240 : 620;
  tint.Q.value = 0.4;
  const level = c.createGain();
  level.gain.value = night ? 0.16 : 0.2;
  // a brisa vai e vem
  const sway = c.createOscillator();
  sway.frequency.value = night ? 0.05 : 0.11;
  const depth = c.createGain();
  depth.gain.value = level.gain.value * 0.45;
  sway.connect(depth).connect(level.gain);
  bed.connect(tint).connect(level).connect(wall);
  bed.start();
  sway.start();

  const timers = new Set<number>();
  /** Repete `play` em intervalos sorteados entre `min` e `max` segundos */
  const every = (min: number, max: number, play: (pan: AudioNode) => void) => {
    const next = () => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (c.state === "running") {
          const pan = c.createStereoPanner();
          pan.pan.value = Math.random() * 1.6 - 0.8;
          pan.connect(wall);
          play(pan);
          window.setTimeout(() => pan.disconnect(), 7000);
        }
        next();
      }, (min + Math.random() * (max - min)) * 1000);
      timers.add(id);
    };
    next();
  };
  if (night) {
    // dois grilos, cada um no seu tom e compasso
    for (const [pitch, min, max] of [[4250, 0.55, 0.8], [3700, 0.9, 1.7]])
      every(min, max, (pan) => {
        for (let i = 0; i < 4; i++) tone(i * 0.042, 0.034, 0.02, pitch, pitch * 1.01, "sine", pan);
      });
  } else {
    every(1.1, 3.6, (pan) => {
      const base = 2300 + Math.random() * 1500;
      const notes = 2 + Math.floor(Math.random() * 4);
      const up = Math.random() < 0.5;
      for (let i = 0; i < notes; i++) tone(i * 0.13, 0.09, 0.035, base * (up ? 0.85 : 1.2), base * (up ? 1.2 : 0.85), "sine", pan);
    });
  }
  every(11, 26, (pan) => hiss(0, 5, night ? 0.05 : 0.035, "bandpass", 340, 0.7, 2.2, pan));

  return {
    night,
    out,
    wall,
    stop() {
      timers.forEach((id) => window.clearTimeout(id));
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, 0.25);
      bed.stop(t + 1.5);
      sway.stop(t + 1.5);
      bed.onended = () => out.disconnect();
    },
  };
}
