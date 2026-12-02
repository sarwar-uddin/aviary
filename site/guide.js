// Aviary on the web: the same dataset the app ships (site/data/birds.json,
// built by site/tools/build_data.py). Photos come from Wikimedia Commons and
// calls stream from xeno-canto; both are credited where they appear.
(async () => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SEASON = {
    resident: ['Resident', 'স্থায়ী'], winter: ['Winter visitor', 'শীতের পাখি'], summer: ['Summer visitor', 'গ্রীষ্মের পাখি'],
    passage: ['Passage migrant', 'পরিযায়ী (পথচারী)'], vagrant: ['Vagrant', 'বিরল আগন্তুক'],
  };
  const IUCN = { CR: 'Critically endangered', EN: 'Endangered', VU: 'Vulnerable', NT: 'Near threatened', LC: 'Least concern', DD: 'Data deficient' };
  const STATUS = { accidental: 'Accidental (rare visitor)', extirpated: 'Extirpated: no longer found here', introduced: 'Introduced' };
  const THREAT = new Set(['CR', 'EN', 'VU']);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // Same windows as Season.presentIn() in the app.
  const present = (se, m) => se === 'resident' || (se === 'winter' && (m >= 10 || m <= 3)) ||
    (se === 'summer' && m >= 3 && m <= 9) || (se === 'passage' && ((m >= 3 && m <= 5) || (m >= 9 && m <= 11)));

  let data;
  try { data = await (await fetch('data/birds.json')).json(); }
  catch { $('#today .loading').textContent = 'The guide could not load. Try reloading the page.'; return; }
  const birds = data.birds, byId = new Map(birds.map((b) => [b.i, b]));
  const fam = new Map(data.families.map((f) => [f.id, f]));

  // ---------- tally (from the data, so it never drifts)
  const tally = $('#tally').querySelectorAll('dd');
  const counts = [birds.length, data.families.length, birds.filter((b) => b.c).length,
    birds.filter((b) => b.b).length, birds.filter((b) => THREAT.has(b.r)).length, 0];
  counts.forEach((n, k) => countUp(tally[k], n));
  function countUp(el, n) {
    if (reduced || !n) { el.textContent = n.toLocaleString('en'); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1300;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString('en'); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    io.observe(el);
  }

  // ---------- shared bits
  const seasonDot = (b) => b.se ? `<i class="dot ${esc(b.se)}" title="${esc(SEASON[b.se]?.[0])}"></i>` : '';
  const tile = (b) => `<button class="tile" data-i="${esc(b.i)}" aria-label="${esc(b.e)}">
      <span class="ph">${b.t ? `<img src="assets/thumbs/${esc(b.i)}.webp" alt="" loading="lazy" decoding="async" width="240" height="180">` : '<span class="noimg">no photo yet</span>'}
        ${seasonDot(b)}${THREAT.has(b.r) ? `<span class="r">${esc(b.r)}</span>` : ''}${b.c ? '<span class="ac" title="Has calls">♪</span>' : ''}</span>
      <span class="no">No. ${b.n}</span><span class="e">${esc(b.e)}</span>${b.b ? `<span class="b" lang="bn">${esc(b.b)}</span>` : ''}</button>`;

  const tags = (b) => [
    b.se ? `<span class="tag">${seasonDot(b)}${esc(SEASON[b.se][0])}</span>` : '',
    THREAT.has(b.r) ? `<span class="tag threat">${esc(IUCN[b.r])}</span>` : '',
    STATUS[b.st] ? `<span class="tag">${esc(STATUS[b.st].split(':')[0].split(' (')[0])}</span>` : '',
  ].join('');

  const photo = (b, big) => b.p
    ? `<img src="${esc(b.p.u)}" alt="${esc(b.e)}" ${big ? '' : 'loading="lazy"'} onload="this.classList.add('in')" referrerpolicy="no-referrer">
       <span class="credit">Photo: <a href="${esc(b.p.g)}" target="_blank" rel="noopener">${esc(stripTags(b.p.a))}</a> · ${esc(b.p.l)}</span>`
    : '<span class="noimg">No photo on Commons yet</span>';
  const parser = new DOMParser();
  function stripTags(s) { return (parser.parseFromString(s || 'Unknown', 'text/html').body.textContent || 'Unknown').trim().slice(0, 60); }

  const callHtml = (c, k) => `<div class="call" data-u="${esc(c.u)}">
      <button class="pp" type="button" aria-label="Play call ${k + 1}"><svg><use href="#play"/></svg></button>
      <div class="sono"><img src="${esc(c.g)}" alt="Sonogram" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"><span class="wash"></span><span class="head"></span></div>
      <p class="call-cap">${esc(cap(c.k || 'Recording'))}${c.o ? ', ' + esc(c.o) : ''}${c.d ? ' · ' + esc(c.d) : ''} · <a href="${esc(c.p)}" target="_blank" rel="noopener">${esc(c.a)}</a>, xeno-canto · ${esc(c.l)}</p>
    </div>`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- one player for the whole page
  const audio = new Audio(); audio.preload = 'none';
  let cur = null; // the .call element playing
  function stop() {
    if (!cur) return;
    cur.querySelector('.pp use').setAttribute('href', '#play');
    cur.querySelector('.sono').classList.remove('playing');
    cur = null;
  }
  const focus = (on) => document.dispatchEvent(new CustomEvent('aviary:audio', { detail: on }));
  audio.addEventListener('play', () => focus(true));
  audio.addEventListener('pause', () => focus(false));
  audio.addEventListener('ended', () => { audio.pause(); stop(); });
  audio.addEventListener('error', () => { if (cur) { cur.querySelector('.call-cap').insertAdjacentText('afterbegin', 'Could not stream this one. '); stop(); } });
  audio.addEventListener('timeupdate', () => {
    if (!cur) return;
    // xeno-canto sonograms show the first 10 seconds of the recording.
    const p = Math.min(1, audio.currentTime / 10) * 100;
    cur.querySelector('.head').style.left = p + '%';
    cur.querySelector('.wash').style.width = p + '%';
  });
  document.addEventListener('click', (e) => {
    const call = e.target.closest('.call');
    if (!call || e.target.closest('a')) return;
    if (cur === call) { audio.pause(); stop(); return; }
    stop(); cur = call;
    audio.src = call.dataset.u; audio.currentTime = 0;
    audio.play().catch(() => stop());
    call.querySelector('.pp use').setAttribute('href', '#pause');
    call.querySelector('.sono').classList.add('playing');
  });

  // ---------- plate of the day (Dhaka date, deterministic, same for everyone that day)
  const day = Math.floor((Date.now() + 6 * 3600e3) / 864e5);
  const pool = birds.filter((b) => b.t && b.p && b.c && b.x && b.se);
  const today = pool[(day * 7919) % pool.length];
  $('#today').innerHTML = `<div class="face front">
    <div class="plate-photo">${photo(today, true)}</div>
    <div class="plate-body">
      <div class="plate-top"><p class="smallcaps">Plate of the day</p><span class="plate-no">No. ${today.n}</span></div>
      <h2 class="en">${esc(today.e)}</h2>
      ${today.b ? `<p class="bn" lang="bn">${esc(today.b)}</p>` : ''}
      <p class="sci">${esc(today.s)}</p>
      <div class="tags">${tags(today)}</div>
      <p class="fact">${esc(today.x[0])}</p>
      ${callHtml(today.c[0], 0)}
      <div class="plate-actions"><button class="open-plate" data-i="${esc(today.i)}">Open the full page →</button>
      <button class="turn" type="button" aria-label="Turn the plate over">Turn over ↻</button></div>
    </div></div>
    <div class="face back" aria-hidden="true">
      <div class="plate-body">
        <div class="plate-top"><p class="smallcaps">Field notes</p><span class="plate-no">No. ${today.n}</span></div>
        <h2 class="en">${esc(today.e)}</h2>
        ${today.b ? `<p class="bn" lang="bn">${esc(today.b)}</p>` : ''}
        <ol class="notes-list">${today.x.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
        ${today.sm ? `<p class="back-sm">${esc(today.sm)}</p>` : ''}
        <p class="back-meta">${esc((fam.get(today.f) || {}).c || '')} · <i>${esc((fam.get(today.f) || {}).n || '')}</i> · ${esc(IUCN[today.r] || '')}</p>
        <button class="turn" type="button">↺ Turn back</button>
      </div>
    </div>`;
  $('#today').addEventListener('click', (e) => {
    if (!e.target.closest('.turn')) return;
    const card = $('#today'), flipped = card.classList.toggle('flipped');
    card.querySelector('.front').setAttribute('aria-hidden', String(flipped));
    card.querySelector('.back').setAttribute('aria-hidden', String(!flipped));
  });

  // ---------- the guide wall
  const wall = $('#wall');
  let html = '', last = null;
  const famCount = {};
  birds.forEach((b) => { famCount[b.f] = (famCount[b.f] || 0) + 1; });
  for (const b of birds) {
    if (b.f !== last) {
      const f = fam.get(b.f) || { n: b.f, c: '' };
      html += `<div class="fam" id="fam-${esc(b.f)}" data-f="${esc(b.f)}"><h3>${esc(f.c || f.n)}</h3><span class="lat">${esc(f.n)}</span><span class="n">${famCount[b.f]}</span></div>`;
      last = b.f;
    }
    html += tile(b);
  }
  wall.innerHTML = html;
  const tiles = [...wall.querySelectorAll('.tile')];
  const heads = [...wall.querySelectorAll('.fam')];
  const famSel = $('#family');
  famSel.insertAdjacentHTML('beforeend', data.families.filter((f) => famCount[f.id])
    .map((f) => `<option value="${esc(f.id)}">${esc(f.c || f.n)} (${famCount[f.id]})</option>`).join(''));
  famSel.addEventListener('change', () => {
    if (!famSel.value) return;
    resetFilters();
    document.getElementById('fam-' + famSel.value).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    famSel.value = '';
  });

  const fold = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-'’]/g, ' ');
  const hay = birds.map((b) => fold([b.e, b.s, b.b, fam.get(b.f)?.c, fam.get(b.f)?.n].join(' ')));
  const q = $('#q'); let filt = 'all';
  const tests = {
    all: () => true, resident: (b) => b.se === 'resident', winter: (b) => b.se === 'winter', summer: (b) => b.se === 'summer',
    threatened: (b) => THREAT.has(b.r), calls: (b) => !!b.c,
  };
  function apply() {
    const words = fold(q.value.trim()).split(/\s+/).filter(Boolean);
    let n = 0; const famHas = {};
    birds.forEach((b, k) => {
      const ok = tests[filt](b) && words.every((w) => hay[k].includes(w));
      tiles[k].hidden = !ok; if (ok) { n++; famHas[b.f] = 1; }
    });
    heads.forEach((h) => { h.hidden = !famHas[h.dataset.f]; });
    $('#count').textContent = n === birds.length ? `${n} birds` : `${n} of ${birds.length} birds`;
    $('#empty').hidden = n > 0;
  }
  function resetFilters() { q.value = ''; filt = 'all'; document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.f === 'all')); apply(); }
  let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 90); });
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    filt = c.dataset.f; document.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); apply();
  }));

  // ---------- this month
  const thisMonth = new Date(Date.now() + 6 * 3600e3).getUTCMonth() + 1;
  const mbar = $('#months');
  mbar.innerHTML = MONTHS.map((m, k) => `<button role="tab" data-m="${k + 1}" class="${k + 1 >= 10 || k + 1 <= 3 ? 'winter' : ''}${k + 1 === thisMonth ? ' now' : ''}" aria-selected="false">${m.slice(0, 3)}</button>`).join('');
  const ORDER = ['resident', 'winter', 'summer', 'passage'];
  const COLOR = { resident: 'var(--moss)', winter: 'var(--sky)', summer: 'var(--ochre)', passage: 'var(--fern)' };
  $('#prop-bar').innerHTML = ORDER.map((s) => `<span data-s="${s}" style="background:${COLOR[s]};flex-grow:0"></span>`).join('');
  function showMonth(m) {
    mbar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.m === m)));
    const here = birds.filter((b) => present(b.se, m));
    const by = Object.fromEntries(ORDER.map((s) => [s, here.filter((b) => b.se === s).length]));
    $('#month-name').textContent = MONTHS[m - 1];
    $('#month-count').innerHTML = `<b>${here.length}</b> species expected in Bangladesh, of the ${birds.filter((b) => b.se).length} with a known season.`;
    ORDER.forEach((s) => { $(`#prop-bar [data-s="${s}"]`).style.flexGrow = by[s]; });
    $('#prop-legend').innerHTML = ORDER.filter((s) => by[s]).map((s) => `<li><i class="dot ${s}"></i>${SEASON[s][0]}s <b>${by[s]}</b></li>`).join('');
    const visitors = here.filter((b) => b.se !== 'resident').sort((a, b) => (b.t ? 1 : 0) - (a.t ? 1 : 0) || a.n - b.n);
    $('#visitors-title').textContent = visitors.length ? `${visitors.length} visitors in ${MONTHS[m - 1]}` : `No migrants expected in ${MONTHS[m - 1]}: residents only`;
    $('#visitors').innerHTML = visitors.map(tile).join('');
    $('#visitors').scrollLeft = 0;
  }
  mbar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) showMonth(+b.dataset.m); });
  showMonth(thisMonth);

  // ---------- the red pages
  const RANK = ['CR', 'EN', 'VU'];
  const red = birds.filter((b) => THREAT.has(b.r)).sort((a, b) => RANK.indexOf(a.r) - RANK.indexOf(b.r) || a.n - b.n);
  $('#redwall').innerHTML = RANK.map((r) => {
    const g = red.filter((b) => b.r === r);
    return `<div class="fam"><h3>${IUCN[r]}</h3><span class="lat">${r}</span><span class="n">${g.length}</span></div>` + g.map(tile).join('');
  }).join('');

  // ---------- the bird sheet (deep-linkable: #bird/<id>)
  const dlg = $('#plate'), body = $('#sheet-body');
  function openBird(id, push = true) {
    const b = byId.get(id); if (!b) return;
    const f = fam.get(b.f) || {};
    const notes = b.x?.length ? `<ol class="notes-list">${b.x.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : (b.sm ? `<p>${esc(b.sm)}</p>` : '');
    const status = [b.se ? SEASON[b.se][0] : null, STATUS[b.st]].filter(Boolean).join('; ') || 'Recorded';
    body.innerHTML = `<div class="sheet-grid">
      <div class="plate-photo">${photo(b, true)}</div>
      <div class="plate-body">
        <div class="plate-top"><p class="smallcaps">${esc(f.c || f.n || '')}</p><span class="plate-no">No. ${b.n}</span></div>
        <h2 class="en" id="sheet-en">${esc(b.e)}</h2>
        ${b.b ? `<p class="bn" lang="bn">${esc(b.b)}</p>` : ''}
        <p class="sci">${esc(b.s)}</p>
        <dl class="glance">
          <div><dt>In Bangladesh</dt><dd>${esc(status)}</dd></div>
          <div><dt>Red List</dt><dd class="${THREAT.has(b.r) ? 'threat' : ''}">${esc(IUCN[b.r] || 'Not assessed')}</dd></div>
          <div><dt>Family</dt><dd><span class="lat">${esc(f.n || '')}</span></dd></div>
          <div><dt>Order</dt><dd><span class="lat">${esc(f.o || '')}</span></dd></div>
        </dl>
        ${notes ? `<p class="smallcaps sub">Field notes</p>${notes}` : ''}
        ${b.c ? `<p class="smallcaps sub">Calls &amp; songs</p>${b.c.map(callHtml).join('')}` : ''}
        <div class="links">
          ${b.w ? `<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(b.w)}" target="_blank" rel="noopener">Wikipedia</a>` : ''}
          ${b.wb ? `<a href="https://bn.wikipedia.org/wiki/${encodeURIComponent(b.wb)}" target="_blank" rel="noopener" lang="bn">উইকিপিডিয়া</a>` : ''}
          ${b.eb ? `<a href="https://ebird.org/species/${encodeURIComponent(b.eb)}/BD" target="_blank" rel="noopener">eBird in Bangladesh</a>` : ''}
          <a href="#bird/${esc(b.i)}" class="permalink">Link to this bird</a>
        </div>
      </div></div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0; body.querySelector('.plate-body').scrollTop = 0;
    if (push && location.hash !== '#bird/' + id) history.pushState(null, '', '#bird/' + id);
  }
  dlg.addEventListener('close', () => {
    audio.pause(); stop();
    if (location.hash.startsWith('#bird/')) history.pushState(null, '', location.pathname + location.search);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.tile, .open-plate'); if (t) openBird(t.dataset.i);
    const pl = e.target.closest('.permalink');
    if (pl) { e.preventDefault(); navigator.clipboard?.writeText(location.href).then(() => { pl.textContent = 'Link copied'; }); }
  });
  const route = () => { const m = location.hash.match(/^#bird\/(.+)$/); if (m) openBird(decodeURIComponent(m[1]), false); else if (dlg.open) dlg.close(); };
  addEventListener('popstate', route);
  route();

  window.aviary = { birds, byId, fam, openBird, tile, esc, SEASON, IUCN, THREAT };
  document.dispatchEvent(new CustomEvent('aviary:ready'));
})();
