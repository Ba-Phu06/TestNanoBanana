/** Pure scroll choreography math and timing boundaries for KIRA AirFrame 01. */

export const TIMELINE = {
  headerRevealStart: 0.045,
  // T1: Desk drops away, AirFrame 01 rises to dead center, S2 blue-light studio enters
  t1Start: 0.12,
  t1End: 0.19,
  // T2: One-way architectural column wipe S2 -> S3 (sunlit afternoon street)
  t2Start: 0.34,
  t2End: 0.40,
  // T3: One-way architectural column wipe S3 -> S4 (neon rain night city)
  t3Start: 0.52,
  t3End: 0.58,
  // T4: Forward zoom straight through the right lens into S5 optical lab
  t4Start: 0.67,
  t4End: 0.73,
  // S5 Spotlight: Mid-air 7-part separation & precision snap-back
  expOpenStart: 0.73,
  expOpenEnd: 0.785,
  expSnapStart: 0.805,
  expSnapEnd: 0.855,
  // T5: Smooth upward studio reveal into S6 serene finale
  t5Start: 0.865,
  t5End: 0.915,
};

export function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function remap(v, a, b) {
  if (b === a) return v >= b ? 1 : 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export function smoothstep(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

export function easeOutCubic(t) {
  const c = clamp(t);
  return 1 - (1 - c) ** 3;
}

export function easeInOutQuart(t) {
  const c = clamp(t);
  return c < 0.5 ? 8 * c * c * c * c : 1 - ((-2 * c + 2) ** 4) / 2;
}

/** Smooth spring-detent snap curve for the 7 exploded layers locking back together. */
export function snapDetent(t) {
  const c = clamp(t);
  if (c === 0) return 1;
  if (c === 1) return 0;
  // Smooth ease-in-out with crisp subtle settle near zero
  const inv = 1 - c;
  return inv * inv * inv * (1 + 0.25 * Math.sin(c * Math.PI));
}

/** Envelope that fades cleanly in, holds at 1, and fades cleanly out. */
export function beatEnvelope(p, inA, inB, outA, outB) {
  if (p <= inA || p >= outB) return 0;
  if (p < inB) return smoothstep(remap(p, inA, inB));
  if (p > outA) return 1 - smoothstep(remap(p, outA, outB));
  return 1;
}
