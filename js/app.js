/** Application bootstrap: hybrid cinema-to-editorial scroll loop, cached metrics, and QA hooks. */

import { clamp } from './timeline.js';
import { renderStage } from './stage-renderer.js';
import { initModals } from './modals.js';
import { initHybridSections } from './hybrid-sections.js';

const DOM_IDS = {
  loader: 'stage-loader', header: 'site-header', brandHome: 'brand-home',
  scrollProgress: 'scroll-progress', scrollProgressBar: 'scroll-progress-bar',
  stage: 'stage', cinemaTrack: 'top', scene1: 'scene-1', coverTitleLayer: 'cover-title-layer',
  s1NearWrap: 's1-near-wrap', worldBlurWrap: 'world-blur-wrap',
  blurS2: 'blur-s2', blurS3: 'blur-s3', blurS4: 'blur-s4', wipeBlur: 'wipe-blur',
  sharpPortal: 'world-sharp-portal', sharpS2: 'sharp-s2', sharpS3: 'sharp-s3',
  sharpS4: 'sharp-s4', wipeSharp: 'wipe-sharp', heroRig: 'hero-glasses-rig',
  heroShadow: 'hero-glasses-shadow', lensSheen: 'lens-sheen', scene5Wrap: 'scene-5-wrap',
  explodedStage: 'exploded-stage', explodedRig: 'exploded-rig', explodedLegend: 'exploded-legend',
  snapGlint: 'snap-glint', partTemples: 'part-temples', partHinges: 'part-hinges',
  partNosepads: 'part-nosepads', partRims: 'part-rims', partHighindex: 'part-highindex',
  partAr: 'part-ar', partBluelight: 'part-bluelight', scene6Wrap: 'scene-6-wrap',
  s6GlassesWrap: 's6-glasses-wrap', s6NearWrap: 's6-near-wrap',
  beat2: 'beat-2', beat3: 'beat-3', beat4: 'beat-4', beat5: 'beat-5', beat6: 'beat-6',
};

function collectDom() {
  const out = {};
  for (const [k, id] of Object.entries(DOM_IDS)) out[k] = document.getElementById(id);
  return out;
}

function measureMetrics(dom) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rigW = dom.heroRig.offsetWidth || Math.min(vw * 0.52, 760);
  const rigH = dom.heroRig.offsetHeight || rigW * (400 / 980);
  const trackH = dom.cinemaTrack ? dom.cinemaTrack.offsetHeight : vh * 8.2;
  const cinemaScrollLen = Math.max(1, trackH - vh);
  return { vw, vh, rigW, rigH, cinemaScrollLen, isMobile: vw <= 720 };
}

function waitForImages(imgs, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const pending = imgs.filter((img) => !(img.complete && img.naturalWidth > 0));
    if (pending.length === 0) { resolve(); return; }
    let remaining = pending.length;
    const timer = setTimeout(resolve, timeoutMs);
    const done = () => { if (--remaining <= 0) { clearTimeout(timer); resolve(); } };
    for (const img of pending) {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });
}

function warmDecodeSequential() {
  const queue = Array.from(document.querySelectorAll('.stage img')).filter(
    (img) => typeof img.decode === 'function'
  );
  let idx = 0;
  const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 75));
  function next() {
    if (idx >= queue.length) return;
    const img = queue[idx++];
    img.decode().catch(() => {}).finally(() => schedule(next));
  }
  schedule(next);
}

/** Lift the fixed cinema stage smoothly offscreen as native editorial content enters below. */
function syncHybridHandoff(scrollY, p, dom, metrics) {
  const overflowPx = Math.max(0, scrollY - metrics.cinemaScrollLen);
  const stageCulled = overflowPx > metrics.vh + 40;

  if (dom._stageCulled !== stageCulled) {
    dom._stageCulled = stageCulled;
    dom.stage.style.visibility = stageCulled ? 'hidden' : 'visible';
  }
  if (!stageCulled) {
    const liftY = overflowPx > 0.5 ? -overflowPx : 0;
    if (dom._lastLiftY !== liftY) {
      dom._lastLiftY = liftY;
      dom.stage.style.transform = liftY === 0 ? 'none' : `translate3d(0, ${liftY.toFixed(1)}px, 0)`;
    }
  }

  const inEditorial = overflowPx >= metrics.vh * 0.28;
  if (dom._inEditorial !== inEditorial) {
    dom._inEditorial = inEditorial;
    dom.header.classList.toggle('is-editorial', inEditorial);
    if (inEditorial) {
      dom.header.classList.add('is-visible');
      dom.header.inert = false;
    }
  }

  const progVisible = p >= 0.045 && !inEditorial;
  if (dom._progVis !== progVisible) {
    dom._progVis = progVisible;
    dom.scrollProgress?.classList.toggle('is-visible', progVisible);
  }
  if (progVisible && dom.scrollProgressBar) {
    dom.scrollProgressBar.style.transform = `scaleX(${p.toFixed(4)})`;
  }
  return stageCulled;
}

function wireAnchorScrolling(isReduced) {
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href').slice(1);
      const target = id === 'top' ? null : document.getElementById(id);
      if (id !== 'top' && !target) return;
      event.preventDefault();
      const top = target ? target.getBoundingClientRect().top + window.scrollY - 64 : 0;
      window.scrollTo({ top, behavior: isReduced() ? 'auto' : 'smooth' });
    });
  }
}

async function boot() {
  const dom = collectDom();
  const openModal = initModals();
  initHybridSections(openModal);

  const params = new URLSearchParams(window.location.search);
  const screenshotMode = params.get('screenshot') === '1';
  const paramP = params.has('p') ? clamp(Number(params.get('p')) || 0, 0, 1) : null;
  const reducedQuery = params.get('reducedMotion') === '1';
  const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');
  const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  let reduced = reducedQuery || reducedMedia.matches;
  let metrics = measureMetrics(dom);
  wireAnchorScrolling(() => reduced);

  const state = {
    currentP: paramP ?? 0, targetP: paramP ?? 0, scrollY: 0,
    pointer: { x: 0, y: 0 }, targetPointer: { x: 0, y: 0 }, rafId: 0, lastTime: 0,
  };

  function tick(now) {
    state.rafId = 0;
    const dt = state.lastTime ? Math.min(0.05, (now - state.lastTime) / 1000) : 1 / 60;
    state.lastTime = now;

    if (screenshotMode || reduced || isTouch) {
      // On touch devices, bind directly to native OS inertial scroll (zero JS lerp lag)
      state.currentP = state.targetP;
      state.pointer.x = 0; state.pointer.y = 0;
    } else {
      const pEase = 1 - Math.exp(-15 * dt);
      const ptrEase = 1 - Math.exp(-8 * dt);
      state.currentP += (state.targetP - state.currentP) * pEase;
      state.pointer.x += (state.targetPointer.x - state.pointer.x) * ptrEase;
      state.pointer.y += (state.targetPointer.y - state.pointer.y) * ptrEase;
    }

    const culled = syncHybridHandoff(state.scrollY, state.currentP, dom, metrics);
    if (!culled) renderStage(state.currentP, state.pointer, reduced, dom, metrics);

    const pDelta = Math.abs(state.targetP - state.currentP);
    const ptrDelta = Math.abs(state.targetPointer.x - state.pointer.x) + Math.abs(state.targetPointer.y - state.pointer.y);
    if (!screenshotMode && !reduced && !isTouch && !culled && (pDelta > 0.00025 || ptrDelta > 0.002)) {
      state.rafId = requestAnimationFrame(tick);
    } else {
      state.lastTime = 0;
    }
  }

  function scheduleRender() {
    if (!state.rafId) state.rafId = requestAnimationFrame(tick);
  }

  reducedMedia.addEventListener('change', (e) => { reduced = reducedQuery || e.matches; scheduleRender(); });

  if (!screenshotMode) {
    window.addEventListener('scroll', () => {
      state.scrollY = window.scrollY;
      state.targetP = clamp(state.scrollY / metrics.cinemaScrollLen, 0, 1);
      scheduleRender();
    }, { passive: true });

    if (!isTouch) {
      window.addEventListener('pointermove', (event) => {
        if (!finePointer.matches || reduced || dom._stageCulled) return;
        state.targetPointer.x = (event.clientX / metrics.vw) * 2 - 1;
        state.targetPointer.y = (event.clientY / metrics.vh) * 2 - 1;
        scheduleRender();
      }, { passive: true });
    }
  }

  window.addEventListener('resize', () => {
    // Ignore vertical-only mobile browser address-bar resizes (prevents scroll jump/jitter)
    if ((isTouch || metrics.isMobile) && Math.abs(window.innerWidth - metrics.vw) < 2) return;
    metrics = measureMetrics(dom);
    dom._lastMaskKey = '';
    state.scrollY = window.scrollY;
    state.targetP = clamp(state.scrollY / metrics.cinemaScrollLen, 0, 1);
    const culled = syncHybridHandoff(state.scrollY, state.currentP, dom, metrics);
    if (!culled) renderStage(state.currentP, state.pointer, reduced, dom, metrics);
  }, { passive: true });

  if (paramP !== null) {
    state.scrollY = Math.round(paramP * metrics.cinemaScrollLen);
    window.scrollTo({ top: state.scrollY, behavior: 'instant' });
    state.currentP = paramP;
    state.targetP = paramP;
  } else {
    state.scrollY = window.scrollY;
    state.currentP = clamp(state.scrollY / metrics.cinemaScrollLen, 0, 1);
    state.targetP = state.currentP;
  }
  const initCulled = syncHybridHandoff(state.scrollY, state.currentP, dom, metrics);
  if (!initCulled) renderStage(state.currentP, state.pointer, reduced, dom, metrics);

  const requiredImgs = screenshotMode
    ? Array.from(document.querySelectorAll('.stage img'))
    : ['img-s1-scene', 'img-hero-glasses', 'img-s1-near'].map((id) => document.getElementById(id)).filter(Boolean);

  await Promise.all([
    waitForImages(requiredImgs),
    document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
  ]);

  if (screenshotMode) {
    dom.loader.style.display = 'none';
    metrics = measureMetrics(dom);
    dom._lastMaskKey = '';
    const c = syncHybridHandoff(state.scrollY, state.currentP, dom, metrics);
    if (!c) renderStage(state.currentP, { x: 0, y: 0 }, reduced, dom, metrics);
    requestAnimationFrame(() => requestAnimationFrame(() => { document.body.id = 'screenshot-ready'; }));
  } else {
    dom.loader.classList.add('is-hidden');
    warmDecodeSequential();
    scheduleRender();
  }
}

boot();
