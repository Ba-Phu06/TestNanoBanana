/** Interactive hybrid editorial sections: Configurator, Clarity Simulator, 7-Layer Inspector, Fit Guide. */

const LENS_PRICES = {
  '174-triple': { price: 450, badge: '1.74 High-Index + Blue-Light + AR' },
  '167-triple': { price: 400, badge: '1.67 High-Index + Blue-Light + AR' },
  plano: { price: 340, badge: 'Plano Blue-Light + AR' },
};

const SIM_SCENES = {
  studio: { blur: './assets/layers/s2-blur-1k.webp', sharp: './assets/layers/s2-scene-1k.webp' },
  street: { blur: './assets/layers/s3-blur-1k.webp', sharp: './assets/layers/s3-scene-1k.webp' },
  night: { blur: './assets/layers/s4-blur-1k.webp', sharp: './assets/layers/s4-scene-1k.webp' },
};

const PART_SPECS = {
  bluelight: {
    title: 'Selective Blue-Light Filter',
    desc: 'Attenuates 38% of high-energy 415nm screen light while maintaining neutral architectural color fidelity with zero yellow cast.',
  },
  ar: {
    title: 'Multi-Layer Anti-Reflective Film',
    desc: 'Vacuum-deposited 7-layer interference coating raises visible light transmission to 99.4% and cancels harsh midday and overhead bounce.',
  },
  highindex: {
    title: '1.74 High-Index Aspheric Lens',
    desc: 'Up to 42% thinner than standard polycarbonate optics, flattening edge distortion and tightening nighttime neon glare into crisp contrast.',
  },
  rims: {
    title: 'Grade-5 Beta-Titanium Rims',
    desc: 'CNC-milled in Sabae to a 0.9mm profile with an arched bridge engineered to hold optical alignment across years of daily wear.',
  },
  nosepads: {
    title: 'Medical-Grade Silicone Nose Pads',
    desc: 'Soft hypoallergenic twin pads on micro-adjustable titanium arms distribute 7.8 grams evenly without leaving pressure marks.',
  },
  hinges: {
    title: 'Screwless Flex Hinges',
    desc: 'Monolithic interlocking spring-leaf hinge eliminates tiny screws that loosen over time, rated beyond 40,000 open-close cycles.',
  },
  temples: {
    title: 'Ultra-Thin Tapered Temples',
    desc: 'Featherweight 1.1mm beta-titanium arms flex gently to your head contour without pinching behind the ear.',
  },
};

const FIT_ADVICE = {
  narrow: '47mm lens width sits cleanly without overhanging narrow cheekbones. Set the titanium nose-pad arms slightly closer for a secure all-day bridge perch.',
  medium: 'Balanced signature fit. The 47-21-145 geometry centers your pupils directly inside the optical sweet spot with featherweight temple tension.',
  wide: 'Flexible beta-titanium screwless hinges open an extra 8 degrees outward without stressing the rims, accommodating wider faces comfortably.',
};

function initConfigurator(openModal) {
  const frameView = document.getElementById('cfg-frame-view');
  const simView = document.getElementById('cfg-sim-view');
  const frameImg = document.getElementById('cfg-frame-img');
  const angleBar = document.getElementById('cfg-angle-group');
  const coatBadge = document.getElementById('cfg-coating-badge');
  const totalPrice = document.getElementById('cfg-total-price');
  const orderBtn = document.getElementById('cfg-order-btn');

  let finish = 'brushed-silver';
  let lens = '174-triple';

  for (const btn of document.querySelectorAll('[data-cfg-mode]')) {
    btn.addEventListener('click', () => {
      const isSim = btn.dataset.cfgMode === 'clarity';
      frameView.hidden = isSim;
      simView.hidden = !isSim;
      angleBar.hidden = isSim;
      for (const b of document.querySelectorAll('[data-cfg-mode]')) {
        b.classList.toggle('is-active', b === btn);
      }
    });
  }

  for (const btn of document.querySelectorAll('[data-cfg-angle]')) {
    btn.addEventListener('click', () => {
      const isFront = btn.dataset.cfgAngle === 'front';
      frameImg.src = isFront ? './assets/layers/hero-glasses-1k.webp' : './assets/layers/s6-glasses-3q-1k.webp';
      for (const b of document.querySelectorAll('[data-cfg-angle]')) {
        b.classList.toggle('is-active', b === btn);
      }
    });
  }

  for (const btn of document.querySelectorAll('[data-finish]')) {
    btn.addEventListener('click', () => {
      finish = btn.dataset.finish;
      frameImg.className = `cfg-frame-img finish-${finish}`;
      for (const b of document.querySelectorAll('[data-finish]')) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      }
    });
  }

  for (const btn of document.querySelectorAll('[data-lens]')) {
    btn.addEventListener('click', () => {
      lens = btn.dataset.lens;
      const spec = LENS_PRICES[lens];
      totalPrice.textContent = `$${spec.price}`;
      coatBadge.textContent = spec.badge;
      for (const b of document.querySelectorAll('[data-lens]')) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      }
    });
  }

  orderBtn?.addEventListener('click', () => openModal('preorder', { finish, lens }));

  // Live optical before/after clarity slider
  const simRange = document.getElementById('cfg-sim-range');
  const simSharpWrap = document.getElementById('cfg-sim-sharp-wrap');
  const simDivider = document.getElementById('cfg-sim-divider');
  const simBlurImg = document.getElementById('cfg-sim-blur-img');
  const simSharpImg = document.getElementById('cfg-sim-sharp-img');

  simRange?.addEventListener('input', () => {
    const pct = Number(simRange.value);
    simSharpWrap.style.clipPath = `inset(0 0 0 ${pct}%)`;
    simDivider.style.left = `${pct}%`;
  });

  for (const btn of document.querySelectorAll('[data-sim-scene]')) {
    btn.addEventListener('click', () => {
      const s = SIM_SCENES[btn.dataset.simScene];
      if (!s) return;
      simBlurImg.src = s.blur;
      simSharpImg.src = s.sharp;
      for (const b of document.querySelectorAll('[data-sim-scene]')) {
        b.classList.toggle('is-active', b === btn);
      }
    });
  }
}

function initExplodedInspector() {
  const rig = document.getElementById('eng-rig');
  const range = document.getElementById('eng-range');
  const toggleBtn = document.getElementById('eng-toggle-btn');
  const detailTitle = document.getElementById('eng-detail-title');
  const detailDesc = document.getElementById('eng-detail-desc');
  if (!rig || !range) return;

  const parts = [
    { key: 'temples', el: document.getElementById('eng-part-temples'), slot: -2.5, y: 0 },
    { key: 'hinges', el: document.getElementById('eng-part-hinges'), slot: -1.6, y: -4 },
    { key: 'nosepads', el: document.getElementById('eng-part-nosepads'), slot: -0.75, y: 9 },
    { key: 'rims', el: document.getElementById('eng-part-rims'), slot: 0, y: 0 },
    { key: 'highindex', el: document.getElementById('eng-part-highindex'), slot: 1.05, y: 0 },
    { key: 'ar', el: document.getElementById('eng-part-ar'), slot: 2.0, y: 0 },
    { key: 'bluelight', el: document.getElementById('eng-part-bluelight'), slot: 2.95, y: 0 },
  ];

  let selectedKey = 'all';

  function renderInspector() {
    const sep = Number(range.value) / 100;
    const isMobile = window.innerWidth <= 720;
    const rotY = (isMobile ? -15 : -25) * sep;
    const rotX = (isMobile ? 4 : 7) * sep;
    rig.style.transform = `rotateY(${rotY.toFixed(1)}deg) rotateX(${rotX.toFixed(1)}deg)`;

    const spreadZ = isMobile ? 26 : 56;
    const spreadX = isMobile ? 8 : 20;
    for (const p of parts) {
      const tx = p.slot * spreadX * sep;
      const ty = p.y * (isMobile ? 0.5 : 1) * sep;
      const tz = p.slot * spreadZ * sep;
      p.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px)`;
      const dimmed = selectedKey !== 'all' && selectedKey !== p.key;
      p.el.classList.toggle('is-dimmed', dimmed);
      if (p.key === 'ar' || p.key === 'bluelight') {
        p.el.style.opacity = dimmed ? '0.12' : Math.max(0.28, sep * 0.94).toFixed(2);
      } else if (p.key === 'highindex') {
        p.el.style.opacity = dimmed ? '0.14' : Math.max(0.4, sep * 0.95).toFixed(2);
      } else {
        p.el.style.opacity = dimmed ? '0.18' : '1';
      }
    }
    toggleBtn.textContent = sep > 0.5 ? 'Snap Together' : 'Explode Layers';
  }

  range.addEventListener('input', renderInspector);
  toggleBtn?.addEventListener('click', () => {
    range.value = Number(range.value) > 50 ? '0' : '100';
    if (Number(range.value) === 0) selectedKey = 'all';
    for (const b of document.querySelectorAll('[data-inspect-part]')) {
      b.classList.toggle('is-active', b.dataset.inspectPart === selectedKey);
    }
    renderInspector();
  });

  for (const btn of document.querySelectorAll('[data-inspect-part]')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.inspectPart;
      selectedKey = selectedKey === key ? 'all' : key;
      if (selectedKey !== 'all' && Number(range.value) < 75) range.value = '90';
      for (const b of document.querySelectorAll('[data-inspect-part]')) {
        b.classList.toggle('is-active', b.dataset.inspectPart === selectedKey);
      }
      const info = PART_SPECS[selectedKey];
      if (info) {
        detailTitle.textContent = info.title;
        detailDesc.textContent = info.desc;
      } else {
        detailTitle.textContent = 'All Seven Precision Layers';
        detailDesc.textContent = 'Select any component above or drag the assembly slider to inspect how beta-titanium hardware and triple optical coatings interlock into 7.8 grams.';
      }
      renderInspector();
    });
  }

  window.addEventListener('resize', renderInspector, { passive: true });
  renderInspector();
}

function initFitAndStudios(openModal) {
  const fitResult = document.getElementById('fit-result');
  for (const btn of document.querySelectorAll('[data-fit]')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.fit;
      if (fitResult && FIT_ADVICE[key]) fitResult.textContent = FIT_ADVICE[key];
      for (const b of document.querySelectorAll('[data-fit]')) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      }
    });
  }

  for (const btn of document.querySelectorAll('[data-book-studio]')) {
    btn.addEventListener('click', () => openModal('exam', { studio: btn.dataset.bookStudio }));
  }
}

export function initHybridSections(openModal) {
  initConfigurator(openModal);
  initExplodedInspector();
  initFitAndStudios(openModal);
}
