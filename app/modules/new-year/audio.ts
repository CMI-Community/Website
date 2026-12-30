// The browser sends only mono 16-bit PCM. No container metadata or auxiliary chunks.
export const rate = 16000;
export const maxSeconds = 20;
export const maxVoiceBytes = 44 + 2 * maxSeconds * rate;

function header(bytes: number) {
  const data = new Uint8Array(44);
  const u = new DataView(data.buffer);
  data.set(new TextEncoder().encode("RIFF    WAVEfmt "));
  u.setUint32(4, 36 + bytes, true);
  u.setUint32(16, 16, true);
  u.setUint16(20, 1, true);
  u.setUint16(22, 1, true);
  u.setUint32(24, rate, true);
  u.setUint32(28, rate * 2, true);
  u.setUint16(32, 2, true);
  u.setUint16(34, 16, true);
  data.set(new TextEncoder().encode("data"), 36);
  u.setUint32(40, bytes, true);
  return data;
}
export function validVoice(bytes: Uint8Array) {
  return (
    bytes.length >= 44 + rate / 2 &&
    bytes.length <= maxVoiceBytes &&
    bytes.length % 2 === 0 &&
    header(bytes.length - 44).every((n, i) => bytes[i] === n)
  );
}
export function packVoice(samples: Float32Array) {
  const out = new Uint8Array(44 + samples.length * 2);
  out.set(header(out.length - 44));
  const view = new DataView(out.buffer);
  for (let i = 0; i < samples.length; i++)
    view.setInt16(44 + i * 2, Math.round(32767 * Math.max(-1, Math.min(1, samples[i]))), true);
  return out;
}
