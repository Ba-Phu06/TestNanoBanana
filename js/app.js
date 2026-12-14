/** Application bootstrap, deltaTime-damped scroll/pointer loop, cached metrics, and QA hooks. */

import { clamp } from './timeline.js';
import { renderStage } from './stage-renderer.js';
import { initModals } from './modals.js';

function collectDom() {
  return {
    loader: document.getElementById('stage-loader'),
    header: document.getElementById('site-header'),
    brandHome: document.getElementById('brand-home'),
    scene1: document.getElementById('scene-1'),
    coverTitleLayer: document.getElementById('cover-title-layer'),
    s1NearWrap: document.getElementById('s1-near-wrap'),
    worldBlurWrap: document.getElementById('world-blur-wrap'),
    blurS2: document.getElementById('blur-s2'),
    blurS3: document.getElementById('blur-s3'),
    blurS4: document.getElementById('blur-s4'),
    wipeBlur: document.getElementById('wipe-blur'),
    sharpPortal: document.getElementById('world-sharp-portal'),
    sharpS2: document.getElementById('sharp-s2'),
    sharpS3: document.getElementById('sharp-s3'),
    sharpS4: document.getElementById('sharp-s4'),
    wipeSharp: document.getElementById('wipe-sharp'),
    heroRig: document.getElementById('hero-glasses-rig'),
    heroShadow: document.getElementById('hero-glasses-shadow'),
    lensSheen: document.getElementById('lens-sheen'),
    scene5Wrap: document.getElementById('scene-5-wrap'),
    explodedStage: document.getElementById('exploded-stage'),
    explodedRig: document.getElementById('exploded-rig'),
    explodedLegend: document.getElementById('exploded-legend'),
    snapGlint: document.getElementById('snap-glint'),
    partTemples: document.getElementById('part-temples'),
    partHinges: document.getElementById('part-hinges'),
    partNosepads: document.getElementById('part-nosepads'),
    partRims: document.getElementById('part-rims'),
    partHighindex: document.getElementById('part-highindex'),
    partAr: document.getElementById('part-ar'),
    partBluelight: document.getElementById('part-bluelight'),
    scene6Wrap: document.getElementById('scene-6-wrap'),
    s6GlassesWrap: document.getElementById('s6-glasses-wrap'),
    s6NearWrap: document.getElementById('s6-near-wrap'),
    beat2: document.getElementById('beat-2'),
    beat3: document.getElementById('beat-3'),
    beat4: document.getElementById('beat-4'),
    beat5: document.getElementById('beat-5'),
    beat6: document.getElementById('beat-6'),
  };
}

function measureMetrics(dom) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rigW = dom.heroRig.offsetWidth || Math.min(vw * 0.52, 760);
  const rigH = dom.heroRig.offsetHeight || rigW * (400 / 980);
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  return { vw, vh, rigW, rigH, maxScroll, isMobile: vw <= 720 };
}

function waitForImages(imgs, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const pending = imgs.filter((img) => !(img.complete && img.naturalWidth > 0));
    if (pending.length === 0) { resolve(); return; }
    let remaining = pending.length;
    const timer = setTimeout(resolve, timeoutMs);
    const done = () => {
      remaining -= 1;
      if (remaining <= 0) { clearTimeout(timer); resolve(); }
    };
    for (const img of pending) {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });
}

function warmDecodeOffscreen() {
  for (const img of document.querySelectorAll('.stage img')) {
    if (typeof img.decode === 'function') img.decode().catch(() => {});
  }
}

async function boot() {
  const dom = collectDom();
  initModals();

  const params = new URLSearchParams(window.location.search);
  const screenshotMode = params.get('screenshot') === '1';
  const paramP = params.has('p') ? clamp(Number(params.get('p')) || 0, 0, 1) : null;
  const reducedQuery = params.get('reducedMotion') === '1';
  const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');

  let reduced = reducedQuery || reducedMedia.matches;
  let metrics = measureMetrics(dom);

  const state = {
    currentP: paramP ?? 0,
    targetP: paramP ?? 0,
    pointer: { x: 0, y: 0 },
    targetPointer: { x: 0, y: 0 },
    rafId: 0,
    lastTime: 0,
  };

  function tick(now) {
    state.rafId = 0;
    const dt = state.lastTime ? Math.min(0.05, (now - state.lastTime) / 1000) : 1 / 60;
    state.lastTime = now;

    if (screenshotMode || reduced) {
      state.currentP = state.targetP;
      state.pointer.x = 0;
      state.pointer.y = 0;
    } else {
      // Frame-rate independent exponential damping (consistent smoothness across 60/120/144Hz)
      const pEase = 1 - Math.exp(-15 * dt);
      const ptrEase = 1 - Math.exp(-8 * dt);
      state.currentP += (state.targetP - state.currentP) * pEase;
      state.pointer.x += (state.targetPointer.x - state.pointer.x) * ptrEase;
      state.pointer.y += (state.targetPointer.y - state.pointer.y) * ptrEase;
    }

    renderStage(state.currentP, state.pointer, reduced, dom, metrics);

    const pDelta = Math.abs(state.targetP - state.currentP);
    const ptrDelta = Math.abs(state.targetPointer.x - state.pointer.x) + Math.abs(state.targetPointer.y - state.pointer.y);
    if (!screenshotMode && !reduced && (pDelta > 0.00025 || ptrDelta > 0.002)) {
      state.rafId = requestAnimationFrame(tick);
    } else {
      state.lastTime = 0;
    }
  }

  function scheduleRender() {
    if (!state.rafId) state.rafId = requestAnimationFrame(tick);
  }

  reducedMedia.addEventListener('change', (e) => {
    reduced = reducedQuery || e.matches;
    scheduleRender();
  });

  dom.brandHome.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  });

  if (!screenshotMode) {
    window.addEventListener('scroll', () => {
      state.targetP = clamp(window.scrollY / metrics.maxScroll, 0, 1);
      scheduleRender();
    }, { passive: true });

    window.addEventListener('pointermove', (event) => {
      if (!finePointer.matches || reduced) return;
      state.targetPointer.x = (event.clientX / metrics.vw) * 2 - 1;
      state.targetPointer.y = (event.clientY / metrics.vh) * 2 - 1;
      scheduleRender();
    }, { passive: true });
  }

  window.addEventListener('resize', () => {
    metrics = measureMetrics(dom);
    dom._lastMaskKey = '';
    renderStage(state.currentP, state.pointer, reduced, dom, metrics);
  }, { passive: true });

  if (paramP !== null) {
    window.scrollTo(0, Math.round(paramP * metrics.maxScroll));
    state.currentP = paramP;
    state.targetP = paramP;
  } else {
    state.currentP = clamp(window.scrollY / metrics.maxScroll, 0, 1);
    state.targetP = state.currentP;
  }
  renderStage(state.currentP, state.pointer, reduced, dom, metrics);

  const requiredImgs = screenshotMode
    ? Array.from(document.querySelectorAll('.stage img'))
    : [
        document.getElementById('img-s1-scene'),
        document.getElementById('img-hero-glasses'),
        document.getElementById('img-s1-near'),
      ].filter(Boolean);

  await Promise.all([
    waitForImages(requiredImgs),
    document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
  ]);

  if (screenshotMode) {
    dom.loader.style.display = 'none';
    metrics = measureMetrics(dom);
    dom._lastMaskKey = '';
    renderStage(state.currentP, { x: 0, y: 0 }, reduced, dom, metrics);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.body.id = 'screenshot-ready';
      });
    });
  } else {
    dom.loader.classList.add('is-hidden');
    warmDecodeOffscreen();
    scheduleRender();
  }
}

boot();
