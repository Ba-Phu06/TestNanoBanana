/** Scene 5 Spotlight: Right-lens aperture reveal and 7-part 3D mid-air exploded assembly renderer. */

import { TIMELINE as T, clamp, remap, smoothstep, easeOutCubic, snapDetent, beatEnvelope } from './timeline.js';

function setVis(el, visible, animate = false) {
  if (el._vis === visible) return;
  el._vis = visible;
  el.style.visibility = visible ? 'visible' : 'hidden';
  el.style.willChange = visible && animate ? 'transform' : 'auto';
}

export function renderExplodedSpotlight(p, px, py, reduced, dom, metrics) {
  const s5Active = p >= T.t4Start && p < T.t5End;
  setVis(dom.scene5Wrap, s5Active, true);
  if (!s5Active) {
    setVis(dom.explodedStage, false);
    return;
  }

  // Open Scene 5 optical lab: circle aperture on desktop, pure GPU opacity fade on mobile
  const t4 = smoothstep(remap(p, T.t4Start, T.t4End));
  if (metrics.isMobile || reduced) {
    if (dom.scene5Wrap.style.clipPath !== 'none') dom.scene5Wrap.style.clipPath = 'none';
    dom.scene5Wrap.style.opacity = reduced ? '1' : smoothstep(remap(t4, 0.25, 0.92)).toFixed(3);
  } else {
    dom.scene5Wrap.style.opacity = '1';
    if (t4 < 0.995) {
      const rxPct = ((metrics.vw / 2 + metrics.rigW * 0.2383) / metrics.vw) * 100;
      const radiusPct = 3 + easeOutCubic(t4) * 145;
      dom.scene5Wrap.style.clipPath = `circle(${radiusPct.toFixed(1)}% at ${rxPct.toFixed(2)}% 50%)`;
    } else if (dom.scene5Wrap.style.clipPath !== 'none') {
      dom.scene5Wrap.style.clipPath = 'none';
    }
  }

  const expVisible = p >= T.t4End - 0.015 && p < T.t5End;
  setVis(dom.explodedStage, expVisible, true);
  if (!expVisible) return;

  const entryOp = smoothstep(remap(p, T.t4End - 0.015, T.t4End + 0.012));
  const exitOp = 1 - smoothstep(remap(p, T.t5Start, T.t5Start + 0.025));
  dom.explodedStage.style.opacity = (entryOp * exitOp).toFixed(3);

  let sep = 0;
  if (p < T.expOpenEnd) {
    sep = smoothstep(remap(p, T.expOpenStart, T.expOpenEnd));
  } else if (p < T.expSnapStart) {
    sep = 1;
  } else {
    sep = snapDetent(remap(p, T.expSnapStart, T.expSnapEnd));
  }

  const isMobile = metrics.isMobile;
  const rotY = (reduced ? 0 : (isMobile ? -17 : -27)) * sep + (reduced ? 0 : px * 4);
  const rotX = (reduced ? 0 : (isMobile ? 5 : 8)) * sep + (reduced ? 0 : -py * 3);
  dom.explodedRig.style.transform = `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;

  const spreadZ = isMobile ? 34 : 68;
  const spreadX = isMobile ? 10 : 23;
  const layerOffsets = [
    [dom.partTemples, -2.6, 0],
    [dom.partHinges, -1.65, -4],
    [dom.partNosepads, -0.75, 10],
    [dom.partRims, 0, 0],
    [dom.partHighindex, 1.05, 0],
    [dom.partAr, 2.05, 0],
    [dom.partBluelight, 3.05, 0],
  ];

  for (const [el, slot, yNudge] of layerOffsets) {
    const tx = reduced ? 0 : slot * spreadX * sep;
    const ty = reduced ? 0 : yNudge * (isMobile ? 0.5 : 1) * sep;
    const tz = reduced ? 0 : slot * spreadZ * sep;
    el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px)`;
  }

  dom.partHighindex.style.opacity = clamp(0.32 + sep * 0.68, 0.25, 1).toFixed(3);
  dom.partAr.style.opacity = (sep * 0.92).toFixed(3);
  dom.partBluelight.style.opacity = (sep * 0.92).toFixed(3);

  const glintT = remap(p, T.expSnapEnd - 0.018, T.expSnapEnd + 0.015);
  const glintOp = glintT > 0 && glintT < 1 ? Math.sin(glintT * Math.PI) * 0.85 : 0;
  dom.snapGlint.style.opacity = glintOp.toFixed(3);
  if (glintOp > 0.01) {
    dom.snapGlint.style.backgroundPosition = `${(-30 + glintT * 160).toFixed(1)}% 0`;
  }

  dom.explodedLegend.style.opacity = beatEnvelope(p, 0.745, 0.768, 0.812, 0.835).toFixed(3);
}
