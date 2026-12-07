/* Joules Elektronik — admin panel
   Schema-driven editor: every page below maps form fields onto paths inside content.json. */
(() => {
  'use strict';

  /* ---------------- tiny DOM helper ---------------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  }
  const $ = (s, r = document) => r.querySelector(s);
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => {
    const ks = p.split('.'); const last = ks.pop();
    const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v;
  };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* cok dil: metin alani ya duz string (Turkce) ya da { tr, en, zh } */
  const LANGS = ['tr', 'en', 'zh'];
  const LANG_NAME = { tr: 'Türkçe', en: 'İngilizce', zh: 'Çince' };
  const LANG_SHORT = { tr: 'TR', en: 'EN', zh: '中文' };
  const isT = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v) && 'tr' in v && Object.keys(v).every((k) => LANGS.includes(k));
  const trOf = (v) => (isT(v) ? v.tr || '' : (v ?? ''));
  const inLang = (v, l) => (l === 'tr' ? trOf(v) : (isT(v) ? v[l] || '' : ''));
  const shown = (v, l) => inLang(v, l) || trOf(v);
  const translatable = (f) => (f.type === 'text' || f.type === 'textarea') && !f.mono && !f.noT && f.inputType !== 'date';
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json', ...(opts.headers || {}) } : opts.headers,
    });
    if (res.status === 401 && !path.endsWith('/login')) { showLogin(); throw new Error('Oturum süresi doldu, lütfen tekrar giriş yapın.'); }
    const isJson = (res.headers.get('content-type') || '').includes('json');
    const data = isJson ? await res.json() : await res.text();
    if (!res.ok) throw new Error((data && data.error) || 'İşlem başarısız');
    return data;
  }

  function toast(msg, type = 'ok') {
    const t = h('div', { class: 'toast ' + type }, h('i'), msg);
    $('#toasts').append(t);
    setTimeout(() => t.classList.add('out'), 2800);
    setTimeout(() => t.remove(), 3200);
  }

  /* ---------------- schema ---------------- */
  const ICON_OPTS = [
    ['layers', 'Katmanlar — BOM / Analiz'], ['swap', 'Oklar — Muadil / Değişim'], ['shield', 'Kalkan — Güvence'],
    ['box', 'Kutu — Stok'], ['truck', 'Kamyon — Lojistik'], ['chip', 'Çip — Teknik'], ['bolt', 'Şimşek — Güç'],
    ['search', 'Büyüteç — Arama'], ['gear', 'Dişli — Servis'], ['doc', 'Belge — Doküman'],
  ];
  const visible = (sec) => ({ type: 'toggle', path: sec + '.visible', label: 'Bu bölüm sitede görünsün', kind: 'visibility' });
  const head = (sec, withText = true) => [
    { type: 'row', fields: [
      { type: 'text', path: sec + '.label', label: 'Bölüm etiketi', hint: 'Başlığın üstündeki küçük etiket' },
    ] },
    { type: 'text', path: sec + '.title', label: 'Başlık', max: 90 },
    withText && { type: 'textarea', path: sec + '.text', label: 'Açıklama', rows: 3 },
  ].filter(Boolean);

  const PAGES = [
    { id: 'dashboard', title: 'Genel Bakış', icon: '<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>', custom: renderDashboard },

    { group: 'Site Ayarları' },
    { id: 'site', title: 'Firma Bilgileri', anchor: 'iletisim', icon: '<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-6h6v6"/>',
      desc: 'Logo, iletişim bilgileri ve harita. Bu bilgiler üst bar, iletişim bölümü ve alt bilgide birlikte kullanılır.',
      fields: [
        { type: 'text', path: 'site.name', label: 'Firma adı' },
        { type: 'row', fields: [
          { type: 'image', path: 'site.logo', label: 'Logo — açık zemin', hint: 'Şeffaf PNG önerilir', contain: true },
          { type: 'image', path: 'site.logoLight', label: 'Logo — koyu zemin', hint: 'Alt bilgi (footer) alanında', contain: true, dark: true },
        ] },
        { type: 'image', path: 'site.favicon', label: 'Favicon (tarayıcı sekmesi ikonu)', hint: 'Kare, en az 64×64 px', contain: true, small: true },
        { type: 'heading', label: 'İletişim' },
        { type: 'row', fields: [
          { type: 'text', path: 'site.phone', label: 'Telefon', noT: true },
          { type: 'text', path: 'site.hours', label: 'Çalışma saatleri' },
        ] },
        { type: 'row', fields: [
          { type: 'text', path: 'site.email', label: 'Genel e-posta', noT: true },
          { type: 'text', path: 'site.salesEmail', label: 'Satış e-postası', hint: 'Boş bırakılırsa gösterilmez', noT: true },
        ] },
        { type: 'textarea', path: 'site.address', label: 'Adres', rows: 2 },
        { type: 'text', path: 'site.mapEmbed', label: 'Google Haritalar yerleştirme adresi', mono: true,
          hint: 'Google Haritalar → Paylaş → Harita yerleştir → iframe içindeki src="…" adresini yapıştırın. Boş bırakılırsa harita gizlenir.' },
      ] },
    { id: 'theme', title: 'Renkler & Efektler', icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h8.5"/>',
      desc: 'Sitenin renk paleti ve fare/kaydırma efektleri buradan yönetilir. Değişiklikleri önizleme panelinde anında görebilirsiniz.',
      fields: [
        { type: 'presets' },
        { type: 'row', fields: [
          { type: 'color', path: 'theme.primary', label: 'Ana renk', hint: 'Butonlar, koyu bölümler, başlık vurguları' },
          { type: 'color', path: 'theme.accent', label: 'Vurgu rengi', hint: 'Kare/nokta motifleri, çizgiler' },
        ] },
        { type: 'row', fields: [
          { type: 'color', path: 'theme.background', label: 'Sayfa zemini' },
          { type: 'color', path: 'theme.surface', label: 'Kart / panel zemini' },
        ] },
        { type: 'color', path: 'theme.ink', label: 'Metin rengi', hint: 'Alt bilgi zemininde de kullanılır' },
        { type: 'heading', label: 'Etkileşim efektleri', hint: 'Yalnızca fareli cihazlarda çalışır; telefonda ve "hareketi azalt" ayarı açık cihazlarda otomatik kapanır.' },
        { type: 'row', fields: [
          { type: 'toggle', path: 'effects.cursor', label: 'Özel imleç', states: ['Açık', 'Kapalı'], hint: 'Nokta + halka; bağlantı ve butonların üzerinde büyür' },
          { type: 'toggle', path: 'effects.trail', label: 'Fare izi', states: ['Açık', 'Kapalı'], hint: 'Farenin arkasında sönen ince çizgi' },
        ] },
        { type: 'row', fields: [
          { type: 'toggle', path: 'effects.tilt', label: '3B kart eğimi & ışık', states: ['Açık', 'Kapalı'], hint: 'Kartlar fareye doğru eğilir, üzerinde ışık gezer' },
          { type: 'toggle', path: 'effects.magnetic', label: 'Mıknatıslı butonlar', states: ['Açık', 'Kapalı'], hint: 'Butonlar fareye doğru hafifçe çekilir' },
        ] },
        { type: 'toggle', path: 'effects.circuit', label: 'Devre animasyonu', states: ['Açık', 'Kapalı'], hint: 'Koyu bölümlerde fareyi takip eden devre yolu ışıması' },
      ] },
    { id: 'menu', title: 'Menü & Üst Bar', anchor: 'top', icon: '<path d="M4 6h16M4 12h16M4 18h10"/>',
      desc: 'Üst menüdeki bağlantılar, sağdaki buton ve sayfanın en üstündeki bilgi şeridi.',
      fields: [
        { type: 'text', path: 'site.topbarNote', label: 'Üst bilgi şeridi metni', hint: 'Boş bırakılırsa yalnızca telefon ve e-posta görünür' },
        { type: 'row', fields: [
          { type: 'text', path: 'header.ctaLabel', label: 'Menü butonu metni' },
          { type: 'link', path: 'header.ctaHref', label: 'Menü butonu bağlantısı' },
        ] },
        { type: 'list', path: 'nav', label: 'Menü bağlantıları', titleKey: 'label', compact: true, newItem: { label: 'Yeni bağlantı', href: '#' },
          fields: [{ type: 'text', key: 'label', label: 'Metin' }, { type: 'link', key: 'href', label: 'Bağlantı' }] },
      ] },
    { id: 'seo', title: 'SEO & Paylaşım', icon: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
      desc: 'Google arama sonuçlarında ve sosyal medya paylaşımlarında görünen bilgiler.',
      fields: [
        { type: 'serp', always: true },
        { type: 'text', path: 'seo.title', label: 'Sayfa başlığı', max: 65, hint: 'İdeal uzunluk 50–60 karakter' },
        { type: 'textarea', path: 'seo.description', label: 'Açıklama', rows: 3, max: 160, hint: 'İdeal uzunluk 140–160 karakter' },
        { type: 'text', path: 'seo.keywords', label: 'Anahtar kelimeler', hint: 'Virgülle ayırın' },
      ] },

    { group: 'Ana Sayfa' },
    { id: 'hero', sec: 'hero', title: 'Giriş Slaytı', anchor: 'top', icon: '<rect x="3.5" y="4.5" width="17" height="15"/><path d="M7 9h6M7 12.5h9"/>',
      desc: 'Ziyaretçinin ilk gördüğü tam genişlikte slayt. Her slaytın arka planı görsel ya da video olabilir; slaytlar otomatik olarak sırayla geçer.',
      fields: [
        visible('hero'),
        { type: 'select', path: 'hero.interval', label: 'Slayt süresi', num: true, w: 'sm',
          options: [[5, '5 saniye'], [7, '7 saniye'], [9, '9 saniye'], [12, '12 saniye']] },
        { type: 'list', path: 'hero.slides', label: 'Slaytlar', titleKey: 'title', subKey: 'eyebrow',
          newItem: { media: 'image', image: '', video: '', focus: '', eyebrow: 'Yeni slayt', title: 'Başlık', titleAccent: '', text: '',
            primaryLabel: 'Teklif Alın', primaryHref: '#iletisim', secondaryLabel: '', secondaryHref: '' },
          fields: [
            { type: 'row', fields: [
              { type: 'select', key: 'media', label: 'Arka plan türü', options: [['image', 'Görsel'], ['video', 'Video']] },
              { type: 'focus', key: 'focus', label: 'Odak noktası', hint: 'Kırpılınca hangi kısım görünsün' },
            ] },
            { type: 'row', fields: [
              { type: 'image', key: 'image', label: 'Arka plan görseli', hint: 'Yatay, en az 1920×1080 px. Video seçiliyse video yüklenene kadar bu görsel gösterilir' },
              { type: 'image', key: 'video', label: 'Arka plan videosu', video: true, hint: 'MP4, en fazla 60 MB; 10–20 sn, sessiz, 1080p önerilir' },
            ] },
            { type: 'text', key: 'eyebrow', label: 'Üst etiket' },
            { type: 'row', fields: [
              { type: 'text', key: 'title', label: 'Başlık' },
              { type: 'text', key: 'titleAccent', label: 'Vurgulu başlık devamı', hint: 'Sarı renkte gösterilir' },
            ] },
            { type: 'textarea', key: 'text', label: 'Açıklama', rows: 3, max: 260 },
            { type: 'row', fields: [
              { type: 'text', key: 'primaryLabel', label: 'Ana buton metni' },
              { type: 'link', key: 'primaryHref', label: 'Ana buton bağlantısı' },
            ] },
            { type: 'row', fields: [
              { type: 'text', key: 'secondaryLabel', label: 'İkincil buton metni', hint: 'Boş bırakılırsa gizlenir' },
              { type: 'link', key: 'secondaryHref', label: 'İkincil buton bağlantısı' },
            ] },
          ] },
      ] },
    { id: 'stats', sec: 'stats', title: 'Rakamlar', anchor: 'kurumsal', icon: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
      desc: 'Giriş alanının altındaki sayaç şeridi. Rakamlar sayfa kaydırıldığında animasyonla sayılır.',
      fields: [
        visible('stats'),
        { type: 'list', path: 'stats.items', label: 'Rakamlar', titleKey: 'label', compact: true, newItem: { value: '100', suffix: '+', label: 'Yeni rakam' },
          fields: [
            { type: 'text', key: 'value', label: 'Değer', hint: 'Örn. 48.000 veya %99,6', w: 'sm', noT: true },
            { type: 'text', key: 'suffix', label: 'Ek', w: 'xs' },
            { type: 'text', key: 'label', label: 'Açıklama' },
          ] },
      ] },
    { id: 'about', sec: 'about', title: 'Kurumsal', anchor: 'kurumsal', icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
      desc: 'Firma tanıtım metni, görseller ve öne çıkan maddeler.',
      fields: [
        visible('about'), ...head('about', false),
        { type: 'textarea', path: 'about.text', label: 'Tanıtım metni', rows: 8, hint: 'Paragrafları boş bir satırla ayırın' },
        { type: 'row', fields: [
          { type: 'image', path: 'about.image', label: 'Ana görsel' },
          { type: 'image', path: 'about.image2', label: 'İkinci görsel', hint: 'Boş bırakılabilir' },
        ] },
        { type: 'row', fields: [
          { type: 'text', path: 'about.badgeValue', label: 'Rozet değeri', hint: 'Örn. 2026', noT: true },
          { type: 'text', path: 'about.badgeLabel', label: 'Rozet etiketi', hint: 'Örn. Kuruluş' },
        ] },
        { type: 'list', path: 'about.bullets', label: 'Öne çıkan maddeler', titleKey: 'text', compact: true, newItem: { text: 'Yeni madde' },
          fields: [{ type: 'text', key: 'text', label: 'Madde' }] },
      ] },
    { id: 'products', sec: 'products', title: 'Çözümler', anchor: 'cozumler', icon: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/><path d="M9 2.5v4M15 2.5v4M9 17.5v4M15 17.5v4M2.5 9h4M2.5 15h4M17.5 9h4M17.5 15h4"/>',
      desc: 'Çözüm kartları (Komponent, PCB, Numune PCB, Dizgi…). 4 kart tek sırada, diğer sayılarda 3’lü ızgarada gösterilir.',
      fields: [
        visible('products'), ...head('products'),
        { type: 'list', path: 'products.items', label: 'Kartlar', titleKey: 'title', subKey: 'code',
          newItem: { code: 'NEW', title: 'Yeni çözüm', text: '', image: '', tags: '' },
          fields: [
            { type: 'row', fields: [
              { type: 'text', key: 'title', label: 'Başlık' },
              { type: 'text', key: 'code', label: 'Kısa kod', hint: '3–4 harf, örn. SEM', mono: true },
            ] },
            { type: 'textarea', key: 'text', label: 'Açıklama', rows: 2 },
            { type: 'text', key: 'tags', label: 'Etiketler', hint: 'Virgülle ayırın: MCU, FPGA, Bellek' },
            { type: 'image', key: 'image', label: 'Görsel', hint: 'Yatay (3:2) görsel önerilir, örn. 1500×1000 px' },
            { type: 'focus', key: 'focus', label: 'Görsel odak noktası', hint: 'Görsel kutuya sığmazsa hangi kısmının görüneceğini seçin' },
          ] },
      ] },
    { id: 'services', sec: 'services', title: 'Neden Joules', anchor: 'hizmetler', icon: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
      desc: 'Koyu zeminli hizmetler bölümü.',
      fields: [
        visible('services'), ...head('services'),
        { type: 'list', path: 'services.items', label: 'Hizmetler', titleKey: 'title',
          newItem: { icon: 'chip', title: 'Yeni hizmet', text: '' },
          fields: [
            { type: 'row', fields: [
              { type: 'text', key: 'title', label: 'Hizmet adı' },
              { type: 'icon', key: 'icon', label: 'İkon' },
            ] },
            { type: 'textarea', key: 'text', label: 'Açıklama', rows: 3 },
          ] },
      ] },
    { id: 'sectors', sec: 'sectors', title: 'Sektörler', anchor: 'sektorler', icon: '<path d="M3 20h18M5 20V10l5 3V10l5 3V6l4 2v12"/>',
      fields: [
        visible('sectors'), ...head('sectors', false),
        { type: 'list', path: 'sectors.items', label: 'Sektörler', titleKey: 'title', compact: true, newItem: { title: 'Yeni sektör', text: '' },
          fields: [{ type: 'text', key: 'title', label: 'Sektör' }, { type: 'text', key: 'text', label: 'Kısa açıklama' }] },
      ] },
    { id: 'brands', sec: 'brands', title: 'Üreticiler', anchor: 'ureticiler', icon: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
      desc: 'Marka logoları. Logo yüklenmezse marka adı yazı olarak gösterilir. Bu liste giriş alanındaki kayan şeritte de kullanılır.',
      fields: [
        visible('brands'), ...head('brands'),
        { type: 'list', path: 'brands.items', label: 'Markalar', titleKey: 'name', grid: true, newItem: { name: 'Yeni marka', logo: '', url: '' },
          fields: [
            { type: 'text', key: 'name', label: 'Marka adı', noT: true },
            { type: 'image', key: 'logo', label: 'Logo', contain: true, small: true },
            { type: 'text', key: 'url', label: 'Web sitesi', hint: 'İsteğe bağlı', mono: true },
          ] },
      ] },
    { id: 'process', sec: 'process', title: 'Çalışma Şekli', anchor: 'surec', icon: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>',
      fields: [
        visible('process'), ...head('process', false),
        { type: 'list', path: 'process.items', label: 'Adımlar', titleKey: 'title', compact: true, newItem: { title: 'Yeni adım', text: '' },
          fields: [{ type: 'text', key: 'title', label: 'Adım', w: 'sm' }, { type: 'text', key: 'text', label: 'Açıklama' }] },
      ] },
    { id: 'quality', sec: 'quality', title: 'Kalite & Sertifikalar', anchor: 'kalite', icon: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z"/>',
      fields: [
        visible('quality'), ...head('quality'),
        { type: 'image', path: 'quality.image', label: 'Görsel' },
        { type: 'list', path: 'quality.items', label: 'Sertifikalar / standartlar', titleKey: 'title', compact: true, newItem: { title: 'ISO ____', text: '' },
          fields: [{ type: 'text', key: 'title', label: 'Sertifika', mono: true }, { type: 'text', key: 'text', label: 'Açıklama' }] },
      ] },
    { id: 'cta', sec: 'cta', title: 'Parça Sorgulama', anchor: 'iletisim', icon: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z"/>',
      desc: 'Sarı zeminli parça numarası sorgu alanı. Girilen parça numarası iletişim formuna otomatik aktarılır.',
      fields: [
        visible('cta'),
        { type: 'text', path: 'cta.title', label: 'Başlık' },
        { type: 'textarea', path: 'cta.text', label: 'Açıklama', rows: 2 },
        { type: 'text', path: 'cta.buttonLabel', label: 'Buton metni' },
      ] },
    { id: 'news', sec: 'news', title: 'Haberler / Blog', anchor: 'haberler', icon: '<path d="M5 4.5h11v15H6.5A1.5 1.5 0 0 1 5 18V4.5Z"/><path d="M16 8.5h3V18a1.5 1.5 0 0 1-3 0M8 8.5h5M8 12h5M8 15.5h3"/>',
      desc: 'Ana sayfada en yeni 3 yazı gösterilir; her yazının kendi sayfası olur (/haberler/…). 3’ten fazla yazı varsa “Tüm yazılar” butonu çıkar.',
      fields: [
        visible('news'), ...head('news'),
        { type: 'list', path: 'news.items', label: 'Yazılar', titleKey: 'title', subKey: 'date',
          newItem: { slug: '', date: new Date().toISOString().slice(0, 10), title: 'Yeni yazı', image: '', summary: '', body: '' },
          fields: [
            { type: 'text', key: 'title', label: 'Başlık', max: 90 },
            { type: 'row', fields: [
              { type: 'text', key: 'date', label: 'Tarih', inputType: 'date', w: 'sm' },
              { type: 'text', key: 'slug', label: 'Adres (isteğe bağlı)', mono: true, hint: 'Boş bırakılırsa başlıktan üretilir. Örn. pcb-dizgi-rehberi' },
            ] },
            { type: 'image', key: 'image', label: 'Kapak görseli', hint: 'Yatay (16:10) görsel önerilir' },
            { type: 'textarea', key: 'summary', label: 'Özet', rows: 2, max: 220, hint: 'Kartta ve Google sonuçlarında görünür' },
            { type: 'textarea', key: 'body', label: 'Yazı metni', rows: 12, hint: 'Paragrafları boş bir satırla ayırın' },
          ] },
      ] },
    { id: 'contact', sec: 'contact', title: 'İletişim Bölümü', anchor: 'iletisim', icon: '<path d="M3.5 6.5h17v11h-17z"/><path d="m3.5 6.5 8.5 7 8.5-7"/>',
      desc: 'İletişim bilgileri “Firma Bilgileri” sayfasından gelir. Formdan gönderilen mesajlar “Gelen Mesajlar” bölümüne düşer.',
      fields: [
        visible('contact'), ...head('contact'),
        { type: 'list', path: 'contact.subjects', label: 'Form konu seçenekleri', titleKey: 'text', compact: true, newItem: { text: 'Yeni konu' },
          fields: [{ type: 'text', key: 'text', label: 'Konu' }] },
        { type: 'textarea', path: 'contact.successMessage', label: 'Gönderim sonrası teşekkür mesajı', rows: 2 },
      ] },

    { group: 'Alt Bilgi' },
    { id: 'footer', title: 'Footer', anchor: 'footer', icon: '<rect x="3.5" y="4.5" width="17" height="15"/><path d="M3.5 15h17"/>',
      fields: [
        { type: 'textarea', path: 'footer.text', label: 'Kısa tanıtım', rows: 2 },
        { type: 'text', path: 'footer.copyright', label: 'Telif satırı' },
        { type: 'list', path: 'footer.social', label: 'Sosyal medya', titleKey: 'platform', compact: true, newItem: { platform: 'Platform', url: 'https://' },
          fields: [{ type: 'text', key: 'platform', label: 'Platform', w: 'sm', noT: true }, { type: 'text', key: 'url', label: 'Adres', mono: true }] },
        { type: 'list', path: 'footer.legal', label: 'Yasal bağlantılar', titleKey: 'label', compact: true, newItem: { label: 'Yeni bağlantı', href: '#' },
          fields: [{ type: 'text', key: 'label', label: 'Metin' }, { type: 'text', key: 'href', label: 'Bağlantı', mono: true }] },
      ] },

    { group: 'Yönetim' },
    { id: 'languages', title: 'Diller & Çeviri', icon: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.3 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.3-3.8-8.5S9.4 5.9 12 3.5Z"/>', custom: renderLanguages, noPreview: true, anyLang: true },
    { id: 'messages', title: 'Gelen Mesajlar', icon: '<path d="M4 5h16v11H8l-4 4z"/>', custom: renderMessages, noPreview: true },
    { id: 'media', title: 'Medya Kütüphanesi', icon: '<rect x="3.5" y="4.5" width="17" height="15"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>', custom: renderMedia, noPreview: true },
    { id: 'account', title: 'Hesap & Güvenlik', icon: '<rect x="5" y="10.5" width="14" height="10"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>', custom: renderAccount, noPreview: true },
  ];
  const pageById = Object.fromEntries(PAGES.filter((p) => p.id).map((p) => [p.id, p]));
  const LINK_TARGETS = [['#top', 'Sayfa başı'], ['#kurumsal', 'Kurumsal'], ['#cozumler', 'Çözümler'], ['#hizmetler', 'Neden Joules'], ['#surec', 'Çalışma Şekli'], ['#sektorler', 'Sektörler'], ['#kalite', 'Kalite'], ['#ureticiler', 'Üreticiler'], ['#haberler', 'Haberler'], ['#iletisim', 'İletişim'], ['/haberler', 'Tüm yazılar sayfası']];
  const PRESETS = [
    { name: 'Joules (logo)', primary: '#151A4E', accent: '#FFB000', background: '#F4F2ED', surface: '#FFFFFF', ink: '#0D1033' },
    { name: 'Soğuk gri', primary: '#151A4E', accent: '#FFB000', background: '#EEF0F3', surface: '#FFFFFF', ink: '#10131F' },
    { name: 'Saf beyaz', primary: '#1A2160', accent: '#FFAA00', background: '#FFFFFF', surface: '#F6F6F4', ink: '#0B0E26' },
    { name: 'Gece', primary: '#0F1338', accent: '#FFB81C', background: '#ECEAE4', surface: '#F9F8F5', ink: '#090B22' },
  ];

  /* ---------------- state ---------------- */
  let content = null, saved = '', current = 'dashboard', unread = 0, lang = 'tr';
  const openCards = new Map(); // list path -> Set of open indexes

  const isDirty = () => JSON.stringify(content) !== saved;
  function changed() {
    const d = isDirty();
    $('#dirty').hidden = !d;
    $('#saveBtn').disabled = !d;
    schedulePreview();
  }

  /* ---------------- field renderers ---------------- */
  function renderFields(fields, obj, ctx) {
    return h('div', { class: 'fields' }, fields.map((f) => renderField(f, obj, ctx)).filter(Boolean));
  }
  function bindKey(f) { return f.key || f.path; }
  function read(obj, f) { return f.key ? obj[f.key] : getPath(obj, f.path); }
  function write(obj, f, v) { if (f.key) obj[f.key] = v; else setPath(obj, f.path, v); changed(); }

  function wrap(f, control, extra) {
    return h('label', { class: 'f' + (f.w ? ' w-' + f.w : '') },
      h('span', { class: 'f-label' }, f.label, extra || null),
      control,
      f.hint ? h('small', { class: 'f-hint' }, f.hint) : null);
  }

  /* yabanci dil modunda yalnizca cevrilebilir metinler (ve onlari iceren listeler) gosterilir */
  function hasT(fields) { return fields.some((x) => (x.type === 'row' || x.type === 'list' ? hasT(x.fields) : translatable(x))); }
  function renderField(f, obj, ctx) {
    if (lang !== 'tr' && !f.always) {
      if (f.type === 'row') { const kids = f.fields.map((x) => renderField(x, obj, ctx)).filter(Boolean); return kids.length ? h('div', { class: 'f-row' }, kids) : null; }
      if (f.type === 'list') { if (!hasT(f.fields)) return null; }
      else if (!translatable(f)) return null;
    }
    if (translatable(f)) return textField(f, obj, ctx);
    switch (f.type) {
      case 'heading':
        return h('div', { class: 'f-heading' }, h('h3', {}, f.label), f.hint ? h('p', {}, f.hint) : null);
      case 'row':
        return h('div', { class: 'f-row' }, f.fields.map((x) => renderField(x, obj, ctx)));
      case 'text': case 'textarea': {
        const val = trOf(read(obj, f));
        const counter = f.max ? h('em', { class: 'count' }) : null;
        const upd = (v) => { if (counter) { counter.textContent = `${v.length}/${f.max}`; counter.classList.toggle('over', v.length > f.max); } };
        const input = f.type === 'textarea'
          ? h('textarea', { rows: f.rows || 3, class: f.mono ? 'mono' : null })
          : h('input', { type: f.inputType || 'text', class: f.mono ? 'mono' : null });
        input.value = val; upd(val);
        input.addEventListener('input', () => { write(obj, f, input.value); upd(input.value); ctx && ctx.onInput && ctx.onInput(); });
        return wrap(f, input, counter);
      }
      case 'link': {
        const val = read(obj, f) ?? '';
        const input = h('input', { type: 'text', class: 'mono', list: 'linkTargets' });
        input.value = val;
        input.addEventListener('input', () => write(obj, f, input.value));
        const sel = h('select', { class: 'link-pick', title: 'Sayfa bölümü seç', onchange: () => { if (sel.value) { input.value = sel.value; write(obj, f, sel.value); sel.value = ''; } } },
          h('option', { value: '' }, 'Bölüm ▾'), LINK_TARGETS.map(([v, l]) => h('option', { value: v }, l)));
        return wrap({ ...f, hint: f.hint || 'Bölüm seçin ya da tam adres yazın (https://…)' }, h('div', { class: 'link-field' }, input, sel));
      }
      case 'color': {
        const val = read(obj, f) || '#000000';
        const text = h('input', { type: 'text', class: 'mono', maxLength: 7, value: val });
        const pick = h('input', { type: 'color', value: val });
        pick.addEventListener('input', () => { text.value = pick.value.toUpperCase(); write(obj, f, text.value); });
        text.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(text.value)) { pick.value = text.value; write(obj, f, text.value); } });
        return wrap(f, h('div', { class: 'color-field' }, h('span', { class: 'swatch' }, pick), text));
      }
      case 'toggle': {
        const on = read(obj, f) !== false;
        const cb = h('input', { type: 'checkbox', checked: on });
        const [yes, no] = f.states || ['Yayında', 'Gizli'];
        const lab = h('span', { class: 'sw-text' }, on ? yes : no);
        cb.addEventListener('change', () => { write(obj, f, cb.checked); lab.textContent = cb.checked ? yes : no; box.classList.toggle('off', !cb.checked); buildNav(); });
        const box = h('label', { class: 'f-toggle' + (on ? '' : ' off') }, h('span', { class: 'sw' }, cb, h('i')), h('span', {}, h('b', {}, f.label), lab, f.hint ? h('small', { class: 'f-hint', style: 'display:block;margin-top:4px' }, f.hint) : null));
        return box;
      }
      case 'icon': {
        const val = read(obj, f) || 'chip';
        const prev = h('span', { class: 'icon-prev', html: svg(ICON_PATHS[val] || '') });
        const sel = h('select', { onchange: () => { write(obj, f, sel.value); prev.innerHTML = svg(ICON_PATHS[sel.value] || ''); } },
          ICON_OPTS.map(([v, l]) => h('option', { value: v, selected: v === val }, l)));
        return wrap(f, h('div', { class: 'icon-field' }, prev, sel));
      }
      case 'focus': {
        const opts = [['', 'Orta'], ['top', 'Üst'], ['bottom', 'Alt'], ['left', 'Sol'], ['right', 'Sağ']];
        const val = read(obj, f) || '';
        const seg = h('div', { class: 'seg focus-seg' }, opts.map(([v, l]) => h('button', { type: 'button', class: v === val ? 'on' : '', onclick: (e) => {
          write(obj, f, v);
          [...seg.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget));
        } }, l)));
        return h('div', { class: 'f' }, h('span', { class: 'f-label' }, f.label), seg, f.hint ? h('small', { class: 'f-hint' }, f.hint) : null);
      }
      case 'select': {
        const val = read(obj, f);
        const sel = h('select', { onchange: () => write(obj, f, f.num ? Number(sel.value) : sel.value) },
          f.options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val ?? f.options[0][0]) }, l)));
        return wrap(f, sel);
      }
      case 'image': return imageField(f, obj);
      case 'list': return listField(f, obj);
      case 'presets': return h('div', { class: 'presets' }, h('p', { class: 'f-label' }, 'Hazır paletler'),
        h('div', { class: 'preset-row' }, PRESETS.map((p) => h('button', { type: 'button', class: 'preset', onclick: () => { Object.assign(content.theme, p); delete content.theme.name; renderPage(); changed(); } },
          h('span', { class: 'chips' }, ['primary', 'accent', 'background', 'ink'].map((k) => h('i', { style: `background:${p[k]}` }))), p.name))));
      case 'serp': {
        /* (yabanci dilde de gosterilir) */
        const box = h('div', { class: 'serp' });
        const draw = () => { box.innerHTML = `<p class="serp-url">${esc(location.host)} › ${lang === 'tr' ? '' : lang}</p><p class="serp-title">${esc(shown(content.seo.title, lang))}</p><p class="serp-desc">${esc(shown(content.seo.description, lang))}</p>`; };
        draw(); document.addEventListener('input', draw);
        return h('div', { class: 'f' }, h('span', { class: 'f-label' }, 'Google görünümü'), box);
      }
    }
    return h('div');
  }

  /* cevrilebilir metin: Turkce modda .tr, yabanci dilde o dilin degeri duzenlenir */
  function setLangValue(obj, f, l, v) {
    const cur = read(obj, f);
    if (l === 'tr') { if (isT(cur)) { cur.tr = v; changed(); } else write(obj, f, v); return; }
    const o = isT(cur) ? cur : { tr: cur ?? '' };
    o[l] = v;
    write(obj, f, o);
  }
  function textField(f, obj, ctx) {
    const src = trOf(read(obj, f));
    const val = inLang(read(obj, f), lang);
    const counter = f.max ? h('em', { class: 'count' }) : null;
    const upd = (v) => { if (counter) { counter.textContent = `${v.length}/${f.max}`; counter.classList.toggle('over', v.length > f.max); } };
    const input = f.type === 'textarea'
      ? h('textarea', { rows: f.rows || 3 })
      : h('input', { type: f.inputType || 'text' });
    input.value = val; upd(val);
    const foreign = lang !== 'tr';
    if (foreign) { input.placeholder = src; input.lang = lang === 'zh' ? 'zh-Hans' : 'en'; }
    const onIn = () => { setLangValue(obj, f, lang, input.value); upd(input.value); box.classList.toggle('t-missing', foreign && Boolean(src.trim()) && !input.value.trim()); ctx && ctx.onInput && ctx.onInput(); };
    input.addEventListener('input', onIn);
    let btn = null;
    if (foreign && src.trim()) {
      btn = h('button', { type: 'button', class: 't-btn', title: 'Türkçe metni ' + LANG_NAME[lang] + 'ye çevir', onclick: async (e) => {
        e.preventDefault();
        btn.disabled = true; btn.textContent = 'Çevriliyor…';
        try { const r = await api('/api/admin/translate', { method: 'POST', body: JSON.stringify({ target: lang, texts: [src] }) }); input.value = r.texts[0] || ''; onIn(); }
        catch (er) { toast(er.message, 'err'); }
        btn.disabled = false; btn.textContent = '↻ Türkçeden çevir';
      } }, '↻ Türkçeden çevir');
    }
    const extra = h('span', { class: 't-extra' }, counter, btn);
    const hint = foreign
      ? h('small', { class: 'f-hint t-src' }, h('b', {}, 'TR '), src ? (src.length > 180 ? src.slice(0, 180) + '…' : src) : '— (Türkçe metin boş)')
      : (f.hint ? h('small', { class: 'f-hint' }, f.hint) : null);
    const box = h('label', { class: 'f' + (f.w ? ' w-' + f.w : '') + (foreign && src.trim() && !val.trim() ? ' t-missing' : '') },
      h('span', { class: 'f-label' }, f.label, extra), input, hint);
    return box;
  }

  /* bir alan agacindaki cevrilebilir metinleri topla */
  function collect(fields, obj, out = []) {
    fields.forEach((f) => {
      if (f.type === 'row') collect(f.fields, obj, out);
      else if (f.type === 'list') { const arr = read(obj, f); if (Array.isArray(arr)) arr.forEach((it) => collect(f.fields, it, out)); }
      else if (translatable(f)) out.push({ obj, f });
    });
    return out;
  }
  const allEntries = () => PAGES.filter((p) => p.fields).flatMap((p) => collect(p.fields, content));
  const missingIn = (entries, l) => entries.filter(({ obj, f }) => { const v = read(obj, f); return trOf(v).trim() && !inLang(v, l).trim(); });
  async function translateEntries(entries, l, onStep) {
    const todo = missingIn(entries, l);
    let done = 0;
    for (let i = 0; i < todo.length; i += 40) {
      const part = todo.slice(i, i + 40);
      const r = await api('/api/admin/translate', { method: 'POST', body: JSON.stringify({ target: l, texts: part.map(({ obj, f }) => trOf(read(obj, f))) }) });
      part.forEach(({ obj, f }, k) => { if (r.texts[k]) setLangValue(obj, f, l, r.texts[k]); });
      done += part.length; onStep && onStep(done, todo.length);
    }
    return done;
  }

  function imageField(f, obj) {
    const img = f.video ? h('video', { muted: true, loop: true, playsInline: true, autoplay: true }) : h('img', { alt: '' });
    const urlIn = h('input', { type: 'text', class: 'mono', placeholder: '/uploads/… veya https://…' });
    const thumb = h('div', { class: 'thumb' + (f.contain ? ' contain' : '') + (f.dark ? ' dark' : '') + (f.small ? ' small' : '') }, img, h('span', { class: 'empty' }, f.video ? 'Video yok' : 'Görsel yok'));
    const set = (v, silent) => {
      urlIn.value = v || '';
      if (v) img.src = v; else img.removeAttribute('src');
      thumb.classList.toggle('has', Boolean(v));
      if (!silent) write(obj, f, v || '');
    };
    set(read(obj, f), true);
    urlIn.addEventListener('change', () => set(urlIn.value.trim()));
    const file = h('input', { type: 'file', accept: f.video ? 'video/mp4,video/webm' : 'image/*', hidden: true });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      thumb.classList.add('loading');
      try { const r = await uploadFile(file.files[0]); set(r.url); toast(f.video ? 'Video yüklendi' : 'Görsel yüklendi'); } catch (e) { toast(e.message, 'err'); }
      thumb.classList.remove('loading'); file.value = '';
    });
    thumb.addEventListener('dragover', (e) => { e.preventDefault(); thumb.classList.add('drag'); });
    thumb.addEventListener('dragleave', () => thumb.classList.remove('drag'));
    thumb.addEventListener('drop', async (e) => {
      e.preventDefault(); thumb.classList.remove('drag');
      const fl = e.dataTransfer.files[0]; if (!fl) return;
      thumb.classList.add('loading');
      try { const r = await uploadFile(fl); set(r.url); toast('Görsel yüklendi'); } catch (er) { toast(er.message, 'err'); }
      thumb.classList.remove('loading');
    });
    return h('div', { class: 'f img-f' },
      h('span', { class: 'f-label' }, f.label),
      h('div', { class: 'img-field' }, thumb,
        h('div', { class: 'img-side' },
          h('div', { class: 'btns' },
            h('button', { type: 'button', class: 'b b-sm b-primary', onclick: () => file.click() }, 'Yükle'),
            h('button', { type: 'button', class: 'b b-sm b-ghost', onclick: () => openMedia(set, f.video ? 'video' : 'image') }, 'Kütüphaneden'),
            h('button', { type: 'button', class: 'b b-sm b-ghost danger', onclick: () => set('') }, 'Kaldır')),
          urlIn,
          h('small', { class: 'f-hint' }, (f.hint ? f.hint + ' · ' : '') + 'Sürükle-bırak desteklenir'),
          file)));
  }

  function listField(f, obj) {
    let arr = read(obj, f);
    if (!Array.isArray(arr)) { arr = []; if (f.key) obj[f.key] = arr; else setPath(obj, f.path, arr); }
    const id = bindKey(f);
    if (!openCards.has(id)) openCards.set(id, new Set());
    const open = openCards.get(id);
    const box = h('div', { class: 'list' + (f.compact ? ' compact' : '') + (f.grid ? ' grid' : '') });
    const count = h('span', { class: 'list-count' });

    const draw = () => {
      box.innerHTML = '';
      count.textContent = arr.length + ' öğe';
      arr.forEach((item, i) => {
        const titleText = () => shown(item[f.titleKey], lang) || 'Adsız';
        const title = h('span', { class: 'li-title' }, titleText());
        const move = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; open.clear(); changed(); draw(); };
        const tools = lang !== 'tr' ? h('span', { class: 'li-tools' }) : h('span', { class: 'li-tools' },
          h('button', { type: 'button', title: 'Yukarı taşı', disabled: i === 0, onclick: (e) => { e.stopPropagation(); move(-1); }, html: svg('<path d="m6 15 6-6 6 6"/>') }),
          h('button', { type: 'button', title: 'Aşağı taşı', disabled: i === arr.length - 1, onclick: (e) => { e.stopPropagation(); move(1); }, html: svg('<path d="m6 9 6 6 6-6"/>') }),
          h('button', { type: 'button', title: 'Çoğalt', onclick: (e) => { e.stopPropagation(); arr.splice(i + 1, 0, clone(item)); open.clear(); open.add(i + 1); changed(); draw(); }, html: svg('<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>') }),
          h('button', { type: 'button', title: 'Sil', class: 'del', onclick: (e) => { e.stopPropagation(); if (confirm(`"${titleText()}" silinsin mi?`)) { arr.splice(i, 1); open.clear(); changed(); draw(); } }, html: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>') }));

        if (f.compact) {
          box.append(h('div', { class: 'li li-compact' }, h('span', { class: 'li-n' }, String(i + 1).padStart(2, '0')),
            h('div', { class: 'li-inline' }, f.fields.map((x) => renderField(x, item)).filter(Boolean)), tools));
          return;
        }
        const isOpen = open.has(i);
        const body = h('div', { class: 'li-body' }, renderFields(f.fields, item, { onInput: () => { title.textContent = titleText(); } }));
        body.hidden = !isOpen;
        const thumbKey = f.fields.flatMap((x) => (x.type === 'row' ? x.fields : [x])).find((x) => x.type === 'image');
        const th = thumbKey && item[thumbKey.key] ? h('img', { class: 'li-thumb', src: item[thumbKey.key], alt: '' }) : h('span', { class: 'li-thumb ph' });
        const card = h('div', { class: 'li' + (isOpen ? ' open' : '') },
          h('div', { class: 'li-head', onclick: () => { const o = body.hidden; body.hidden = !o; card.classList.toggle('open', o); o ? open.add(i) : open.delete(i); } },
            h('span', { class: 'li-n' }, String(i + 1).padStart(2, '0')), th,
            h('span', { class: 'li-name' }, title, f.subKey && item[f.subKey] ? h('small', {}, shown(item[f.subKey], lang)) : null),
            tools, h('span', { class: 'chev', html: svg('<path d="m6 9 6 6 6-6"/>') })),
          body);
        box.append(card);
      });
    };
    draw();
    return h('div', { class: 'f list-f' },
      h('div', { class: 'list-head' }, h('span', { class: 'f-label' }, f.label), count),
      box,
      lang !== 'tr' ? null : h('button', { type: 'button', class: 'b b-dashed', onclick: () => { arr.push(clone(f.newItem || {})); open.add(arr.length - 1); changed(); draw(); } }, '+ Yeni ekle'));
  }

  async function uploadFile(file) {
    const fd = new FormData(); fd.append('file', file);
    return api('/api/admin/upload', { method: 'POST', body: fd });
  }

  /* ---------------- media picker ---------------- */
  let pickCb = null;
  const isVideo = (u) => /\.(mp4|webm)$/i.test(u || '');
  async function openMedia(cb, kind) {
    pickCb = cb;
    const dlg = $('#mediaModal'); dlg.showModal();
    await fillMediaGrid($('#modalGrid'), true, kind);
  }
  async function fillMediaGrid(grid, pickMode, kind) {
    grid.innerHTML = '<p class="muted pad">Yükleniyor…</p>';
    let files = await api('/api/admin/media');
    if (kind) files = files.filter((m) => isVideo(m.name) === (kind === 'video'));
    grid.innerHTML = '';
    if (!files.length) grid.append(h('p', { class: 'muted pad' }, kind === 'video' ? 'Henüz video yok.' : 'Henüz dosya yok.'));
    files.forEach((m) => {
      const card = h('figure', { class: 'mcard' },
        h('div', { class: 'mimg' }, isVideo(m.name)
          ? h('video', { src: m.url, muted: true, preload: 'metadata', playsInline: true })
          : h('img', { src: m.url, alt: '', loading: 'lazy' })),
        h('figcaption', {}, h('span', { class: 'mname', title: m.name }, m.name), h('small', {}, (m.size / 1024).toFixed(0) + ' KB')));
      if (pickMode) card.addEventListener('click', () => { pickCb && pickCb(m.url); $('#mediaModal').close(); });
      else card.append(h('div', { class: 'mtools' },
        h('button', { class: 'b b-sm b-ghost', onclick: () => { navigator.clipboard.writeText(m.url); toast('Adres kopyalandı'); } }, 'Adresi kopyala'),
        h('button', { class: 'b b-sm b-ghost danger', onclick: async () => {
          if (!confirm(m.name + ' silinsin mi?')) return;
          try { await api('/api/admin/media/' + encodeURIComponent(m.name), { method: 'DELETE' }); card.remove(); toast('Görsel silindi'); } catch (e) { toast(e.message, 'err'); }
        } }, 'Sil')));
      grid.append(card);
    });
  }
  $('#mediaModal [data-close]').addEventListener('click', () => $('#mediaModal').close());
  $('#modalUpload').addEventListener('change', async (e) => {
    const fl = e.target.files[0]; if (!fl) return;
    try { const r = await uploadFile(fl); toast('Görsel yüklendi'); pickCb && pickCb(r.url); $('#mediaModal').close(); } catch (er) { toast(er.message, 'err'); }
    e.target.value = '';
  });

  /* ---------------- custom pages ---------------- */
  function renderDashboard(root) {
    const secs = PAGES.filter((p) => p.sec);
    const visibleCount = secs.filter((p) => content[p.sec] && content[p.sec].visible !== false).length;
    const stat = (n, l, go) => h('button', { class: 'kpi', onclick: go ? () => (location.hash = '#/' + go) : null }, h('strong', {}, String(n)), h('span', {}, l));
    root.append(
      h('div', { class: 'welcome' },
        h('div', {}, h('p', { class: 'mono muted' }, new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
          h('h2', {}, 'Hoş geldiniz.'),
          h('p', { class: 'muted' }, 'Sol menüden düzenlemek istediğiniz bölümü seçin. Değişiklikler “Kaydet” butonuna basılana kadar yayına alınmaz; sağ üstteki önizleme ile kontrol edebilirsiniz.'))),
      h('div', { class: 'kpis' },
        stat(unread, 'Okunmamış mesaj', 'messages'),
        stat(visibleCount + '/' + secs.length, 'Yayında olan bölüm'),
        stat((content.products.items || []).length, 'Çözüm kartı', 'products'),
        stat((content.brands.items || []).length, 'Üretici', 'brands')),
      h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h3', {}, 'Ana sayfa bölümleri'), h('p', { class: 'muted' }, 'Görünürlüğü buradan hızlıca açıp kapatabilirsiniz.')),
        h('ul', { class: 'sec-table' }, secs.map((p, i) => {
          const on = content[p.sec].visible !== false;
          const cb = h('input', { type: 'checkbox', checked: on, onchange: () => { content[p.sec].visible = cb.checked; row.classList.toggle('off', !cb.checked); st.textContent = cb.checked ? 'Yayında' : 'Gizli'; changed(); buildNav(); } });
          const st = h('span', { class: 'st' }, on ? 'Yayında' : 'Gizli');
          const row = h('li', { class: on ? '' : 'off' },
            h('span', { class: 'li-n' }, String(i + 1).padStart(2, '0')),
            h('a', { href: '#/' + p.id }, p.title),
            st, h('label', { class: 'sw' }, cb, h('i')));
          return row;
        }))));
  }

  async function renderMessages(root) {
    const wrapEl = h('div', { class: 'card msgs' }, h('p', { class: 'muted pad' }, 'Yükleniyor…'));
    root.append(wrapEl);
    let list = [];
    try { list = await api('/api/admin/messages'); } catch (e) { wrapEl.innerHTML = ''; wrapEl.append(h('p', { class: 'pad' }, e.message)); return; }
    const draw = () => {
      wrapEl.innerHTML = '';
      unread = list.filter((m) => !m.read).length; buildNav();
      if (!list.length) { wrapEl.append(h('div', { class: 'empty-state' }, h('h3', {}, 'Henüz mesaj yok'), h('p', { class: 'muted' }, 'Sitedeki iletişim formundan gönderilen talepler burada listelenir.'))); return; }
      list.forEach((m) => {
        const d = new Date(m.createdAt);
        const body = h('div', { class: 'msg-body', hidden: true },
          h('dl', { class: 'msg-meta' },
            h('div', {}, h('dt', {}, 'E-posta'), h('dd', {}, h('a', { href: 'mailto:' + m.email }, m.email))),
            m.phone ? h('div', {}, h('dt', {}, 'Telefon'), h('dd', {}, h('a', { href: 'tel:' + m.phone }, m.phone))) : null,
            m.company ? h('div', {}, h('dt', {}, 'Firma'), h('dd', {}, m.company)) : null,
            h('div', {}, h('dt', {}, 'Konu'), h('dd', {}, m.subject || '—'))),
          h('p', { class: 'msg-text' }, m.message),
          h('div', { class: 'msg-actions' },
            h('a', { class: 'b b-sm b-primary', href: `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Talebiniz'))}` }, 'E-posta ile yanıtla'),
            h('button', { class: 'b b-sm b-ghost', onclick: async (e) => { e.stopPropagation(); m.read = !m.read; await api('/api/admin/messages/' + m.id, { method: 'PATCH', body: JSON.stringify({ read: m.read }) }); draw(); } }, m.read ? 'Okunmadı yap' : 'Okundu yap'),
            h('button', { class: 'b b-sm b-ghost danger', onclick: async (e) => { e.stopPropagation(); if (!confirm('Mesaj silinsin mi?')) return; await api('/api/admin/messages/' + m.id, { method: 'DELETE' }); list = list.filter((x) => x !== m); draw(); toast('Mesaj silindi'); } }, 'Sil')));
        const row = h('article', { class: 'msg' + (m.read ? '' : ' unread') },
          h('div', { class: 'msg-head', onclick: async () => {
            body.hidden = !body.hidden; row.classList.toggle('open', !body.hidden);
            if (!m.read) { m.read = true; row.classList.remove('unread'); api('/api/admin/messages/' + m.id, { method: 'PATCH', body: JSON.stringify({ read: true }) }); unread = list.filter((x) => !x.read).length; buildNav(); }
          } },
            h('i', { class: 'dot' }),
            h('div', { class: 'msg-who' }, h('strong', {}, m.name), h('span', {}, m.company || m.email)),
            h('span', { class: 'msg-subj' }, m.lang && m.lang !== 'tr' ? h('b', { class: 'lang-tag' }, LANG_SHORT[m.lang] || m.lang) : null, m.subject),
            h('p', { class: 'msg-snip' }, m.message.slice(0, 90)),
            h('time', {}, d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }) + ' · ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }))),
          body);
        wrapEl.append(row);
      });
    };
    draw();
  }

  function renderMedia(root) {
    const grid = h('div', { class: 'media-grid' });
    const file = h('input', { type: 'file', accept: 'image/*,video/mp4,video/webm', multiple: true, hidden: true, onchange: async () => {
      for (const fl of file.files) { try { await uploadFile(fl); } catch (e) { toast(e.message, 'err'); } }
      file.value = ''; toast('Yükleme tamamlandı'); fillMediaGrid(grid, false);
    } });
    const drop = h('div', { class: 'dropzone', onclick: () => file.click() },
      h('span', { html: svg('<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>') }),
      h('strong', {}, 'Görsel veya video yüklemek için tıklayın ya da sürükleyip bırakın'),
      h('small', {}, 'JPG, PNG, WEBP, AVIF, GIF · en fazla 8 MB  |  MP4, WEBM video · en fazla 60 MB'), file);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', async (e) => {
      e.preventDefault(); drop.classList.remove('drag');
      for (const fl of e.dataTransfer.files) { try { await uploadFile(fl); } catch (er) { toast(er.message, 'err'); } }
      toast('Yükleme tamamlandı'); fillMediaGrid(grid, false);
    });
    root.append(drop, grid);
    fillMediaGrid(grid, false);
  }

  async function renderLanguages(root) {
    if (!content.languages) content.languages = {};
    const all = allEntries();
    /* 1) yayindaki diller + ilerleme */
    const rows = ['en', 'zh'].map((l) => {
      const total = all.filter(({ obj, f }) => trOf(read(obj, f)).trim()).length;
      const miss = missingIn(all, l).length;
      const pct = total ? Math.round(((total - miss) / total) * 100) : 100;
      const cb = h('input', { type: 'checkbox', checked: content.languages[l] !== false, onchange: () => { content.languages[l] = cb.checked; st.textContent = cb.checked ? 'Yayında' : 'Gizli'; changed(); } });
      const st = h('span', { class: 'st' }, cb.checked ? 'Yayında' : 'Gizli');
      const prog = h('div', { class: 'lp-bar' }, h('i', { style: 'width:' + pct + '%' }));
      const btn = miss ? h('button', { type: 'button', class: 'b b-sm b-primary', onclick: async () => {
        btn.disabled = true;
        try {
          const n = await translateEntries(all, l, (d, t) => { btn.textContent = `Çevriliyor… ${d}/${t}`; });
          toast(`${n} alan ${LANG_NAME[l]}ye çevrildi. Kontrol edip kaydedin.`); renderPage();
        } catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Eksikleri Türkçeden çevir'; }
      } }, 'Eksikleri Türkçeden çevir') : null;
      return h('li', { class: 'lp-row' },
        h('span', { class: 'lp-flag' }, LANG_SHORT[l]),
        h('div', { class: 'lp-main' }, h('strong', {}, LANG_NAME[l], h('small', { class: 'muted' }, ' · /' + l + '/')), prog,
          h('small', { class: 'muted' }, miss ? `${total - miss}/${total} alan çevrildi · ${miss} eksik` : `Tüm metinler çevrildi (${total} alan) ✓`)),
        h('div', { class: 'lp-act' }, btn, h('button', { type: 'button', class: 'b b-sm b-ghost', onclick: () => { setLang(l); location.hash = '#/hero'; } }, 'Düzenle')),
        h('label', { class: 'lp-pub' }, st, h('span', { class: 'sw' }, cb, h('i'))));
    });
    root.append(h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', {}, 'Site dilleri'), h('p', { class: 'muted' }, 'Türkçe ana dildir. Kapalı bir dil sitedeki dil seçicide görünmez. Değişiklikler "Kaydet" ile yayına alınır.')),
      h('ul', { class: 'lp-list' }, rows),
      h('p', { class: 'muted small-note' }, 'İpucu: Bir dilin metinlerini düzenlemek için sağ üstteki TR / EN / 中文 seçicisini kullanın. Boş bırakılan alanlarda sitede Türkçe metin gösterilir.')));

    /* 2) ceviri servisi */
    const card = h('div', { class: 'card' }, h('p', { class: 'muted pad' }, 'Yükleniyor…'));
    root.append(card);
    let st;
    try { st = await api('/api/admin/translate/status'); } catch (e) { card.innerHTML = ''; card.append(h('p', { class: 'pad' }, e.message)); return; }
    card.innerHTML = '';
    const sel = h('select', { disabled: st.source === 'env' }, st.providers.map((p) => h('option', { value: p.id, selected: p.id === st.provider }, p.name)));
    const key = h('input', { type: 'password', class: 'mono', placeholder: st.configured ? 'Kayıtlı: ' + st.masked : 'API anahtarını yapıştırın', autocomplete: 'off', disabled: st.source === 'env' });
    const state = h('p', { class: 'svc-state ' + (st.configured ? 'ok' : 'off') }, h('i'),
      st.configured ? `${st.providerName} bağlı${st.source === 'env' ? ' (sunucu ortam değişkeninden)' : ''}` : 'Çeviri servisi bağlı değil — "Türkçeden çevir" butonları çalışmaz');
    const saveBtn = h('button', { type: 'button', class: 'b b-primary', disabled: st.source === 'env', onclick: async () => {
      try {
        const body = { provider: sel.value }; if (key.value.trim()) body.key = key.value.trim();
        await api('/api/admin/translate/settings', { method: 'PUT', body: JSON.stringify(body) });
        toast('Çeviri servisi kaydedildi'); renderPage();
      } catch (e) { toast(e.message, 'err'); }
    } }, 'Kaydet');
    const test = h('button', { type: 'button', class: 'b b-ghost', disabled: !st.configured, onclick: async () => {
      try { const r = await api('/api/admin/translate', { method: 'POST', body: JSON.stringify({ target: 'en', texts: ['Elektronik komponent tedariki'] }) }); toast('Bağlantı çalışıyor: "' + r.texts[0] + '"'); } catch (e) { toast(e.message, 'err'); }
    } }, 'Bağlantıyı test et');
    const remove = st.source === 'panel' ? h('button', { type: 'button', class: 'b b-ghost danger', onclick: async () => {
      if (!confirm('Kayıtlı API anahtarı silinsin mi?')) return;
      await api('/api/admin/translate/settings', { method: 'PUT', body: JSON.stringify({ key: '' }) }); toast('Anahtar silindi'); renderPage();
    } }, 'Anahtarı sil') : null;
    card.append(
      h('div', { class: 'card-head' }, h('h3', {}, 'Otomatik çeviri servisi'), h('p', { class: 'muted' }, '"Türkçeden çevir" butonları bu servisi kullanır. Çeviriler taslaktır; yayına almadan önce kontrol edin, özellikle Çince metinleri mümkünse Çince bilen birine okutun.')),
      state,
      h('div', { class: 'fields' },
        h('div', { class: 'f-row' },
          h('label', { class: 'f w-sm' }, h('span', { class: 'f-label' }, 'Servis'), sel),
          h('label', { class: 'f' }, h('span', { class: 'f-label' }, 'API anahtarı'), key,
            h('small', { class: 'f-hint' }, 'Anahtar yalnızca sunucuda saklanır, siteye ve önizlemeye gönderilmez.'))),
        h('div', { class: 'btn-row' }, saveBtn, test, remove)),
      h('div', { class: 'svc-help' },
        h('p', {}, h('b', {}, 'DeepL (önerilen): '), 'deepl.com/pro-api adresinden ücretsiz "DeepL API Free" hesabı açın; ayda 500.000 karakter ücretsizdir (bu sitenin tamamı yaklaşık 15.000 karakter). Hesap → API Keys bölümündeki anahtarı buraya yapıştırın.'),
        h('p', {}, h('b', {}, 'Google Translate: '), 'Google Cloud Console\'da Cloud Translation API\'yi açıp bir API anahtarı oluşturun; ayda 500.000 karakter ücretsizdir.'),
        h('p', { class: 'muted' }, 'Sunucu yöneticisi için: anahtar DEEPL_API_KEY veya GOOGLE_TRANSLATE_KEY ortam değişkeniyle de verilebilir; bu durumda panelden değiştirilemez.')));
  }

  function renderAccount(root) {
    const form = h('form', { class: 'card form-card', onsubmit: async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form));
      if (fd.next !== fd.repeat) return toast('Yeni şifreler eşleşmiyor', 'err');
      try { await api('/api/admin/password', { method: 'POST', body: JSON.stringify(fd) }); toast('Hesap bilgileri güncellendi'); form.reset(); $('#who').textContent = fd.username; } catch (er) { toast(er.message, 'err'); }
    } },
      h('div', { class: 'card-head' }, h('h3', {}, 'Giriş bilgileri'), h('p', { class: 'muted' }, 'Şifreniz en az 8 karakter olmalıdır.')),
      h('div', { class: 'fields' },
        h('label', { class: 'f' }, h('span', { class: 'f-label' }, 'Kullanıcı adı'), h('input', { name: 'username', value: $('#who').textContent, required: true })),
        h('label', { class: 'f' }, h('span', { class: 'f-label' }, 'Mevcut şifre'), h('input', { name: 'current', type: 'password', required: true, autocomplete: 'current-password' })),
        h('div', { class: 'f-row' },
          h('label', { class: 'f' }, h('span', { class: 'f-label' }, 'Yeni şifre'), h('input', { name: 'next', type: 'password', required: true, minLength: 8, autocomplete: 'new-password' })),
          h('label', { class: 'f' }, h('span', { class: 'f-label' }, 'Yeni şifre (tekrar)'), h('input', { name: 'repeat', type: 'password', required: true, minLength: 8, autocomplete: 'new-password' }))),
        h('div', {}, h('button', { class: 'b b-primary' }, 'Güncelle'))));
    const danger = h('div', { class: 'card danger-card' },
      h('div', { class: 'card-head' }, h('h3', {}, 'Varsayılan içeriğe dön'), h('p', { class: 'muted' }, 'Tüm metinler, listeler ve renkler ilk kurulumdaki haline döner. Yüklenen görseller ve gelen mesajlar silinmez.')),
      h('button', { class: 'b b-ghost danger', onclick: async () => {
        if (!confirm('Tüm site içeriği varsayılana dönecek. Emin misiniz?')) return;
        content = await api('/api/admin/reset', { method: 'POST' }); saved = JSON.stringify(content); changed(); toast('İçerik varsayılana döndürüldü');
      } }, 'İçeriği sıfırla'));
    root.append(form, danger);
  }

  /* ---------------- nav + routing ---------------- */
  function buildNav() {
    const nav = $('#sideNav'); nav.innerHTML = '';
    PAGES.forEach((p) => {
      if (p.group) { nav.append(h('p', { class: 'side-group' }, p.group)); return; }
      const hidden = p.sec && content[p.sec] && content[p.sec].visible === false;
      nav.append(h('a', { href: '#/' + p.id, class: (p.id === current ? 'on' : '') + (hidden ? ' hid' : '') },
        h('span', { class: 'ni', html: svg(p.icon) }), h('span', { class: 'nt' }, p.title),
        p.id === 'messages' && unread ? h('b', { class: 'badge' }, String(unread)) : null,
        lang !== 'tr' && p.fields && missingIn(collect(p.fields, content), lang).length ? h('b', { class: 'badge t-badge', title: 'Çevrilmemiş alan' }, String(missingIn(collect(p.fields, content), lang).length)) : null,
        hidden ? h('small', { class: 'hid-tag' }, 'gizli') : null));
    });
  }

  function renderPage() {
    const p = pageById[current] || pageById.dashboard;
    const groupIdx = PAGES.indexOf(p);
    const group = [...PAGES.slice(0, groupIdx)].reverse().find((x) => x.group);
    $('#crumb').textContent = group ? group.group : 'Panel';
    $('#pageTitle').textContent = p.title;
    document.title = p.title + ' — Yönetim Paneli';
    const root = $('#content'); root.innerHTML = '';
    root.scrollTop = 0;
    const inner = h('div', { class: 'page' });
    if (p.desc) inner.append(h('p', { class: 'page-desc' }, p.desc));
    if (lang !== 'tr' && !p.custom) inner.append(langBanner(p));
    if (p.custom) p.custom(inner);
    else if (lang !== 'tr' && !hasT(p.fields)) inner.append(h('div', { class: 'card empty-state' }, h('h3', {}, 'Bu sayfada çevrilecek metin yok'), h('p', { class: 'muted' }, 'Görseller, renkler, bağlantılar ve ayarlar tüm dillerde ortaktır; Türkçe ekrandan değiştirilir.')));
    else inner.append(h('div', { class: 'card' }, renderFields(p.fields, content)));
    root.append(inner);
    buildNav();
    $('.app').classList.remove('nav-open');
    $('#togglePreview').disabled = Boolean(p.noPreview);
    applyPreview();
  }
  function langBanner(p) {
    const entries = collect(p.fields || [], content);
    const miss = missingIn(entries, lang).length;
    const info = h('p', {}, h('b', {}, LANG_NAME[lang] + ' metinleri düzenliyorsunuz. '),
      'Boş bırakılan alanlarda sitede Türkçe metin gösterilir. Görsel, bağlantı ve ayarlar Türkçe ekrandan değiştirilir.');
    const btn = miss ? h('button', { type: 'button', class: 'b b-sm b-primary', onclick: async () => {
      btn.disabled = true;
      try {
        const n = await translateEntries(entries, lang, (d, t) => { btn.textContent = `Çevriliyor… ${d}/${t}`; });
        toast(n + ' alan çevrildi. Kontrol edip kaydedin.'); renderPage();
      } catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Boş alanları Türkçeden çevir'; }
    } }, 'Boş alanları Türkçeden çevir') : null;
    return h('div', { class: 'lang-banner' }, h('span', { class: 'lb-flag' }, LANG_SHORT[lang]),
      h('div', { class: 'lb-text' }, info, h('small', {}, miss ? miss + ' alan henüz çevrilmedi' : 'Bu sayfadaki tüm metinler çevrildi ✓')), btn);
  }
  function applyPreview() {
    const p = pageById[current] || {};
    const want = localStorage.getItem('jl-preview') === '1' && !p.noPreview;
    pv.hidden = !want;
    $('.work').classList.toggle('with-preview', want);
    $('#togglePreview').classList.toggle('on', want);
    if (!want) return;
    layoutFrame();
    refreshPreview(true);
  }

  function route() {
    const id = location.hash.replace(/^#\/?/, '') || 'dashboard';
    current = pageById[id] ? id : 'dashboard';
    renderPage();
  }

  /* ---------------- preview ---------------- */
  const pv = $('#preview'), frame = $('#pvFrame'), stage = $('#pvStage');
  let device = 'desktop', pvTimer = null, pvScroll = null;
  const previewOn = () => !pv.hidden && !(pageById[current] || {}).noPreview;
  function layoutFrame() {
    const w = device === 'desktop' ? 1440 : 390;
    const sw = stage.clientWidth - (device === 'desktop' ? 0 : 40), sh = stage.clientHeight - (device === 'desktop' ? 0 : 40);
    const s = Math.min(1, sw / w);
    frame.style.width = w + 'px';
    frame.style.height = sh / s + 'px';
    frame.style.transform = `scale(${s})`;
    stage.classList.toggle('mobile', device === 'mobile');
  }
  function schedulePreview() {
    if (!previewOn()) return;
    clearTimeout(pvTimer); pvTimer = setTimeout(() => refreshPreview(false), 450);
  }
  async function refreshPreview(jump) {
    if (!previewOn()) return;
    try {
      const win = frame.contentWindow;
      pvScroll = !jump && win ? win.scrollY : null;
      const html = await api('/api/admin/preview?lang=' + lang, { method: 'POST', body: JSON.stringify(content) });
      frame.onload = () => {
        const w = frame.contentWindow, d = frame.contentDocument;
        d.documentElement.style.scrollBehavior = 'auto';
        d.querySelectorAll('.reveal').forEach((x) => x.classList.add('in'));
        d.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && !a.getAttribute('href').startsWith('#')) e.preventDefault(); });
        if (pvScroll != null) w.scrollTo(0, pvScroll);
        else {
          const anchor = (pageById[current] || {}).anchor;
          const el = anchor === 'footer' ? d.querySelector('footer') : anchor && anchor !== 'top' ? d.getElementById(anchor) : null;
          if (el) el.scrollIntoView({ block: 'start' });
        }
      };
      frame.srcdoc = html;
    } catch (e) { /* toast handled by api */ }
  }
  $('#togglePreview').addEventListener('click', () => {
    localStorage.setItem('jl-preview', pv.hidden ? '1' : '0');
    applyPreview();
  });
  $('#device').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    device = b.dataset.d;
    [...$('#device').children].forEach((x) => x.classList.toggle('on', x === b));
    layoutFrame();
  });
  new ResizeObserver(() => !pv.hidden && layoutFrame()).observe(stage);

  /* ---------------- save ---------------- */
  async function save() {
    if (!isDirty()) return;
    const btn = $('#saveBtn'); btn.disabled = true; btn.classList.add('busy');
    try {
      await api('/api/admin/content', { method: 'PUT', body: JSON.stringify(content) });
      saved = JSON.stringify(content); changed();
      toast('Değişiklikler yayına alındı');
    } catch (e) { toast(e.message, 'err'); btn.disabled = false; }
    btn.classList.remove('busy');
  }
  $('#saveBtn').addEventListener('click', save);
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
  window.addEventListener('beforeunload', (e) => { if (content && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------------- auth ---------------- */
  function showLogin() { $('#app').hidden = true; $('#login').hidden = false; }
  async function boot() {
    try {
      const me = await api('/api/admin/me');
      $('#who').textContent = me.username;
      content = await api('/api/admin/content');
      saved = JSON.stringify(content);
      try { unread = (await api('/api/admin/messages')).filter((m) => !m.read).length; } catch { /* ignore */ }
      $('#login').hidden = true; $('#app').hidden = false;
      route();
      changed();
    } catch { showLogin(); }
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    $('#loginErr').textContent = '';
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify(fd) }); boot(); } catch (er) { $('#loginErr').textContent = er.message; }
  });
  $('#logout').addEventListener('click', async () => {
    if (isDirty() && !confirm('Kaydedilmemiş değişiklikler var. Yine de çıkılsın mı?')) return;
    await api('/api/admin/logout', { method: 'POST' }); content = null; showLogin();
  });
  /* ust cubuk: duzenlenen dil */
  const langSeg = h('div', { class: 'seg lang-seg', title: 'Düzenlenen dil' }, LANGS.map((l) => h('button', { type: 'button', 'data-l': l, class: l === lang ? 'on' : '', onclick: () => setLang(l) }, LANG_SHORT[l])));
  $('.bar-actions').prepend(langSeg);
  function setLang(l) {
    lang = l;
    [...langSeg.children].forEach((b) => b.classList.toggle('on', b.dataset.l === l));
    document.body.classList.toggle('foreign', l !== 'tr');
    const open = $('.bar-actions a[target=_blank]'); if (open) open.href = l === 'tr' ? '/' : '/' + l + '/';
    renderPage();
  }
  $('#menuBtn').addEventListener('click', () => $('.app').classList.toggle('nav-open'));
  window.addEventListener('hashchange', () => content && route());

  // datalist for link fields
  document.body.append(h('datalist', { id: 'linkTargets' }, LINK_TARGETS.map(([v, l]) => h('option', { value: v }, l))));

  const ICON_PATHS = {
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

  boot();
})();
