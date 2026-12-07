'use strict';
const fs = require('fs');
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const { STR, META, localize, pick, enabledLangs } = require('../lib/i18n');
/* aktif dil baglami (render senkron oldugu icin modul duzeyinde guvenli) */
let LANG = 'tr', S = STR.tr, BASE = '', NEWS = '/haberler';
function setLang(lang) {
  LANG = STR[lang] ? lang : 'tr'; S = STR[LANG];
  BASE = LANG === 'tr' ? '' : '/' + LANG;
  NEWS = BASE + '/' + META[LANG].newsPath;
}
const homePath = (l) => (l === 'tr' ? '/' : '/' + l + '/');
const newsPath = (l) => (l === 'tr' ? '' : '/' + l) + '/' + META[l].newsPath;
/* icerikteki baglantilari aktif dile uyarla: #bolum, /haberler, / */
function lhref(h, home) {
  const u = url(h);
  if (u.startsWith('#')) return u === '#' || home ? u : BASE + '/' + u;
  if (u === '/') return homePath(LANG);
  if (u === '/haberler' || u.startsWith('/haberler/') || u.startsWith('/haberler#')) return NEWS + u.slice('/haberler'.length);
  return u;
}
/* haber adresleri tum dillerde Turkce basliktan uretilir */
function prepare(raw, lang) {
  setLang(lang);
  const c = localize(raw || {}, LANG);
  const rawNews = (raw && raw.news && Array.isArray(raw.news.items)) ? raw.news.items : [];
  if (c.news && Array.isArray(c.news.items)) {
    c.news.items.forEach((it, i) => { const r = rawNews[i] || {}; it.slug = pick(r.slug, 'tr') || pick(r.title, 'tr') || it.slug; });
  }
  return c;
}
/* cache-busting: file modification time as version */
const ver = (f) => { try { return Math.floor(fs.statSync(path.join(PUB, f)).mtimeMs).toString(36); } catch { return '1'; } };
/* Server-side renderer for the public site. Every value comes from data/content.json
   and is escaped here, so anything typed in the admin panel is safe to display. */

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return '#';
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(s)) return esc(s);
  return '#';
};
const paras = (t) => String(t ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const tel = (p) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const list = (a) => (Array.isArray(a) ? a : []);
const FOCUS = { top: 'center top', bottom: 'center bottom', left: 'left center', right: 'right center' };
const focus = (f) => (FOCUS[f] ? ` style="object-position:${FOCUS[f]}"` : '');
const color = (c, d) => (/^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : d);

const ICONS = {
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5" opacity=".45"/>',
  swap: '<path d="M4 8h15l-4-4"/><path d="M20 16H5l4 4"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.6 12.2 2.4 2.4 4.6-4.8"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  truck: '<path d="M2.5 6h11v10h-11z"/><path d="M13.5 9.5h4l3.5 3.5v3h-7.5"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  chip: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2.5v4M15 2.5v4M9 17.5v4M15 17.5v4M2.5 9h4M2.5 15h4M17.5 9h4M17.5 15h4"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"/>',
  doc: '<path d="M6 2.5h8l4 4v15H6z"/><path d="M14 2.5v4h4M9 12h6M9 15.5h6M9 9h3"/>',
};
const icon = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.chip}</svg>`;
const arrow = '<svg class="arr" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5"/></svg>';

function secHead(n, s, extra = '') {
  return `<div class="sec-head ${extra}">
      <p class="sec-label"><span class="idx">${pad(n)}</span>${esc(s.label)}</p>
      <h2 class="reveal">${esc(s.title)}</h2>
      ${s.text ? `<div class="sec-intro reveal">${paras(s.text)}</div>` : ''}
    </div>`;
}

function dateParts(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { day: m[3], month: S.months[Number(m[2]) - 1] || '', year: m[1] };
}
const fmtDate = (d) => {
  const p = dateParts(d); if (!p) return esc(d);
  if (LANG === 'zh') return `${p.year}年${p.month}${Number(p.day)}日`;
  if (LANG === 'en') return `${p.month} ${Number(p.day)}, ${p.year}`;
  return `${Number(p.day)} ${p.month} ${p.year}`;
};
const shortMonth = (m) => (LANG === 'zh' ? m : m.slice(0, 3));
const slugify = (s) => String(s || '').toLowerCase()
  .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[ch]))
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const newsSlug = (it) => slugify(it.slug || it.title) || 'yazi';
/* yayin tarihine gore yeniden eskiye */
const newsList = (c) => list(c.news && c.news.items).filter((x) => x && x.title)
  .slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

/* hero slaytlari: eski tek-hero icerigi de tek slayt olarak calisir */
function heroSlides(h) {
  const s = list(h.slides).filter((x) => x && (x.title || x.image || x.video));
  if (s.length) return s;
  return [{ media: 'image', image: h.image, focus: h.imageFocus, eyebrow: h.eyebrow, title: h.title, titleAccent: h.titleAccent, text: h.text,
    primaryLabel: h.primaryLabel, primaryHref: h.primaryHref, secondaryLabel: h.secondaryLabel, secondaryHref: h.secondaryHref }];
}

function newsCard(it) {
  const p = dateParts(it.date);
  return `
        <article class="news-card reveal">
          <a class="news-img" href="${NEWS}/${esc(newsSlug(it))}" tabindex="-1" aria-hidden="true">
            ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : ''}
            ${p ? `<span class="news-date"><b>${esc(p.day)}</b>${esc(shortMonth(p.month))}</span>` : ''}
          </a>
          <div class="news-body">
            <h3><a href="${NEWS}/${esc(newsSlug(it))}">${esc(it.title)}</a></h3>
            ${it.summary ? `<p>${esc(it.summary)}</p>` : ''}
            <a class="more" href="${NEWS}/${esc(newsSlug(it))}">${esc(S.readMore)}${arrow}</a>
          </div>
        </article>`;
}

function renderSite(raw, lang = 'tr', ropts = {}) {
  const c = prepare(raw, lang);
  const site = c.site || {};
  let n = 0;
  const on = (s) => s && s.visible !== false;
  const brandNames = list(c.brands && c.brands.items).map((b) => b.name).filter(Boolean);

  let hero = '';
  if (on(c.hero)) {
    const slides = heroSlides(c.hero);
    const interval = Math.min(Math.max(Number(c.hero.interval) || 7, 3), 30);
    hero = `
  <section class="hero" id="top" data-slider data-interval="${interval}" aria-roledescription="carousel" aria-label="${esc(S.carousel)}">
    <div class="slides">
      ${slides.map((s, i) => {
        const vid = s.media === 'video' && s.video;
        const H = i === 0 ? 'h1' : 'h2';
        return `
      <div class="slide${i === 0 ? ' is-active' : ''}" role="group" aria-roledescription="${esc(S.slide)}" aria-label="${i + 1} / ${slides.length}"${i ? ' aria-hidden="true"' : ''}>
        <div class="slide-media">
          ${s.image ? `<img src="${esc(s.image)}" alt=""${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}${focus(s.focus)}>` : ''}
          ${vid ? `<video muted loop playsinline preload="none"${s.image ? ` poster="${esc(s.image)}"` : ''} data-src="${esc(s.video)}"${focus(s.focus)}></video>` : ''}
        </div>
        <div class="wrap slide-copy">
          ${s.eyebrow ? `<p class="eyebrow"><span class="sq"></span>${esc(s.eyebrow)}</p>` : ''}
          <${H} class="slide-title">${esc(s.title)}${s.titleAccent ? `${LANG === 'zh' ? '' : ' '}<em>${esc(s.titleAccent)}</em>` : ''}</${H}>
          ${s.text ? `<p class="lead">${esc(s.text)}</p>` : ''}
          <div class="actions">
            ${s.primaryLabel ? `<a class="btn btn-accent" href="${lhref(s.primaryHref, true)}">${esc(s.primaryLabel)}${arrow}</a>` : ''}
            ${s.secondaryLabel ? `<a class="btn btn-ghost" href="${lhref(s.secondaryHref, true)}">${esc(s.secondaryLabel)}</a>` : ''}
          </div>
        </div>
      </div>`;
      }).join('')}
    </div>
    ${slides.length > 1 ? `
    <div class="wrap slider-ui">
      <div class="slider-dots" role="tablist" aria-label="${esc(S.pickSlide)}">
        ${slides.map((s, i) => `<button type="button" role="tab" class="${i === 0 ? 'on' : ''}" aria-selected="${i === 0}" aria-label="${esc(S.nthSlide(i + 1))}"><span>${pad(i + 1)}</span><i><b></b></i></button>`).join('')}
      </div>
      <div class="slider-arrows">
        <button type="button" class="prev" aria-label="${esc(S.prev)}">${arrow}</button>
        <button type="button" class="next" aria-label="${esc(S.next)}">${arrow}</button>
      </div>
    </div>` : ''}
  </section>
  ${brandNames.length ? `
  <div class="ticker" aria-label="${esc(S.makers)}">
    <div class="ticker-track">${[0, 1].map((k) => `<div class="ticker-set"${k ? ' aria-hidden="true"' : ''}>${brandNames.map((b) => `<span>${esc(b)}</span>`).join('<i></i>')}<i></i></div>`).join('')}</div>
  </div>` : ''}`;
  }

  const stats = on(c.stats) && list(c.stats.items).length ? `
  <section class="stats">
    <div class="wrap stats-grid">
      ${list(c.stats.items).map((s) => `
      <div class="stat reveal">
        <p class="stat-val"><span data-count="${esc(s.value)}">${esc(s.value)}</span><small>${esc(s.suffix)}</small></p>
        <p class="stat-label">${esc(s.label)}</p>
      </div>`).join('')}
    </div>
  </section>` : '';

  const about = on(c.about) ? `
  <section class="about section" id="kurumsal">
    <div class="wrap about-grid">
      <div class="about-media reveal">
        <figure class="am-main"><img src="${esc(c.about.image)}" alt="" loading="lazy"></figure>
        ${c.about.image2 ? `<figure class="am-sub"><img src="${esc(c.about.image2)}" alt="" loading="lazy"></figure>` : ''}
        ${c.about.badgeValue ? `<div class="am-badge"><strong>${esc(c.about.badgeValue)}</strong><span>${esc(c.about.badgeLabel)}</span></div>` : ''}
      </div>
      <div class="about-copy">
        ${secHead(++n, c.about)}
        ${list(c.about.bullets).length ? `<ul class="ticks">${list(c.about.bullets).map((b) => `<li class="reveal">${esc(b.text)}</li>`).join('')}</ul>` : ''}
      </div>
    </div>
  </section>` : '';

  const products = on(c.products) ? `
  <section class="products section" id="cozumler">
    <div class="wrap">
      <div class="split-head">${secHead(++n, c.products)}</div>
      <div class="prod-grid${list(c.products.items).length === 4 ? ' four' : ''}">
        ${list(c.products.items).map((p, i, a) => `
        <article class="prod reveal">
          <div class="prod-img"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy"${focus(p.focus)}></div>
          <div class="prod-body">
            <p class="prod-meta"><span>${esc(p.code)}</span><span>${pad(i + 1)} / ${pad(a.length)}</span></p>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.text)}</p>
            ${p.tags ? `<ul class="tags">${String(p.tags).split(',').map((x) => x.trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          </div>
        </article>`).join('')}
      </div>
      <div class="carousel-ui" data-carousel-ui aria-hidden="true">
        <button class="prev" type="button" tabindex="-1">${arrow}</button>
        <div class="bar"><i></i></div>
        <span class="cnt">01 / ${pad(list(c.products.items).length)}</span>
        <button class="next" type="button" tabindex="-1">${arrow}</button>
      </div>
    </div>
  </section>` : '';

  const services = on(c.services) ? `
  <section class="services section dark" id="hizmetler">
    <div class="wrap svc-grid">
      <div class="svc-side">${secHead(++n, c.services)}</div>
      <div class="svc-list">
        ${list(c.services.items).map((s, i) => `
        <article class="svc reveal">
          <div class="svc-top">${icon(s.icon)}<span class="svc-n">${pad(i + 1)}</span></div>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.text)}</p>
        </article>`).join('')}
      </div>
    </div>
  </section>` : '';

  const sectors = on(c.sectors) ? `
  <section class="sectors section" id="sektorler">
    <div class="wrap">
      ${secHead(++n, c.sectors, 'narrow')}
      <ol class="sector-list">
        ${list(c.sectors.items).map((s, i) => `
        <li class="reveal"><span class="sn">${pad(i + 1)}</span><strong>${esc(s.title)}</strong><span class="sd">${esc(s.text)}</span>${arrow}</li>`).join('')}
      </ol>
    </div>
  </section>` : '';

  const brands = on(c.brands) ? `
  <section class="brands section" id="ureticiler">
    <div class="wrap">
      <div class="split-head">${secHead(++n, c.brands)}</div>
      <ul class="brand-grid">
        ${list(c.brands.items).map((b) => {
          const inner = b.logo ? `<img src="${esc(b.logo)}" alt="${esc(b.name)}" loading="lazy">` : `<span class="wordmark">${esc(b.name)}</span>`;
          return `<li class="reveal">${b.url ? `<a href="${url(b.url)}" target="_blank" rel="noopener">${inner}</a>` : inner}</li>`;
        }).join('')}
      </ul>
    </div>
  </section>` : '';

  const process = on(c.process) ? `
  <section class="process section" id="surec">
    <div class="wrap">
      ${secHead(++n, c.process, 'narrow')}
      <ol class="steps">
        ${list(c.process.items).map((s, i) => `
        <li class="reveal"><span class="pad"><b>${pad(i + 1)}</b></span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}
      </ol>
    </div>
  </section>` : '';

  const quality = on(c.quality) ? `
  <section class="quality section" id="kalite">
    <div class="wrap q-grid">
      <figure class="q-img reveal"><img src="${esc(c.quality.image)}" alt="" loading="lazy"></figure>
      <div>
        ${secHead(++n, c.quality)}
        <ul class="certs">
          ${list(c.quality.items).map((q) => `<li class="reveal"><strong>${esc(q.title)}</strong><span>${esc(q.text)}</span></li>`).join('')}
        </ul>
      </div>
    </div>
  </section>` : '';

  const cta = on(c.cta) ? `
  <section class="cta">
    <div class="wrap cta-grid">
      <div>
        <h2>${esc(c.cta.title)}</h2>
        <p>${esc(c.cta.text)}</p>
      </div>
      <form class="part-search" data-part-search>
        <label class="sr" for="pn">${esc(S.partNo)}</label>
        ${icon('search', 'ico ps-ico')}
        <input id="pn" name="pn" placeholder="${esc(S.partPh)}" autocomplete="off" required>
        <button class="btn btn-dark" type="submit">${esc(c.cta.buttonLabel || S.query)}${arrow}</button>
      </form>
    </div>
  </section>` : '';

  const allNews = newsList(c);
  const news = on(c.news) && allNews.length ? `
  <section class="news section" id="haberler">
    <div class="wrap">
      <div class="split-head">${secHead(++n, c.news)}</div>
      <div class="news-grid">${allNews.slice(0, 3).map(newsCard).join('')}</div>
      ${allNews.length > 3 ? `<p class="news-all"><a class="btn btn-line" href="${NEWS}">${esc(S.allPosts)}${arrow}</a></p>` : ''}
    </div>
  </section>` : '';

  const contact = on(c.contact) ? `
  <section class="contact section" id="iletisim">
    <div class="wrap contact-grid">
      <div class="contact-info">
        ${secHead(++n, c.contact)}
        <dl class="cinfo">
          <div><dt>${esc(S.address)}</dt><dd>${esc(site.address)}</dd></div>
          <div><dt>${esc(S.phone)}</dt><dd><a href="${esc(tel(site.phone))}">${esc(site.phone)}</a></dd></div>
          <div><dt>${esc(S.email)}</dt><dd><a href="mailto:${esc(site.email)}">${esc(site.email)}</a>${site.salesEmail ? `<br><a href="mailto:${esc(site.salesEmail)}">${esc(site.salesEmail)}</a>` : ''}</dd></div>
          <div><dt>${esc(S.hours)}</dt><dd>${esc(site.hours)}</dd></div>
        </dl>
        ${LANG !== 'zh' && /^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(site.mapEmbed || '') ? `<div class="map"><iframe src="${esc(site.mapEmbed)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="${esc(S.location)}"></iframe></div>` : ''}
      </div>
      <form class="cform" data-contact data-success="${esc(c.contact.successMessage)}" novalidate>
        <p class="cform-title"><span class="led"></span>${esc(S.formTitle)}</p>
        <div class="row2">
          <label><span>${esc(S.fName)}</span><input name="name" required autocomplete="name"></label>
          <label><span>${esc(S.fCompany)}</span><input name="company" autocomplete="organization"></label>
        </div>
        <div class="row2">
          <label><span>${esc(S.fEmail)}</span><input name="email" type="email" required autocomplete="email"></label>
          <label><span>${esc(S.fPhone)}</span><input name="phone" autocomplete="tel"></label>
        </div>
        <fieldset class="subjects">
          <legend>${esc(S.fSubject)}</legend>
          ${list(c.contact.subjects).map((s, i) => `<label class="chip"><input type="radio" name="subject" value="${esc(s.text)}"${i === 0 ? ' checked' : ''}><span>${esc(s.text)}</span></label>`).join('')}
        </fieldset>
        <label><span>${esc(S.fMessage)}</span><textarea name="message" rows="5" required placeholder="${esc(S.fMessagePh)}"></textarea></label>
        <input type="hidden" name="lang" value="${LANG}">
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="cform-foot">
          <p class="note">${esc(S.fNote)}</p>
          <button class="btn btn-primary" type="submit">${esc(S.send)}${arrow}</button>
        </div>
        <p class="form-status" role="status"></p>
      </form>
    </div>
  </section>` : '';

  return shell(c, `${hero}${stats}${about}${products}${services}${process}${sectors}${quality}${brands}${cta}${news}${contact}`, { home: true, raw, origin: ropts.origin, alt: (l) => homePath(l) });
}

/* ortak sayfa iskeleti: ust bar, menu, footer. Alt sayfalarda (#bolum) baglantilari ana sayfaya yonlenir. */
function shell(c, main, opts = {}) {
  const t = c.theme || {}, site = c.site || {}, seo = c.seo || {};
  const home = Boolean(opts.home);
  const href = (h) => lhref(h, home);
  const langs = enabledLangs(opts.raw);
  const origin = String(opts.origin || '');
  const alt = opts.alt || homePath;
  const switcher = langs.length > 1 ? `<div class="lang-sw" aria-label="${esc(S.language)}">${langs.map((l) => `<a href="${esc(alt(l))}" hreflang="${META[l].html}" lang="${META[l].html}"${l === LANG ? ' class="on" aria-current="true"' : ''}>${esc(META[l].label)}</a>`).join('')}</div>` : '';
  const hreflang = langs.length > 1 ? langs.map((l) => `<link rel="alternate" hreflang="${META[l].html}" href="${esc(origin + alt(l))}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${esc(origin + alt('tr'))}">` : '';
  const title = opts.title ? `${opts.title} — ${site.name || ''}` : (seo.title || site.name);
  const desc = opts.description || seo.description;
  const f = c.footer || {};
  const fxOn = ['cursor', 'trail', 'tilt', 'magnetic', 'circuit'].filter((k) => !c.effects || c.effects[k] !== false).join(' ');
  const footer = `
  <footer class="footer">
    <div class="wrap">
      <div class="foot-top">
        <div class="foot-brand">
          <img src="${esc(site.logoLight || site.logo)}" alt="${esc(site.name)}" class="foot-logo">
          <p>${esc(f.text)}</p>
        </div>
        <nav class="foot-col" aria-label="${esc(S.footMenu)}"><p class="fh">${esc(S.pages)}</p>${list(c.nav).map((l) => `<a href="${href(l.href)}">${esc(l.label)}</a>`).join('')}</nav>
        <div class="foot-col"><p class="fh">${esc(S.contact)}</p><a href="${esc(tel(site.phone))}">${esc(site.phone)}</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a><span>${esc(site.address)}</span></div>
        <div class="foot-col"><p class="fh">${esc(S.follow)}</p>${list(f.social).map((s) => `<a href="${url(s.url)}" target="_blank" rel="noopener">${esc(s.platform)} ↗</a>`).join('')}</div>
      </div>
      <div class="foot-bottom">
        <p>${esc(f.copyright)}</p>
        <p>${list(f.legal).map((l) => `<a href="${href(l.href)}">${esc(l.label)}</a>`).join('')}</p>
      </div>
    </div>
  </footer>`;

  return `<!doctype html>
<html lang="${META[LANG].html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${home ? `<meta name="keywords" content="${esc(seo.keywords)}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="${META[LANG].og}">
${hreflang}
<meta property="og:type" content="${home ? 'website' : 'article'}">
${opts.image ? `<meta property="og:image" content="${esc(opts.image)}">` : ''}
<meta name="theme-color" content="${esc(color(t.primary, '#151A4E'))}">
<link rel="icon" href="${esc(site.favicon || '/uploads/favicon.png')}">
${LANG === 'zh' ? '' : `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">`}
<link rel="stylesheet" href="/css/site.css?v=${ver('css/site.css')}">
<style>:root{--primary:${color(t.primary, '#151A4E')};--accent:${color(t.accent, '#FFB000')};--bg:${color(t.background, '#F4F2ED')};--surface:${color(t.surface, '#FFFFFF')};--ink:${color(t.ink, '#0D1033')}}</style>
</head>
<body class="${home ? 'is-home' : 'is-sub'} lang-${LANG}" data-fx="${fxOn}">
<a class="skip" href="#main">${esc(S.skip)}</a>
${site.topbarNote || site.phone ? `
<div class="topbar">
  <div class="wrap topbar-in">
    <p><span class="sq"></span>${esc(site.topbarNote)}</p>
    <p class="tb-links"><a href="${esc(tel(site.phone))}">${esc(site.phone)}</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>
  </div>
</div>` : ''}
<header class="header" data-header>
  <div class="wrap header-in">
    <a href="${home ? '#top' : homePath(LANG)}" class="brand" aria-label="${esc(site.name)} ${esc(S.homeAria)}"><img src="${esc(site.logo)}" alt="${esc(site.name)}"></a>
    <nav class="nav" data-nav aria-label="${esc(S.mainMenu)}">
      ${list(c.nav).map((l) => `<a href="${href(l.href)}">${esc(l.label)}</a>`).join('')}
      ${switcher}
      ${c.header && c.header.ctaLabel ? `<a class="btn btn-primary btn-sm nav-cta" href="${href(c.header.ctaHref)}">${esc(c.header.ctaLabel)}${arrow}</a>` : ''}
    </nav>
    <button class="burger" data-burger aria-label="${esc(S.openMenu)}" aria-expanded="false"><span></span><span></span></button>
  </div>
</header>
<main id="main">
${main}
</main>
${footer}
<nav class="mbar" data-mbar aria-label="${esc(S.quick)}">
  <a href="${esc(tel(site.phone))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>${esc(S.call)}</a>
  <a class="go" href="${href((c.header && c.header.ctaHref) || '#iletisim')}">${esc((c.header && c.header.ctaLabel) || S.quote)}${arrow}</a>
</nav>
<script src="/js/site.js?v=${ver('js/site.js')}" defer></script>
<script src="/js/fx.js?v=${ver('js/fx.js')}" defer></script>
</body>
</html>`;
}

/* haber govdesi: bos satir = paragraf, tek satir sonu = <br> */
function articleBody(text) { return paras(text); }

function renderNewsIndex(raw, lang = 'tr', ropts = {}) {
  const c = prepare(raw, lang);
  const all = newsList(c), s = c.news || {};
  const main = `
  <section class="page-head">
    <div class="wrap">
      <p class="crumbs"><a href="${homePath(LANG)}">${esc(S.home)}</a><span>/</span>${esc(s.label || S.news)}</p>
      <h1>${esc(s.title || S.news)}</h1>
    </div>
  </section>
  <section class="news section page-body">
    <div class="wrap">
      ${all.length ? `<div class="news-grid">${all.map(newsCard).join('')}</div>` : `<p>${esc(S.noPosts)}</p>`}
    </div>
  </section>`;
  return shell(c, main, { title: s.label || S.news, raw, origin: ropts.origin, alt: newsPath });
}

function renderArticle(raw, slug, lang = 'tr', ropts = {}) {
  const c = prepare(raw, lang);
  const all = newsList(c);
  const it = all.find((x) => newsSlug(x) === slug);
  if (!it) return null;
  const others = all.filter((x) => x !== it).slice(0, 3);
  const main = `
  <article class="article">
    <header class="page-head">
      <div class="wrap narrow-wrap">
        <p class="crumbs"><a href="${homePath(LANG)}">${esc(S.home)}</a><span>/</span><a href="${NEWS}">${esc((c.news && c.news.label) || S.news)}</a></p>
        <h1>${esc(it.title)}</h1>
        ${it.date ? `<p class="art-date">${fmtDate(it.date)}</p>` : ''}
      </div>
    </header>
    <div class="wrap narrow-wrap">
      ${it.image ? `<figure class="art-img"><img src="${esc(it.image)}" alt=""></figure>` : ''}
      ${it.summary ? `<p class="art-lead">${esc(it.summary)}</p>` : ''}
      <div class="art-body">${articleBody(it.body)}</div>
      <p class="art-back"><a class="btn btn-line" href="${NEWS}">${esc(S.allPosts)}</a> <a class="btn btn-primary" href="${homePath(LANG)}#iletisim">${esc(S.getQuote)}${arrow}</a></p>
    </div>
  </article>
  ${others.length ? `
  <section class="news section related">
    <div class="wrap">
      <h2 class="related-title">${esc(S.otherPosts)}</h2>
      <div class="news-grid">${others.map(newsCard).join('')}</div>
    </div>
  </section>` : ''}`;
  const sl = esc(newsSlug(it));
  return shell(c, main, { title: it.title, description: it.summary, image: it.image, raw, origin: ropts.origin, alt: (l) => newsPath(l) + '/' + sl });
}

module.exports = { renderSite, renderNewsIndex, renderArticle };
