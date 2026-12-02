// Field test: "Who's calling?" and "Name that bird". Ten rounds, decoys from
// the same family, best scores kept in localStorage. Nothing leaves the browser.
(() => {
  const ready = (fn) => (window.aviary ? fn(window.aviary) : document.addEventListener('aviary:ready', () => fn(window.aviary), { once: true }));
  ready(init);

  // Common birds of towns, villages and gardens in Bangladesh.
  const GARDEN = ['corvus-splendens', 'corvus-macrorhynchos', 'acridotheres-tristis', 'acridotheres-ginginianus', 'acridotheres-fuscus', 'gracupica-contra', 'sturnia-malabarica', 'copsychus-saularis', 'pycnonotus-cafer', 'pycnonotus-jocosus', 'dicrurus-macrocercus', 'dicrurus-paradiseus', 'eudynamys-scolopacea', 'centropus-sinensis', 'streptopelia-chinensis', 'streptopelia-decaocto', 'columba-livia', 'treron-phoenicoptera', 'psittacula-krameri', 'psilopogon-haemacephalus', 'psilopogon-lineatus', 'psilopogon-asiaticus', 'dinopium-benghalense', 'halcyon-smyrnensis', 'alcedo-atthis', 'pelargopsis-capensis', 'ceryle-rudis', 'merops-orientalis', 'coracias-benghalensis', 'passer-domesticus', 'passer-montanus', 'orthotomus-sutorius', 'prinia-socialis', 'prinia-inornata', 'cinnyris-asiaticus', 'leptocoma-zeylonica', 'dicaeum-erythrorhynchos', 'zosterops-palpebrosus', 'aegithina-tiphia', 'oriolus-xanthornus', 'dendrocitta-vagabunda', 'argya-striata', 'athene-brama', 'glaucidium-cuculoides', 'accipiter-badius', 'milvus-migrans', 'elanus-caeruleus', 'bubulcus-ibis', 'egretta-garzetta', 'ardeola-grayii', 'vanellus-indicus', 'amaurornis-phoenicurus', 'cypsiurus-balasiensis', 'hirundo-rustica', 'upupa-epops', 'lanius-schach', 'lanius-cristatus', 'hierococcyx-varius', 'threskiornis-melanocephalus', 'microcarbo-niger', 'anastomus-oscitans', 'lonchura-punctulata', 'lonchura-striata', 'ploceus-philippinus', 'anthus-rufulus', 'motacilla-citreola', 'motacilla-alba', 'monticola-solitarius', 'hypothymis-azurea', 'terpsiphone-paradisi', 'cacomantis-merulinus', 'otus-lettia', 'ketupa-zeylonensis', 'porphyrio-poliocephalus', 'metopidius-indicus', 'hydrophasianus-chirurgus', 'dendrocygna-javanica', 'nettapus-coromandelianus', 'chrysocolaptes-guttacristatus', 'dendrocopos-macei', 'psilopogon-zeylanicus', 'dicrurus-leucophaeus', 'dicrurus-hottentottus', 'tephrodornis-pondicerianus', 'coracina-macei', 'pericrocotus-cinnamomeus', 'pericrocotus-flammeus', 'rhipidura-albicollis', 'cyornis-tickelliae', 'ficedula-albicilla', 'eumyias-thalassinus', 'pellorneum-ruficeps', 'malacocincla-abbotti', 'megalurus-palustris', 'cisticola-juncidis', 'mirafra-assamica', 'aethopyga-siparaja', 'chalcophaps-indica', 'streptopelia-tranquebarica', 'psittacula-eupatria', 'psittacula-alexandri', 'tyto-alba'];
  const WETLAND_FAMS = new Set(['anatidae', 'scolopacidae', 'charadriidae', 'laridae', 'recurvirostridae', 'podicipedidae', 'rallidae', 'ciconiidae', 'threskiornithidae', 'ardeidae', 'glareolidae', 'phalacrocoracidae', 'pandionidae', 'motacillidae']);
  // Plates that are eggs, museum specimens or 19th-century lithographs: fine in a guide, unfair in a photo quiz.
  const NO_PHOTO_QUIZ = new Set(['anser-erythropus', 'rhodonessa-caryophyllacea', 'perdicula-manipurensis', 'sypheotides-indicus', 'gyps-tenuirostris', 'houbaropsis-bengalensis',
    'pterocles-indicus', 'caprimulgus-jotaka', 'fregetta-tropica', 'psittacula-finschii', 'pitta-megarhyncha', 'pericrocotus-cantonensis', 'locustella-thoracica', 'spizixos-canifrons',
    'pycnonotus-luteolus', 'phylloscopus-tephrocephalus', 'cettia-major', 'pellorneum-palustre', 'pterorhinus-galbanus', 'liocichla-phoenicea', 'elachura-formosa', 'geokichla-wardii',
    'enicurus-leschenaulti', 'dicaeum-melanozanthum', 'aethopyga-ignicauda', 'aethopyga-gouldiae']);
  const ROUNDS = 10;
  const LEVEL_NAME = { garden: 'Garden birds', wetland: 'Winter wetlands', all: 'All 828' };
  const POOL_NAME = { garden: 'garden birds', wetland: 'winter wetland birds', all: 'birds on the full checklist' };
  const MODE_NAME = { call: "Who's calling?", name: 'Name that bird' };
  const VERDICT = [
    [10, 'Master of the hide'], [8, 'Sharp-eyed birder'], [5, 'Promising observer'], [2, 'Keen beginner'], [0, 'Still learning which end is the beak'],
  ];

  function init(A) {
    const { birds, byId, fam, esc } = A;
    const $ = (s, el = document) => el.querySelector(s);
    const stage = $('#g-stage');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opt = { mode: 'call', level: 'garden', lang: 'en' };
    const store = {
      get: (k) => { try { return +localStorage.getItem('aviary:' + k) || 0; } catch { return 0; } },
      set: (k, v) => { try { localStorage.setItem('aviary:' + k, String(v)); } catch { /* private mode */ } },
    };
    const bestKey = () => `best:${opt.mode}:${opt.level}`;

    // ---------- settings
    document.querySelectorAll('#game .seg').forEach((seg) => seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      opt[seg.dataset.k] = b.dataset.v;
      seg.querySelectorAll('button').forEach((x) => x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked', String(x === b)));
      showStart();
    }));

    // ---------- pools
    const label = (b) => opt.lang === 'bn' ? b.b : opt.lang === 'sci' ? b.s : b.e;
    const fits = (b) => b.t && b.p && !NO_PHOTO_QUIZ.has(b.i) && (opt.mode !== 'call' || b.c) && (opt.lang !== 'bn' || b.b);
    function levelPool() {
      let p;
      if (opt.level === 'garden') p = GARDEN.map((i) => byId.get(i)).filter(Boolean);
      else if (opt.level === 'wetland') p = birds.filter((b) => b.se === 'winter' && WETLAND_FAMS.has(b.f));
      else p = birds.filter((b) => b.st !== 'extirpated');
      return p.filter(fits);
    }
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function decoys(t, pool) {
      const order = fam.get(t.f)?.o;
      const usable = birds.filter((b) => b.i !== t.i && fits(b) && label(b) !== label(t));
      const tiers = [
        usable.filter((b) => b.f === t.f && pool.includes(b)),
        usable.filter((b) => b.f === t.f),
        usable.filter((b) => fam.get(b.f)?.o === order && pool.includes(b)),
        usable.filter((b) => fam.get(b.f)?.o === order),
        pool.filter((b) => b.i !== t.i && label(b) !== label(t)),
      ];
      const out = [], seen = new Set([label(t)]);
      for (const tier of tiers) for (const b of shuffle([...tier])) {
        if (out.length === 3) return out;
        if (!seen.has(label(b))) { seen.add(label(b)); out.push(b); }
      }
      return out;
    }

    // ---------- audio for the call rounds
    const audio = new Audio(); audio.preload = 'auto';
    let raf = 0;
    const focus = (on) => document.dispatchEvent(new CustomEvent('aviary:audio', { detail: on }));
    audio.addEventListener('play', () => { focus(true); tick(); stage.querySelector('.g-sono')?.classList.add('playing'); setPP(true); });
    audio.addEventListener('pause', () => { focus(false); cancelAnimationFrame(raf); stage.querySelector('.g-sono')?.classList.remove('playing'); setPP(false); });
    audio.addEventListener('ended', () => audio.pause());
    function setPP(on) { const u = stage.querySelector('.g-play use'); if (u) u.setAttribute('href', on ? '#pause' : '#play'); }
    function tick() {
      const p = Math.min(1, audio.currentTime / 10) * 100;
      const so = stage.querySelector('.g-sono');
      if (so) { so.querySelector('.head').style.left = p + '%'; so.querySelector('.wash').style.width = p + '%'; }
      if (audio.currentTime > 10.5) { audio.pause(); return; } // the sonogram covers the first 10 s
      raf = requestAnimationFrame(tick);
    }
    function playCall(restart) {
      if (!game?.cur) return;
      if (!audio.paused && !restart) { audio.pause(); return; }
      audio.currentTime = 0; audio.play().catch(() => { /* blocked until a tap */ });
    }

    // ---------- game state
    let game = null;
    function showStart() {
      audio.pause();
      game = null;
      const n = levelPool().length, best = store.get(bestKey());
      const bnNote = opt.lang === 'bn' ? ' with a Bangla name' : '';
      stage.innerHTML = `<div class="g-start">
        <div class="g-art" aria-hidden="true">${opt.mode === 'call' ? '<svg viewBox="0 0 120 60"><path d="M4 30h10l4-14 6 30 6-22 5 12 5-8 6 18 6-30 6 24 5-10h12l4-6 5 10 4-4h16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 120 60"><rect x="18" y="6" width="84" height="48" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M40 42c6-12 20-16 34-10l10-6-4 10c-8 10-26 14-40 6z" fill="currentColor"/><circle cx="76" cy="30" r="1.8" fill="var(--card)"/></svg>'}</div>
        <h3>${MODE_NAME[opt.mode]}</h3>
        <p>${opt.mode === 'call' ? 'Listen to a recording from xeno-canto and pick the bird.' : 'Look at the plate and pick its name.'} ${ROUNDS} rounds, drawn from ${n} ${POOL_NAME[opt.level]}${bnNote}.</p>
        <button class="btn primary g-go" type="button">Start${opt.mode === 'call' ? ' (sound on)' : ''}</button>
        <p class="g-best">${best ? `Your best at this level: <b>${best}/${ROUNDS}</b>` : 'No score yet at this level.'}</p>
      </div>`;
      stage.querySelector('.g-go').addEventListener('click', start);
    }

    function start() {
      const pool = levelPool();
      const picks = shuffle([...pool]).slice(0, ROUNDS);
      game = { pool, picks, k: 0, score: 0, streak: 0, best: 0, done: false, cur: null, answered: false, log: [] };
      round();
    }

    function round() {
      const t = game.picks[game.k];
      const options = shuffle([t, ...decoys(t, game.pool)]);
      game.cur = { t, options, call: t.c?.[Math.floor(Math.random() * t.c.length)] }; game.answered = false;
      const dots = game.picks.map((_, k) => `<i class="${k < game.k ? (game.log[k] ? 'ok' : 'no') : k === game.k ? 'now' : ''}"></i>`).join('');
      const prompt = opt.mode === 'call'
        ? `<div class="g-prompt listen">
             <button class="g-play" type="button" aria-label="Play the call (space)"><svg><use href="#play"/></svg></button>
             <div class="g-sono"><img src="${esc(game.cur.call.g)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"><span class="wash"></span><span class="head"></span></div>
             <p class="g-hint">${esc(cap(game.cur.call.k || 'recording'))}${game.cur.call.o ? ', recorded in ' + esc(game.cur.call.o) : ''}</p>
           </div>`
        : `<div class="g-prompt photo"><img src="${esc(t.p.u)}" alt="Mystery bird" referrerpolicy="no-referrer" onload="this.classList.add('in')"></div>`;
      const card = (b, n) => opt.mode === 'call'
        ? `<button class="g-opt pic" data-i="${esc(b.i)}" type="button"><span class="inner"><span class="front"><img src="assets/thumbs/${esc(b.i)}.webp" alt="" width="240" height="180"><span class="k">${n}</span><span class="lb" ${opt.lang === 'bn' ? 'lang="bn"' : ''}>${esc(label(b))}</span></span>${back(b)}</span></button>`
        : `<button class="g-opt txt" data-i="${esc(b.i)}" type="button"><span class="inner"><span class="front"><span class="k">${n}</span><span class="lb ${opt.lang === 'sci' ? 'lat' : ''}" ${opt.lang === 'bn' ? 'lang="bn"' : ''}>${esc(label(b))}</span></span>${back(b)}</span></button>`;
      stage.innerHTML = `<div class="g-play-area">
        <div class="g-hud"><span class="g-dots" aria-label="Round ${game.k + 1} of ${ROUNDS}">${dots}</span>
          <span class="g-score">Score <b>${game.score}</b></span><span class="g-streak ${game.streak >= 2 ? 'hot' : ''}">Streak <b>${game.streak}</b></span></div>
        ${prompt}
        <div class="g-opts m-${opt.mode}">${options.map((b, n) => card(b, n + 1)).join('')}</div>
        <div class="g-foot"><span class="g-keys">Keys: 1–4 to answer${opt.mode === 'call' ? ', space to replay' : ''}</span><button class="btn g-next" type="button" hidden>${game.k + 1 === ROUNDS ? 'See the result' : 'Next bird →'}</button></div>
      </div>`;
      if (opt.mode === 'call') {
        audio.src = game.cur.call.u; audio.load();
        playCall(true);
        stage.querySelector('.g-play').addEventListener('click', () => playCall(false));
        stage.querySelector('.g-sono').addEventListener('click', () => playCall(true));
      }
      stage.querySelectorAll('.g-opt').forEach((b) => b.addEventListener('click', () => answer(b.dataset.i)));
      stage.querySelector('.g-next').addEventListener('click', next);
    }

    const back = (b) => `<span class="back"><span class="bk-en">${esc(b.e)}</span>${b.b ? `<span class="bk-bn" lang="bn">${esc(b.b)}</span>` : ''}<span class="bk-sci">${esc(b.s)}</span>${b.x?.[0] ? `<span class="bk-fact">${esc(b.x[0])}</span>` : ''}</span>`;
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    function answer(id) {
      if (!game || game.answered) return;
      game.answered = true;
      const ok = id === game.cur.t.i;
      game.log[game.k] = ok;
      if (ok) { game.score++; game.streak++; game.best = Math.max(game.best, game.streak); } else game.streak = 0;
      stage.querySelectorAll('.g-opt').forEach((b) => {
        b.disabled = true;
        if (b.dataset.i === game.cur.t.i) b.classList.add('right', 'flip');
        else if (b.dataset.i === id) b.classList.add('wrong');
        else b.classList.add('dim');
      });
      stage.querySelector('.g-score b').textContent = game.score;
      const st = stage.querySelector('.g-streak'); st.querySelector('b').textContent = game.streak; st.classList.toggle('hot', game.streak >= 2);
      if (ok && game.streak >= 3 && !reduced) burst(stage.querySelector('.g-opt.right'));
      const dot = stage.querySelectorAll('.g-dots i')[game.k]; dot.className = ok ? 'ok' : 'no';
      if (opt.mode === 'name') { /* reveal the photo's name under the plate */
        stage.querySelector('.g-prompt').insertAdjacentHTML('beforeend', `<p class="g-reveal">${esc(game.cur.t.e)}${game.cur.t.b ? ` · <span lang="bn">${esc(game.cur.t.b)}</span>` : ''} · <i>${esc(game.cur.t.s)}</i> · <a href="${esc(game.cur.t.p.g)}" target="_blank" rel="noopener">photo ${esc(credit(game.cur.t.p.a))}</a></p>`);
      } else {
        stage.querySelector('.g-hint').insertAdjacentHTML('beforeend', ` · <a href="${esc(game.cur.call.p)}" target="_blank" rel="noopener">${esc(game.cur.call.a)}, xeno-canto</a> · ${esc(game.cur.call.l)}`);
      }
      const nx = stage.querySelector('.g-next'); nx.hidden = false; nx.focus({ preventScroll: true });
    }
    const parser = new DOMParser();
    const credit = (s) => (parser.parseFromString(s || '', 'text/html').body.textContent || '').trim().slice(0, 40);

    function next() {
      game.k++;
      if (game.k < ROUNDS) { round(); return; }
      finish();
    }

    function burst(el) {
      if (!el) return;
      const r = el.getBoundingClientRect(), host = stage.getBoundingClientRect();
      for (let i = 0; i < 14; i++) {
        const f = document.createElement('i'); f.className = 'feather';
        f.style.left = (r.left - host.left + r.width / 2) + 'px'; f.style.top = (r.top - host.top + r.height / 2) + 'px';
        const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 90;
        f.style.setProperty('--dx', Math.cos(a) * d + 'px'); f.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
        f.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
        stage.appendChild(f); setTimeout(() => f.remove(), 1400);
      }
    }

    function finish() {
      audio.pause();
      game.done = true;
      const prev = store.get(bestKey());
      const isBest = game.score > prev;
      if (isBest) store.set(bestKey(), game.score);
      const verdict = VERDICT.find(([n]) => game.score >= n)[1];
      const date = new Date(Date.now() + 6 * 3600e3).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
      const missed = game.picks.filter((_, k) => !game.log[k]);
      stage.innerHTML = `<div class="g-end">
        <div class="cert">
          <p class="smallcaps">Aviary · Field test</p>
          <h3>Certificate of field competence</h3>
          <p class="cert-body">This is to certify that the bearer identified</p>
          <p class="cert-score"><b>${game.score}</b><span>of ${ROUNDS}</span></p>
          <p class="cert-body">birds ${opt.mode === 'call' ? 'by ear' : 'by sight'}, in ${opt.lang === 'bn' ? 'Bangla' : opt.lang === 'sci' ? 'Latin' : 'English'}, at the <b>${LEVEL_NAME[opt.level]}</b> level${game.best >= 3 ? `, with a run of ${game.best} in a row` : ''}.</p>
          <p class="cert-verdict">${esc(verdict)}</p>
          <p class="cert-date">Dhaka, ${esc(date)}</p>
          <div class="stamp ${reduced ? 'still' : ''}" aria-hidden="true"><svg viewBox="0 0 120 120"><defs><path id="sc" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0"/></defs><circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.5"/><text font-size="11.5" letter-spacing="3" fill="currentColor"><textPath href="#sc">AVIARY · FIELD TEST · BANGLADESH ·</textPath></text><text x="60" y="68" text-anchor="middle" font-size="26" fill="currentColor">${game.score}/${ROUNDS}</text></svg></div>
          ${isBest && prev ? '<p class="cert-best">New personal best</p>' : prev ? `<p class="cert-prev">Your best here: ${prev}/${ROUNDS}</p>` : ''}
        </div>
        <div class="g-end-side">
          <div class="g-end-actions"><button class="btn primary g-again" type="button">Play again</button><button class="btn g-share" type="button">Share score</button></div>
          ${missed.length ? `<p class="smallcaps">Worth another look</p><div class="g-missed">${missed.map(A.tile).join('')}</div>` : '<p class="g-perfect">Not one missed. The drongo is impressed, and it is hard to impress a drongo.</p>'}
        </div>
      </div>`;
      stage.querySelector('.g-again').addEventListener('click', start);
      stage.querySelector('.g-share').addEventListener('click', async (e) => {
        const text = `I scored ${game.score}/${ROUNDS} on Aviary's ${MODE_NAME[opt.mode]} (${LEVEL_NAME[opt.level]}). ${verdict}.`;
        const url = location.origin + location.pathname + '#test';
        try {
          if (navigator.share) await navigator.share({ title: 'Aviary field test', text, url });
          else { await navigator.clipboard.writeText(text + ' ' + url); e.target.textContent = 'Copied'; }
        } catch { /* cancelled */ }
      });
      stage.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }

    // ---------- keyboard
    document.addEventListener('keydown', (e) => {
      if (!game || game.done || e.target.closest('input, select, textarea, dialog')) return;
      const r = stage.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      if (/^[1-4]$/.test(e.key)) { const b = stage.querySelectorAll('.g-opt')[+e.key - 1]; if (b) b.click(); }
      else if (e.key === ' ' && opt.mode === 'call' && !e.target.closest('button')) { e.preventDefault(); playCall(true); }
      else if (e.key === 'Enter' && game.answered && !e.target.closest('button')) next();
    });

    showStart();
  }
})();
