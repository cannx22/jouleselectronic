/* Joules Elektronik — etkileşim efektleri
   Hangi efektlerin açık olduğu <body data-fx="..."> ile sunucudan gelir (admin → Renkler & Efektler).
   Fare efektleri yalnızca fareli cihazlarda, hiçbiri "hareketi azalt" ayarı açıkken çalışmaz. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const fx = new Set((document.body.dataset.fx || '').split(/\s+/).filter(Boolean));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const accent = () => getComputedStyle(root).getPropertyValue('--accent').trim() || '#FFB000';
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const W = { tr: { read: 'Oku', top: 'Sayfanın başına dön' }, en: { read: 'Read', top: 'Back to top' }, zh: { read: '阅读', top: '返回顶部' } }[(root.lang || 'tr').slice(0, 2)]
    || { read: 'Oku', top: 'Sayfanın başına dön' };

  /* ---------- kaydirma ilerleme cubugu + basa don ---------- */
  const bar = document.createElement('div');
  bar.className = 'fx-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const top = document.createElement('button');
  top.type = 'button'; top.className = 'fx-top'; top.setAttribute('aria-label', W.top);
  top.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="trk" cx="24" cy="24" r="22"/><circle class="val" cx="24" cy="24" r="22"/><path d="M24 31V17M18 22.5l6-6 6 6" fill="none"/></svg>';
  document.body.appendChild(top);
  top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
  const ring = $('.val', top), C = 2 * Math.PI * 22;
  ring.style.strokeDasharray = C;
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
    bar.style.transform = `scaleX(${p})`;
    ring.style.strokeDashoffset = C * (1 - p);
    top.classList.toggle('show', scrollY > 700);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  if (calm) return;

  /* ---------- bolum basliklari: kelime kelime yukari kayarak gelir ---------- */
  $$('.sec-head h2.reveal').forEach((h) => {
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><i style="transition-delay:${i * 55}ms">${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</i></span>`).join(' ');
    h.classList.add('split');
  });

  if (!fine) return;

  /* ---------- ozel imlec: nokta + gecikmeli halka ---------- */
  if (fx.has('cursor')) {
    root.classList.add('fx-cursor');
    const dot = document.createElement('div'), halo = document.createElement('div');
    dot.className = 'cur-dot'; halo.className = 'cur-ring';
    halo.innerHTML = '<span></span>';
    const label = halo.firstChild;
    document.body.append(halo, dot);
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0, seen = false;
    const loop = () => {
      rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2;
      halo.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      raf = Math.abs(mx - rx) + Math.abs(my - ry) > 0.2 ? requestAnimationFrame(loop) : 0;
    };
    const HOT = 'a,button,label.chip,summary,[role=tab],.prod,.svc,.brand-grid li,.sector-list li,.certs li';
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      if (!seen) { seen = true; rx = mx; ry = my; root.classList.add('cur-on'); }
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const text = t.closest('input:not([type=radio]):not([type=checkbox]),textarea,select,iframe,[contenteditable]');
      const hot = !text && t.closest(HOT);
      const card = hot && hot.closest('.news-card');
      const big = hot && hot.matches('.prod,.svc,.brand-grid li,.sector-list li,.certs li');
      halo.classList.toggle('is-text', Boolean(text));
      dot.classList.toggle('is-text', Boolean(text));
      halo.classList.toggle('is-hot', Boolean(hot) && !big);
      halo.classList.toggle('is-big', Boolean(big));
      halo.classList.toggle('on-dark', Boolean(t.closest('.dark,.hero,.footer,.topbar')));
      const lab = card ? W.read : '';
      halo.classList.toggle('has-label', Boolean(lab));
      label.textContent = lab;
    });
    document.addEventListener('mouseleave', () => root.classList.remove('cur-on'));
    document.addEventListener('mouseenter', () => seen && root.classList.add('cur-on'));
    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      halo.classList.add('is-down');
      /* tiklama dalgasi */
      const r = document.createElement('i');
      r.className = 'fx-ripple';
      r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
      document.body.appendChild(r);
      r.addEventListener('animationend', () => r.remove(), { once: true });
    });
    addEventListener('pointerup', () => halo.classList.remove('is-down'));
  }

  /* ---------- fare izi: arkada sonen ince cizgi ---------- */
  if (fx.has('trail')) {
    const cv = document.createElement('canvas');
    cv.className = 'fx-trail'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const LIFE = 520;
    let pts = [], raf = 0, dpr = 1, color = accent();
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size(); addEventListener('resize', size);
    const draw = () => {
      const now = performance.now();
      pts = pts.filter((p) => now - p.t < LIFE);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color;
      for (let i = 2; i < pts.length; i++) {
        const a = pts[i - 2], b = pts[i - 1], c = pts[i];
        const life = 1 - (now - c.t) / LIFE;
        const k = i / pts.length;
        ctx.globalAlpha = life * k * 0.7;
        ctx.lineWidth = 0.6 + life * k * 2.6;
        ctx.beginPath();
        ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
        ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = pts.length ? requestAnimationFrame(draw) : 0;
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      const t = performance.now();
      evs.forEach((ev) => pts.push({ x: ev.clientX, y: ev.clientY, t }));
      if (pts.length > 80) pts.splice(0, pts.length - 80);
      if (!raf) { color = accent(); raf = requestAnimationFrame(draw); }
    }, { passive: true });
  }

  /* ---------- 3B egim + kart uzerinde gezen isik ---------- */
  if (fx.has('tilt')) {
    root.classList.add('fx-tilt');
    const TILT = '.prod,.news-card,.certs li';
    const GLOW = TILT + ',.svc,.brand-grid li,.cform,.stat';
    $$(GLOW).forEach((el) => {
      const g = document.createElement('span');
      g.className = 'fx-glow'; g.setAttribute('aria-hidden', 'true');
      el.appendChild(g);
      el.classList.add('has-glow');
      const tilt = el.matches(TILT);
      const max = el.matches('.certs li') ? 8 : 5;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        if (!tilt) return;
        el.style.transitionDelay = '0ms';
        el.style.transition = 'transform .14s ease-out, border-color .3s';
        const lift = el.matches('.news-card') ? ' translateY(-4px)' : '';
        el.style.transform = `perspective(1000px) rotateX(${((0.5 - y) * max).toFixed(2)}deg) rotateY(${((x - 0.5) * max).toFixed(2)}deg)${lift}`;
      });
      el.addEventListener('pointerleave', () => {
        if (!tilt) return;
        el.style.transition = 'transform .7s cubic-bezier(.2,.7,.1,1), border-color .3s';
        el.style.transform = '';
      });
    });

    /* giris slayti: fareyle hafif derinlik (arka plan ve yazi ters yonde) */
    const hero = $('.hero');
    if (hero) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
      hero.addEventListener('pointerleave', () => { hero.style.setProperty('--px', 0); hero.style.setProperty('--py', 0); });
    }
  }

  /* ---------- miknatisli butonlar ---------- */
  if (fx.has('magnetic')) {
    $$('.btn,.slider-arrows button,.fx-top,.carousel-ui button').forEach((el) => {
      const pull = el.matches('.slider-arrows button,.fx-top') ? 0.4 : 0.22;
      el.classList.add('magnet');
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${(dx * pull).toFixed(1)}px ${(dy * pull * 1.3).toFixed(1)}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });
  }

  /* ---------- koyu bolumlerde devre yolu animasyonu ---------- */
  if (fx.has('circuit') && 'IntersectionObserver' in window) {
    $$('.services.dark,.footer').forEach((sec) => circuit(sec));
  }

  function circuit(sec) {
    sec.classList.add('fx-circuit');
    const base = document.createElement('canvas'), glow = document.createElement('canvas');
    base.className = 'fx-pcb'; glow.className = 'fx-pcb glow';
    [base, glow].forEach((c) => c.setAttribute('aria-hidden', 'true'));
    sec.prepend(glow); sec.prepend(base);
    const bctx = base.getContext('2d'), gctx = glow.getContext('2d');
    const off = document.createElement('canvas'), octx = off.getContext('2d');
    let W = 0, H = 0, dpr = 1, paths = [], pulses = [], raf = 0, visible = false;
    const CELL = 26;
    const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

    const build = () => {
      const r = sec.getBoundingClientRect();
      W = Math.ceil(r.width); H = Math.ceil(r.height);
      if (!W || !H) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      [base, glow, off].forEach((c) => { c.width = W * dpr; c.height = H * dpr; });
      [bctx, gctx, octx].forEach((x) => x.setTransform(dpr, 0, 0, dpr, 0, 0));
      /* rastgele ama dik/45 derece devre yollari */
      paths = [];
      const n = Math.round((W * H) / 16000);
      for (let k = 0; k < n; k++) {
        let x = Math.round((Math.random() * W) / CELL) * CELL, y = Math.round((Math.random() * H) / CELL) * CELL;
        let d = [0, 2, 4, 6][Math.floor(Math.random() * 4)];
        const pts = [[x, y]];
        const steps = 3 + Math.floor(Math.random() * 10);
        for (let s = 0; s < steps; s++) {
          if (Math.random() < 0.3) d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8;
          const len = 1 + Math.floor(Math.random() * 3);
          x += DIRS[d][0] * CELL * len; y += DIRS[d][1] * CELL * len;
          pts.push([x, y]);
        }
        let L = 0; const seg = [];
        for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
        paths.push({ pts, seg, L });
      }
      const trace = (ctx, col, a) => {
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.globalAlpha = a; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
        paths.forEach(({ pts }) => {
          ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
          const [ex, ey] = pts[pts.length - 1];
          ctx.beginPath(); ctx.arc(ex, ey, 3, 0, Math.PI * 2); ctx.stroke();
          ctx.fillRect(pts[0][0] - 2, pts[0][1] - 2, 4, 4);
        });
        ctx.globalAlpha = 1;
      };
      trace(octx, '#ffffff', 0.07);
      trace(gctx, accent(), 0.9);
      pulses = Array.from({ length: Math.max(4, Math.round(n / 6)) }, () => newPulse());
      frame();
    };
    const newPulse = () => ({ p: paths[Math.floor(Math.random() * paths.length)], d: 0, v: 0.6 + Math.random() * 1.2, wait: Math.random() * 120 });
    const at = (path, dist) => {
      let d = dist;
      for (let i = 0; i < path.seg.length; i++) {
        if (d <= path.seg[i]) { const t = d / path.seg[i], a = path.pts[i], b = path.pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
        d -= path.seg[i];
      }
      return path.pts[path.pts.length - 1];
    };
    const col = accent();
    const frame = () => {
      bctx.clearRect(0, 0, W, H);
      bctx.drawImage(off, 0, 0, W, H);
      bctx.fillStyle = col;
      pulses.forEach((u, i) => {
        if (!u.p) return;
        if (u.wait > 0) { u.wait--; return; }
        u.d += u.v;
        if (u.d > u.p.L) { pulses[i] = newPulse(); return; }
        for (let k = 0; k < 7; k++) {
          const [x, y] = at(u.p, Math.max(0, u.d - k * 3));
          bctx.globalAlpha = (1 - k / 7) * 0.85;
          bctx.beginPath(); bctx.arc(x, y, 1.8 - k * 0.18, 0, Math.PI * 2); bctx.fill();
        }
      });
      bctx.globalAlpha = 1;
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf && W) raf = requestAnimationFrame(frame);
    }).observe(sec);
    let rt;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(build, 200); }).observe(sec);
    sec.addEventListener('pointermove', (e) => {
      const r = sec.getBoundingClientRect();
      sec.style.setProperty('--cx', e.clientX - r.left + 'px');
      sec.style.setProperty('--cy', e.clientY - r.top + 'px');
    });
  }
})();
