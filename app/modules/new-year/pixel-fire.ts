// Fire is sampled in a small pixel grid. Each tongue has its own rise time and
// sideways motion. Both the sparks and the sugar use the same flame coordinates.
const palette = ["", "#f4512b", "#ff792b", "#ff9e30", "#ffc447", "#ffdb62", "#ffef92", "#fff8c1", "#fffde2"];
const sin = Math.sin;
function hash(x: number, y: number) {
  let k = Math.imul(x, 367465343) ^ Math.imul(y, 374761393);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const u = x - i,
    v = y - j;
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
    (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
}
export function flameRows(t: number, heat: number) {
  const frame = new Uint8Array(96 * 96);
  if (heat <= 0) return frame;
  const size = 0.63 + 0.37 * heat;
  for (let y = 0; y < 69; y++) {
    const h = y / size,
      z = h / 60;
    const wave = sin(t * 4 - z * 7) * (0.3 + z) * 3 + sin(6 * t - z * 11) * 1.5;
    for (let x = -36; x <= 36; x++) {
      const l = x / (0.83 + 0.17 * heat) - wave - z * 3;
      const a = noise((l + 12) / 6, (h - t * 32) / 9) - 0.5;
      const b = noise((l - 20) / 3, (h - t * 39) / 5) - 0.5;
      const n = a * 0.52 + b * 0.29;
      const d = Math.abs(l + 3 * a);
      const core = 1.19 - h / 48 - d / 23;
      const left = 0.94 - h / (31 + sin(t * 4) * 6) - Math.abs(l + 14 + z * 4) / 11;
      const right = 0.97 - h / (36 + sin(t * 5) * 5) - Math.abs(l - 13 - z * 7) / 12;
      const lick = 0.67 - h / (32 + sin(t * 3) * 6) - Math.abs(d - 23) / 8;
      const value = Math.max(core, left, right, lick) + n;
      if (value > 0) frame[(78 - y) * 96 + x + 48] = Math.min(8, Math.floor(value * 8.4) + 1);
    }
  }
  return frame;
}
export function drawFlame(c: CanvasRenderingContext2D, t: number, heat: number, burst: number) {
  const frame = flameRows(t, heat);
  c.clearRect(0, 0, 96, 96);
  if (!heat) return;
  for (let y = 0; y < 80; y += 2)
    for (let x = 10; x <= 86; x += 2) {
      const value = frame[y * 96 + x];
      if (!value) continue;
      c.fillStyle = palette[value];
      c.fillRect(x, y, 2, 2);
    }
  for (let i = 0; i < 34; i++) {
    const extra = i >= 22;
    const age = extra ? burst : (t * (0.38 + hash(i, 0) * 0.44) + hash(i, 1)) % 1;
    if (age < 0 || age > 1) continue;
    const x = (hash(i, 2) - 0.5) * (extra ? 58 * age : 50) + 48 + sin(t * 3 + i * 71) * 2 + age * 6;
    const y = 67 - age * (45 + hash(i, 4) * 22) * (extra ? 1 : heat * 0.4 + 0.6);
    c.globalAlpha = 1 - age * 0.64;
    c.fillStyle = palette[2 + Math.floor(hash(i, 3) * 4)];
    const s = hash(i, 6) > 0.78 ? 3 : 2;
    c.fillRect(Math.round(x), Math.round(y), s, s);
  }
  c.globalAlpha = 1;
}

// Field recording by Dma62, CC0. https://commons.wikimedia.org/wiki/File:Fire_Crackle.wav
// One decoded recording supplies the bed and isolated wood snaps timed to sparks.
export function makeFireSound() {
  const ctx = new AudioContext();
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  let accents: AudioBuffer | undefined, sample: AudioBuffer | undefined, loading: Promise<void> | undefined;
  const abort = new AbortController();
  async function decode(file: string) {
    const res = await fetch("/new-year/2026/pixel/" + file + ".mp3", { signal: abort.signal });
    if (!res.ok) throw Error();
    return ctx.decodeAudioData(await res.arrayBuffer());
  }
  async function load() {
    // Two ElevenLabs resin snaps add variation. The recording can play by itself.
    [sample, accents] = await Promise.all([decode("embers"), decode("crackle").catch(() => undefined)]);
    if (abort.signal.aborted) return;
    const loop = ctx.createBufferSource();
    loop.buffer = sample;
    loop.loop = true;
    loop.connect(bus);
    loop.start();
  }
  return {
    level(value: number) {
      bus.gain.setTargetAtTime(value, ctx.currentTime, 0.09);
    },
    async resume() {
      await Promise.all([
        ctx.resume(),
        (loading ??= load().catch((e) => {
          loading = undefined;
          throw e;
        })),
      ]);
    },
    pop() {
      if (!sample || ctx.state !== "running") return;
      const node = ctx.createBufferSource(),
        gain = ctx.createGain();
      const accent = accents && Math.random() < 0.7;
      node.buffer = accent ? accents! : sample;
      node.playbackRate.value = 0.94 + Math.random() * 0.13;
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(accent ? 0.47 : 0.64, t + 0.025);
      gain.gain.linearRampToValueAtTime(0, t + 0.45);
      node.connect(gain).connect(bus);
      node.start(
        t,
        accent
          ? [0.04, 0.54, 1.13, 1.35, 2.46][Math.floor(Math.random() * 5)]
          : [5.63, 19.63, 24.64, 25.32, 26.99][Math.floor(Math.random() * 5)],
        0.5,
      );
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
      };
    },
    dispose() {
      abort.abort();
      void ctx.close();
    },
  };
}
