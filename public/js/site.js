(() => {
  document.documentElement.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LANG = (document.documentElement.lang || 'tr').slice(0, 2);
  const L = {
    tr: { check: 'Lütfen işaretli alanları kontrol edin.', fail: 'Gönderilemedi', ok: 'Mesajınız alındı.', part: (pn) => `Parça sorgusu: ${pn}\nAdet: \nİstenen teslim tarihi: ` },
    en: { check: 'Please check the highlighted fields.', fail: 'Could not be sent', ok: 'Your message has been received.', part: (pn) => `Part inquiry: ${pn}\nQuantity: \nRequired delivery date: ` },
    zh: { check: '请检查标记的字段。', fail: '发送失败', ok: '我们已收到您的留言。', part: (pn) => `料号查询：${pn}\n数量：\n要求交期：` },
  }[LANG] || null;

  /* sticky header border */
  const header = $('[data-header]');
  const onScroll = () => header && header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* mobile menu */
  const burger = $('[data-burger]'), nav = $('[data-nav]');
  if (burger && nav) {
    const set = (open) => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); };
    burger.addEventListener('click', () => set(!nav.classList.contains('open')));
    $$('a', nav).forEach((a) => a.addEventListener('click', () => set(false)));
  }

  /* active nav link while scrolling */
  const links = $$('.nav a[href^="#"]:not(.btn)');
  const targets = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && targets.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    targets.forEach((t) => io.observe(t));
  }

  /* hero slider: autoplay, arrows, dots, swipe; video on all screens (not in data-saver mode) */
  const slider = $('[data-slider]');
  if (slider) {
    const slides = $$('.slide', slider);
    const dots = $$('.slider-dots button', slider);
    const ms = (parseFloat(slider.dataset.interval) || 7) * 1000;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = navigator.connection && navigator.connection.saveData;
    slider.style.setProperty('--slide-ms', ms + 'ms');
    let cur = 0, timer = null, hover = false;

    const playVideo = (slide) => {
      const v = $('video', slide);
      if (!v || saveData) return;
      if (!v.src && v.dataset.src) {
        v.src = v.dataset.src;
        v.addEventListener('playing', () => v.classList.add('ready'), { once: true });
      }
      v.play().catch(() => {});
    };
    const go = (i) => {
      const prev = slides[cur];
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => {
        const on = k === cur;
        s.classList.toggle('is-active', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
      });
      dots.forEach((d, k) => {
        d.classList.toggle('on', k === cur);
        d.setAttribute('aria-selected', String(k === cur));
        /* ilerleme cubugu animasyonunu bastan baslat */
        const b = $('b', d); if (b && k === cur) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
      });
      const pv = prev && prev !== slides[cur] && $('video', prev);
      if (pv) pv.pause();
      playVideo(slides[cur]);
      schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (slides.length < 2 || calm || hover || document.hidden) return;
      timer = setTimeout(() => go(cur + 1), ms);
    };
    const pause = (p) => { hover = p; slider.classList.toggle('paused', p); if (p) clearTimeout(timer); else go(cur); };

    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    const nx = $('.slider-arrows .next', slider), pr = $('.slider-arrows .prev', slider);
    if (nx) nx.addEventListener('click', () => go(cur + 1));
    if (pr) pr.addEventListener('click', () => go(cur - 1));
    $$('.slider-ui', slider).forEach((ui) => {
      ui.addEventListener('mouseenter', () => pause(true));
      ui.addEventListener('mouseleave', () => pause(false));
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : schedule()));
    let x0 = null;
    slider.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
    if (calm) slider.classList.add('paused');
    playVideo(slides[0]);
    schedule();
  }

  /* reveal on scroll (staggered per parent) */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const ro = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const sibs = [...e.target.parentElement.children].filter((x) => x.classList.contains('reveal'));
        e.target.style.transitionDelay = Math.min(sibs.indexOf(e.target), 6) * 70 + 'ms';
        e.target.classList.add('in');
        ro.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((r) => ro.observe(r));
  } else reveals.forEach((r) => r.classList.add('in'));

  /* number count-up (keeps the original formatting: "48.000", "%99,6") */
  const counters = $$('[data-count]');
  const animate = (el) => {
    const raw = el.dataset.count;
    const m = raw.match(/^(\D*)([\d.,]+)(\D*)$/);
    if (!m) return;
    const [, pre, num, post] = m;
    const decSep = /,\d+$/.test(num) ? ',' : null;
    const value = parseFloat(num.replace(/\./g, '').replace(',', '.'));
    const decimals = decSep ? num.split(',')[1].length : 0;
    const t0 = performance.now(), dur = 1600;
    const fmt = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    const step = (t) => {
      const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + fmt(value * e) + post;
      if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const co = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { animate(e.target); co.unobserve(e.target); }
    }), { threshold: 0.6 });
    counters.forEach((c) => co.observe(c));
  }

  /* product carousel controls (mobile only; grid scrolls horizontally there) */
  const grid = $('.prod-grid'), cui = $('[data-carousel-ui]');
  if (grid && cui) {
    const cards = $$('.prod', grid);
    const bar = $('.bar i', cui), cnt = $('.cnt', cui), prev = $('.prev', cui), next = $('.next', cui);
    const total = String(cards.length).padStart(2, '0');
    const step = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : grid.clientWidth);
    const update = () => {
      const max = grid.scrollWidth - grid.clientWidth;
      const p = max > 0 ? grid.scrollLeft / max : 0;
      const idx = Math.min(cards.length - 1, Math.round(grid.scrollLeft / step()));
      bar.style.width = (100 / cards.length) + '%';
      bar.style.transform = `translateX(${p * (cards.length - 1) * 100}%)`;
      cnt.textContent = String(idx + 1).padStart(2, '0') + ' / ' + total;
      prev.disabled = grid.scrollLeft < 4;
      next.disabled = grid.scrollLeft > max - 4;
    };
    prev.addEventListener('click', () => grid.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => grid.scrollBy({ left: step(), behavior: 'smooth' }));
    grid.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* mobile action bar: hide while the contact section or footer is on screen */
  const mbar = $('[data-mbar]');
  if (mbar && 'IntersectionObserver' in window) {
    const seen = new Set();
    const mo = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      mbar.classList.toggle('hide', seen.size > 0);
    });
    ['#iletisim', '.footer'].forEach((s) => { const el = $(s); if (el) mo.observe(el); });
  }

  /* part search → prefill contact form */
  const ps = $('[data-part-search]'), form = $('[data-contact]');
  if (ps) ps.addEventListener('submit', (e) => {
    e.preventDefault();
    const pn = ps.pn.value.trim();
    if (!form) return;
    form.message.value = (L || {}).part ? L.part(pn) : pn;
    $('#iletisim').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => form.name.focus({ preventScroll: true }), 700);
  });

  /* contact form */
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = $('.form-status', form);
    status.className = 'form-status'; status.textContent = '';
    let bad = false;
    ['name', 'email', 'message'].forEach((n) => {
      const f = form[n];
      const ok = n === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()) : f.value.trim() !== '';
      f.classList.toggle('invalid', !ok); if (!ok) bad = true;
    });
    if (bad) { status.className = 'form-status err'; status.textContent = (L || {}).check || 'Lütfen işaretli alanları kontrol edin.'; return; }
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || (L || {}).fail || 'Gönderilemedi');
      form.reset();
      status.className = 'form-status ok';
      status.textContent = form.dataset.success || (L || {}).ok || 'Mesajınız alındı.';
    } catch (err) {
      status.className = 'form-status err';
      status.textContent = err.message;
    } finally { btn.disabled = false; }
  });
})();
