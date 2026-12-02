// Atmosphere: Dhaka's time of day in the hero, a flock that scatters, birds
// perched on the section rules, opt-in ambient birdsong, the mimicking
// drongo, and tiles that tilt. Light phones and reduced motion get less.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = reduced || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.documentElement.classList.toggle('lite', !!lite);

  // ---------- time of day in Dhaka (UTC+6), with sunrise and sunset by season
  const now = new Date(Date.now() + 6 * 3600e3);
  const h = now.getUTCHours() + now.getUTCMinutes() / 60;
  const doy = Math.floor((now - Date.UTC(now.getUTCFullYear(), 0, 1)) / 864e5);
  const c = Math.cos(2 * Math.PI * (doy - 172) / 365); // +1 at the June solstice
  const rise = 5.88 - 0.70 * c, set = 18.03 + 0.77 * c; // Dhaka: ~05:11/18:48 in June, ~06:35/17:15 in December
  let tod = h < rise - 0.6 || h >= set + 0.7 ? 'night' : h < rise + 1.2 ? 'dawn' : h >= set - 1 ? 'dusk' : 'day';
  const force = new URLSearchParams(location.search).get('tod');
  if (['dawn', 'day', 'dusk', 'night'].includes(force)) tod = force;
  const hero = $('#hero');
  hero.dataset.tod = tod;
  const hhmm = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
  const LINE = {
    dawn: 'the magpie-robins are singing from the rooftops.',
    day: 'the bulbuls and mynas are busy in the gardens.',
    dusk: 'the crows are streaming home to roost.',
    night: 'the owlets are up. Try the ambience.',
  };
  $('#tod-line').innerHTML = `<i class="dot ${tod}"></i>Dhaka, ${hhmm}: ${LINE[tod]}`;
  if (tod === 'night') { // flying foxes instead of a skein of birds
    hero.querySelectorAll('.flock path').forEach((p) => p.setAttribute('d', 'M-14 0c3-1 5-4 6-6 1 2 2 3 4 3l4-3 4 3c2 0 3-1 4-3 1 2 3 5 6 6-3 0-5 1-7 3-1-2-3-2-4-1-1-2-2-3-3-3s-2 1-3 3c-1-1-3-1-4 1-2-2-4-3-7-3z'));
  }

  // ---------- the flock: drifts as before, scatters from the pointer
  const flock = $('.flock');
  if (!lite && flock) {
    const birds = [...flock.querySelectorAll('.b')].map((g) => {
      const cs = g.style;
      return { g, sx: +cs.getPropertyValue('--x'), sy: +cs.getPropertyValue('--y'), s: +cs.getPropertyValue('--s'), x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0 };
    });
    flock.classList.add('js');
    let px = -9999, py = -9999, t0 = performance.now(), visible = true, raf = 0;
    const toSvg = (cx, cy) => { const m = flock.getScreenCTM(); if (!m) return [cx, cy]; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return [p.x, p.y]; };
    hero.addEventListener('pointermove', (e) => { [px, py] = toSvg(e.clientX, e.clientY); });
    hero.addEventListener('pointerleave', () => { px = py = -9999; });
    hero.addEventListener('pointerdown', (e) => { // a clap: everyone scatters hard
      const [x, y] = toSvg(e.clientX, e.clientY);
      birds.forEach((b) => { const a = Math.atan2(b.y - y, b.x - x); b.vx += Math.cos(a) * 14; b.vy += Math.sin(a) * 14 - 4; });
    });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(hero);
    function loop() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function frame(t) {
        if (!visible) return;
        const k = ((t - t0) / 46000) % 1; // same 46 s crossing as the CSS version
        const lx = -200 + k * 1850, ly = 250 - k * 210 + Math.sin(k * Math.PI * 4) * 18;
        for (const b of birds) {
          b.x = lx + b.sx + b.dx; b.y = ly + b.sy + b.dy;
          const ddx = b.x - px, ddy = b.y - py, d2 = ddx * ddx + ddy * ddy;
          if (d2 < 140 * 140) { const d = Math.sqrt(d2) || 1, f = (140 - d) / 140 * 2.2; b.vx += ddx / d * f; b.vy += ddy / d * f - .4; }
          b.vx += -b.dx * 0.012; b.vy += -b.dy * 0.012; // spring back into formation
          b.vx *= 0.9; b.vy *= 0.9; b.dx += b.vx; b.dy += b.vy;
          b.g.style.transform = `translate(${b.x}px, ${b.y}px) scale(${b.s})`;
          b.g.classList.toggle('fast', Math.abs(b.vx) + Math.abs(b.vy) > 3);
        }
        raf = requestAnimationFrame(frame);
      });
    }
    loop();
  }

  // ---------- birds perched on each section's ornament; they fly off as you pass
  const PERCHED = '<g class="sit"><path d="M2 15c2-1 5-1 7-3 1-3 3-6 7-6 3 0 5 2 5 4l3 1-3 1c0 4-3 7-8 8l-3 3v-3c-3 0-6-1-8-3z" fill="currentColor"/><path d="M12 19l-1 3M15 19l1 3" stroke="currentColor" stroke-width="1"/><circle cx="18" cy="9.5" r=".9" fill="var(--paper)"/></g>'
    + '<g class="fly"><path d="M4 14c4-1 7-7 12-11-1 5-3 8-5 10 3-1 7 0 11-2-2 3-6 5-10 5l-4 3z" fill="currentColor"/></g>';
  document.querySelectorAll('.sec-head').forEach((head, n) => {
    const p = document.createElement('span');
    p.className = 'perch' + (n % 2 ? ' flipx' : '');
    p.setAttribute('aria-hidden', 'true');
    p.innerHTML = `<svg viewBox="0 0 26 24">${PERCHED}</svg>`;
    head.querySelector('.orn').after(p);
    if (lite) return;
    new IntersectionObserver(([e]) => {
      // flies when the rule scrolls into the top quarter, lands again when you scroll back up
      p.classList.toggle('flown', !e.isIntersecting && e.boundingClientRect.top < innerHeight / 2);
    }, { rootMargin: '-22% 0px 0px 0px' }).observe(p);
  });

  // ---------- data-dependent parts
  const ready = (fn) => (window.aviary ? fn(window.aviary) : document.addEventListener('aviary:ready', () => fn(window.aviary), { once: true }));
  ready((A) => {
    const { birds, byId, esc, openBird } = A;
    const withCall = birds.filter((b) => b.c);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    // ---------- the drongo mimics another bird
    const drongo = $('#drongo'), bubble = $('#bubble');
    const mimicAudio = new Audio();
    let mimicTimer = 0, reveal = 0;
    const commonCallers = ['accipiter-badius', 'copsychus-saularis', 'eudynamys-scolopacea', 'pycnonotus-cafer', 'acridotheres-tristis', 'psittacula-krameri', 'psilopogon-haemacephalus', 'halcyon-smyrnensis', 'centropus-sinensis', 'athene-brama', 'oriolus-xanthornus', 'dendrocitta-vagabunda', 'milvus-migrans', 'vanellus-indicus', 'corvus-splendens', 'hierococcyx-varius']
      .map((i) => byId.get(i)).filter((b) => b && b.c);
    drongo.addEventListener('click', () => {
      clearTimeout(mimicTimer); clearTimeout(reveal);
      const b = pick(commonCallers.length ? commonCallers : withCall);
      const c = b.c[0];
      mimicAudio.src = c.u; mimicAudio.currentTime = 0; mimicAudio.volume = 1;
      mimicAudio.play().catch(() => {});
      document.dispatchEvent(new CustomEvent('aviary:audio', { detail: true }));
      drongo.classList.remove('sing'); void drongo.offsetWidth; drongo.classList.add('sing');
      bubble.innerHTML = '<span class="notes">♪ ♫ ♪</span>';
      bubble.className = 'bubble on';
      reveal = setTimeout(() => {
        bubble.innerHTML = `…that was actually a <button type="button" class="who" data-i="${esc(b.i)}">${esc(b.e)}</button>. Drongos mimic other birds.`;
      }, 2600);
      mimicTimer = setTimeout(() => {
        fade(mimicAudio, 0, 900, () => { mimicAudio.pause(); document.dispatchEvent(new CustomEvent('aviary:audio', { detail: false })); });
        setTimeout(() => { bubble.className = 'bubble'; }, 4200);
      }, 7000);
    });
    bubble.addEventListener('click', (e) => { const w = e.target.closest('.who'); if (w) { e.stopPropagation(); openBird(w.dataset.i); } });

    // ---------- ambient birdsong, opt-in
    const snd = $('#snd');
    const month = now.getUTCMonth() + 1;
    const winter = month >= 10 || month <= 3;
    const NIGHT_FAMS = new Set(['strigidae', 'tytonidae', 'caprimulgidae', 'podargidae']);
    const DAY = ['copsychus-saularis', 'pycnonotus-cafer', 'pycnonotus-jocosus', 'acridotheres-tristis', 'eudynamys-scolopacea', 'orthotomus-sutorius', 'psilopogon-haemacephalus', 'psilopogon-lineatus', 'oriolus-xanthornus', 'dicrurus-macrocercus', 'streptopelia-chinensis', 'centropus-sinensis', 'cinnyris-asiaticus', 'prinia-socialis', 'aegithina-tiphia', 'halcyon-smyrnensis', 'hierococcyx-varius', 'cacomantis-merulinus', 'zosterops-palpebrosus', 'treron-phoenicoptera'];
    const DUSK = ['corvus-splendens', 'corvus-macrorhynchos', 'acridotheres-tristis', 'psittacula-krameri', 'athene-brama', 'centropus-sinensis'];
    const WINTER_EXTRA = ['dendrocygna-javanica', 'tringa-totanus', 'actitis-hypoleucos', 'phylloscopus-collybita', 'lanius-cristatus', 'motacilla-citreola'];
    let pool;
    if (tod === 'night') pool = birds.filter((b) => b.c && NIGHT_FAMS.has(b.f) && b.se === 'resident');
    else pool = (tod === 'dusk' ? DUSK : DAY).concat(winter && tod !== 'dusk' ? WINTER_EXTRA : []).map((i) => byId.get(i)).filter((b) => b && b.c);
    if (!pool.length) pool = withCall.filter((b) => b.se === 'resident');
    let on = false, timer = 0, ducked = false;
    const live = new Set();
    const toast = document.createElement('div'); toast.className = 'amb-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
    let lastId = null;
    function fade(a, to, ms, done) {
      const from = a.volume, t0 = performance.now();
      (function step(t) { const k = Math.min(1, (t - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else done && done(); })(t0);
    }
    function voice() {
      if (!on) return;
      if (live.size < 2) {
        let b = pick(pool); if (b.i === lastId && pool.length > 1) b = pick(pool); lastId = b.i;
        const c = pick(b.c);
        const a = new Audio(c.u); a.volume = 0; live.add(a);
        const level = () => (ducked ? 0.05 : 0.32);
        a.play().then(() => {
          fade(a, level(), 1600);
          toast.innerHTML = `<span class="n">♪</span> <button type="button" data-i="${esc(b.i)}">${esc(b.e)}</button>${b.b ? ` <span lang="bn">${esc(b.b)}</span>` : ''} <span class="cr">${esc(c.a)} · xeno-canto</span>`;
          toast.classList.add('on');
          setTimeout(() => fade(a, 0, 1800, () => { a.pause(); live.delete(a); a.src = ''; }), 7000 + Math.random() * 4000);
        }).catch(() => live.delete(a));
        a.addEventListener('ended', () => live.delete(a));
      }
      timer = setTimeout(voice, 4500 + Math.random() * 6500);
    }
    toast.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openBird(b.dataset.i); });
    snd.addEventListener('click', () => {
      on = !on; snd.setAttribute('aria-pressed', String(on)); snd.classList.toggle('on', on);
      clearTimeout(timer);
      if (on) voice();
      else { live.forEach((a) => fade(a, 0, 600, () => a.pause())); live.clear(); toast.classList.remove('on'); }
    });
    // Duck the ambience under a call someone chose to play.
    document.addEventListener('aviary:audio', (e) => {
      ducked = !!e.detail;
      live.forEach((a) => fade(a, ducked ? 0.05 : 0.32, 500));
    });

    // ---------- tiles tilt toward the pointer, like cards on a table
    if (!lite && finePointer) {
      let tl = null;
      document.addEventListener('pointermove', (e) => {
        const t = e.target.closest?.('.tile');
        if (tl && tl !== t) { tl.style.transform = ''; tl = null; }
        if (!t) return;
        const r = t.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        t.style.transform = `perspective(600px) rotateY(${x * 9}deg) rotateX(${-y * 9}deg) translateY(-3px)`;
        tl = t;
      }, { passive: true });
    }
  });
})();
