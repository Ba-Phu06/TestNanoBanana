/** Pure reversible parallax & optical lens stage renderer (zero DOM layout reads per frame). */

import { TIMELINE as T, remap, smoothstep, easeOutCubic, beatEnvelope } from './timeline.js';
import { renderExplodedSpotlight } from './exploded-renderer.js';

function setVis(el, visible, animate = false) {
  if (el._vis === visible) return;
  el._vis = visible;
  el.style.visibility = visible ? 'visible' : 'hidden';
  el.style.willChange = visible && animate ? 'transform' : 'auto';
}

function setClip(el, val) {
  if (el._clip === val) return;
  el._clip = val;
  el.style.clipPath = val;
}

function setBeat(el, opacity, yOffsetPx = 0, interactive = false) {
  const visible = opacity > 0.005;
  setVis(el, visible, true);
  if (!visible) return;
  el.style.opacity = opacity.toFixed(3);
  el.style.transform = `translate3d(-50%, ${yOffsetPx.toFixed(1)}px, 0)`;
  el.classList.toggle('is-interactive', interactive && opacity > 0.5);
}

/** Sync sharp interior lens mask ONLY when pixel geometry actually changes (0 repaints while locked). */
function syncLensPortalMask(dom, metrics, rigScale, txPx, tyPx) {
  const ox = metrics.rigW * 0.7383;
  const oy = metrics.rigH * 0.4975;
  const baseLeft = (metrics.vw - metrics.rigW) / 2 + txPx;
  const baseTop = (metrics.vh - metrics.rigH) / 2 + tyPx;

  const maskW = metrics.rigW * rigScale;
  const maskH = metrics.rigH * rigScale;
  const maskX = baseLeft + ox - ox * rigScale;
  const maskY = baseTop + oy - oy * rigScale;

  const sizeVal = `${maskW.toFixed(1)}px ${maskH.toFixed(1)}px`;
  const posVal = `${maskX.toFixed(1)}px ${maskY.toFixed(1)}px`;
  const key = `${sizeVal}|${posVal}`;
  if (dom._lastMaskKey === key) return;
  dom._lastMaskKey = key;

  dom.sharpPortal.style.webkitMaskSize = sizeVal;
  dom.sharpPortal.style.maskSize = sizeVal;
  dom.sharpPortal.style.webkitMaskPosition = posVal;
  dom.sharpPortal.style.maskPosition = posVal;
}

function renderWipeWorlds(p, px, py, reduced, dom, metrics) {
  const worldsActive = p >= T.t1Start && p < T.t4End + 0.004;
  setVis(dom.worldBlurWrap, worldsActive);

  if (!worldsActive) {
    setVis(dom.wipeBlur, false);
    setVis(dom.wipeSharp, false);
    return;
  }

  const noDrift = reduced || metrics.isMobile;
  const driftX = noDrift ? 0 : (p - 0.18) * -28 + px * 14;
  const driftY = noDrift ? 0 : py * 8;
  const worldTransform = `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0)`;

  const s2Active = p < T.t2End;
  setVis(dom.blurS2, s2Active, true);
  setVis(dom.sharpS2, s2Active, true);
  if (s2Active) {
    dom.blurS2.style.transform = worldTransform;
    dom.sharpS2.style.transform = worldTransform;
    const t1 = smoothstep(remap(p, T.t1Start, T.t1End));
    const s2BottomClip = reduced || t1 >= 0.995 ? 0 : (1 - t1) * 100;
    setClip(dom.sharpS2, s2BottomClip <= 0.05 ? 'none' : `inset(0 0 ${s2BottomClip.toFixed(2)}% 0)`);
  }

  const s3Active = p >= T.t2Start && p < T.t3End;
  setVis(dom.blurS3, s3Active, true);
  setVis(dom.sharpS3, s3Active, true);
  if (s3Active) {
    const t2 = smoothstep(remap(p, T.t2Start, T.t2End));
    const clipLeftPct = reduced ? (p >= T.t2Start ? 0 : 100) : (1 - t2) * 100;
    const clipVal = clipLeftPct <= 0.05 ? 'none' : `inset(0 0 0 ${clipLeftPct.toFixed(2)}%)`;
    setClip(dom.blurS3, clipVal);
    setClip(dom.sharpS3, clipVal);
    dom.blurS3.style.transform = worldTransform;
    dom.sharpS3.style.transform = worldTransform;
  }

  const s4Active = p >= T.t3Start;
  setVis(dom.blurS4, s4Active, true);
  setVis(dom.sharpS4, s4Active, true);
  if (s4Active) {
    const t3 = smoothstep(remap(p, T.t3Start, T.t3End));
    const clipLeftPct = reduced ? (p >= T.t3Start ? 0 : 100) : (1 - t3) * 100;
    const clipVal = clipLeftPct <= 0.05 ? 'none' : `inset(0 0 0 ${clipLeftPct.toFixed(2)}%)`;
    const s4LiftPx = metrics.isMobile ? 0 : -Math.round(metrics.vh * 0.038);
    const s4Transform = `translate3d(${driftX.toFixed(2)}px, ${(driftY + s4LiftPx).toFixed(2)}px, 0)`;
    setClip(dom.blurS4, clipVal);
    setClip(dom.sharpS4, clipVal);
    dom.blurS4.style.transform = s4Transform;
    dom.sharpS4.style.transform = s4Transform;
  }

  const inT2 = !reduced && p >= T.t2Start && p <= T.t2End;
  const inT3 = !reduced && p >= T.t3Start && p <= T.t3End;
  const wipeActive = inT2 || inT3;
  setVis(dom.wipeBlur, wipeActive, true);
  setVis(dom.wipeSharp, wipeActive, true);
  if (wipeActive) {
    const tW = inT2 ? smoothstep(remap(p, T.t2Start, T.t2End)) : smoothstep(remap(p, T.t3Start, T.t3End));
    const colShiftPct = 58 - tW * 116;
    const colTx = `translate3d(${colShiftPct.toFixed(2)}%, 0, 0)`;
    dom.wipeBlur.style.transform = colTx;
    dom.wipeSharp.style.transform = colTx;
  }
}

export function renderStage(p, pointer, reduced, dom, metrics) {
  const px = reduced ? 0 : pointer.x;
  const py = reduced ? 0 : pointer.y;

  // 1. Minimal bar-free corner header (strictly hidden & inert at p = 0)
  const headerVisible = p >= T.headerRevealStart;
  if (dom._hdrVis !== headerVisible) {
    dom._hdrVis = headerVisible;
    dom.header.classList.toggle('is-visible', headerVisible);
    dom.header.inert = !headerVisible;
  }
  const darkHeaderInk = (p >= 0.39 && p < 0.565) || p >= 0.908;
  if (dom._hdrDark !== darkHeaderInk) {
    dom._hdrDark = darkHeaderInk;
    dom.header.classList.toggle('is-dark-ink', darkHeaderInk);
  }

  // 2. Scene 1: Misty morning desk & monumental Z-sandwiched cover title
  const s1Active = p < T.t1End;
  setVis(dom.scene1, s1Active, true);
  setVis(dom.coverTitleLayer, s1Active, true);
  setVis(dom.s1NearWrap, s1Active, true);

  const t1 = smoothstep(remap(p, T.t1Start, T.t1End));
  if (s1Active) {
    const s1DropPct = reduced ? (p >= T.t1Start ? 100 : 0) : t1 * 100;
    setClip(dom.scene1, s1DropPct <= 0.05 ? 'none' : `inset(${s1DropPct.toFixed(2)}% 0 0 0)`);
    dom.scene1.style.transform = `translate3d(${(px * 10).toFixed(1)}px, ${(t1 * 48 + py * 6).toFixed(1)}px, 0)`;

    const titleOut = smoothstep(remap(p, 0.03, 0.135));
    dom.coverTitleLayer.style.opacity = (1 - titleOut).toFixed(3);
    dom.coverTitleLayer.style.transform = `translate3d(${(px * -12).toFixed(1)}px, ${(-titleOut * 54 + py * -8).toFixed(1)}px, 0)`;

    const nearDrop = reduced ? (p >= T.t1Start ? 180 : 0) : t1 * 220;
    dom.s1NearWrap.style.opacity = (1 - smoothstep(remap(p, 0.11, 0.175))).toFixed(3);
    dom.s1NearWrap.style.transform = `translate3d(${(px * -28).toFixed(1)}px, ${(nearDrop + py * -14).toFixed(1)}px, 0)`;
  }

  // 3. Pre-Blurred & Sharp Dual Optical Worlds (Scenes 2, 3, 4)
  renderWipeWorlds(p, px, py, reduced, dom, metrics);

  // 4. Hero AirFrame 01 Glasses Rig (pure GPU compositor transform + opacity; zero live blur filter)
  const heroActive = p < T.t4End + 0.004;
  setVis(dom.heroRig, heroActive, true);

  const sharpPortalActive = p >= T.t1Start + 0.01 && p < T.t4Start + 0.038;
  setVis(dom.sharpPortal, sharpPortalActive);

  if (heroActive) {
    const deskY = (metrics.isMobile ? metrics.vh * 0.215 : metrics.vh * 0.145) * (1 - t1);
    const deskScale = 1 - 0.04 * (1 - t1);
    const t4 = smoothstep(remap(p, T.t4Start, T.t4End));
    const zoomScale = reduced ? 1 : 1 + easeOutCubic(t4) * (metrics.isMobile ? 4.2 : 5.2);
    const totalScale = deskScale * zoomScale;

    const subtleX = p < T.t1End ? px * -16 * (1 - t1) : 0;
    const subtleY = deskY + (p < T.t1End ? py * -9 * (1 - t1) : 0);

    dom.heroRig.style.transform = `translate3d(calc(-50% + ${subtleX.toFixed(1)}px), calc(-50% + ${subtleY.toFixed(1)}px), 0) scale(${totalScale.toFixed(4)})`;
    dom.heroRig.style.opacity = t4 > 0.55 ? (1 - remap(t4, 0.55, 1)).toFixed(3) : '1';
    dom.heroShadow.style.opacity = (1 - smoothstep(remap(p, 0.115, 0.165))).toFixed(3);
    dom.lensSheen.style.opacity = (t1 * (1 - t4) * 0.85).toFixed(3);

    if (sharpPortalActive) {
      dom.sharpPortal.style.opacity = (smoothstep(remap(p, T.t1Start + 0.01, T.t1End)) * (1 - remap(t4, 0.15, 0.62))).toFixed(3);
      syncLensPortalMask(dom, metrics, totalScale, subtleX, subtleY);
    }
  }

  // 5. Scene 5: Right-lens zoom into Optical Lab + 7-part Mid-Air Exploded Engineering Stack
  renderExplodedSpotlight(p, px, py, reduced, dom, metrics);

  // 6. Scene 6: Serene Studio Close-Up Finale
  const s6Active = p >= T.t5Start;
  setVis(dom.scene6Wrap, s6Active, true);
  if (s6Active) {
    const t5 = smoothstep(remap(p, T.t5Start, T.t5End));
    const revealTopPct = reduced ? 0 : (1 - t5) * 100;
    setClip(dom.scene6Wrap, revealTopPct <= 0.05 ? 'none' : `inset(${revealTopPct.toFixed(2)}% 0 0 0)`);

    const s6DriftY = reduced ? 0 : (1 - t5) * 32 + py * -6;
    dom.s6GlassesWrap.style.transform = `translate3d(calc(-50% + ${(px * -14).toFixed(1)}px), ${s6DriftY.toFixed(1)}px, 0)`;
    dom.s6NearWrap.style.transform = `translate3d(${(px * -26).toFixed(1)}px, ${((1 - t5) * 60 + py * -14).toFixed(1)}px, 0)`;
  }

  // 7. Editorial Story Beats
  const b2Op = beatEnvelope(p, 0.185, 0.21, 0.315, 0.34);
  const b3Op = beatEnvelope(p, 0.395, 0.42, 0.495, 0.52);
  const b4Op = beatEnvelope(p, 0.575, 0.60, 0.65, 0.672);
  const b5Op = beatEnvelope(p, 0.725, 0.748, 0.845, 0.866);
  const b6Op = smoothstep(remap(p, 0.905, 0.938));

  setBeat(dom.beat2, b2Op, reduced ? 0 : (1 - b2Op) * 12);
  setBeat(dom.beat3, b3Op, reduced ? 0 : (1 - b3Op) * 12);
  setBeat(dom.beat4, b4Op, reduced ? 0 : (1 - b4Op) * 12);
  setBeat(dom.beat5, b5Op, reduced ? 0 : (1 - b5Op) * 12);
  setBeat(dom.beat6, b6Op, reduced ? 0 : (1 - b6Op) * 14, true);
}
