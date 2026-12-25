export const FPS = 30;
export const clamp = value => Math.min(1, Math.max(0, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * t * (t * (6 * t - 15) + 10);

export function phase(frame, start, end, ease = smooth) {
  if (end <= start) throw new RangeError('Timing span must have positive length');
  return ease(clamp((frame - start) / (end - start)));
}

export function createTrack(keys, resolveEase) {
  if (!keys.length || keys.some(([f, v], i) =>
    !Number.isInteger(f) || (i && f <= keys[i - 1][0]) ||
    !Array.isArray(v) || v.length !== keys[0][1].length || !v.every(Number.isFinite))) {
    throw new Error('Track needs ordered integer frames and matching finite vectors');
  }
  const segments = keys.slice(1).map(([end, to, name], i) => {
    const [start, from] = keys[i];
    return { start, end, from, to, ease: name ? resolveEase(name) : smooth };
  });
  return frame => {
    const s = segments.find(segment => frame <= segment.end);
    if (!s) return [...keys.at(-1)[1]];
    const t = phase(frame, s.start, s.end, s.ease);
    return s.from.map((value, i) => mix(value, s.to[i], t));
  };
}

export function frameAt(seconds, frames) {
  if (!Number.isFinite(seconds) || !Number.isInteger(frames) || frames < 1) {
    throw new RangeError('Invalid time or frame count');
  }
  return Math.min(frames - 1, Math.max(0, Math.floor(seconds * FPS + 1e-7)));
}

export function samplesAt(frame, sampleRate) {
  return Math.round(frame * sampleRate / FPS);
}

export function countReached(frame, eventFrames) {
  return eventFrames.reduce((count, event) => count + Number(frame >= event), 0);
}

// The first and last values are exactly the seated pose. Only the free stroke overshoots.
export function assemblyStroke(frame, { release, open, returnAt, contact, settle, overshoot = 0.035 }) {
  if (frame < open) return phase(frame, release, open);
  if (frame < returnAt) return 1;
  if (frame < contact) {
    const t = phase(frame, returnAt, contact, x => x * x * (2 - x));
    return 1 - t;
  }
  if (frame === contact || frame >= settle) return 0;
  const t = phase(frame, contact, settle, x => x);
  return -overshoot * Math.sin(Math.PI * 2 * t) * (1 - t) ** 3;
}
