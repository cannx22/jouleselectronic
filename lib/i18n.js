'use strict';
/* Cok dilli icerik yardimcilari.
   Cevrilebilir bir metin alani ya duz string (yalnizca Turkce) ya da { tr, en, zh } nesnesidir.
   Sitede bir dilde metin bossa Turkcesi gosterilir. */

const LANGS = ['tr', 'en', 'zh'];
const FOREIGN = ['en', 'zh'];
const META = {
  tr: { label: 'TR', name: 'Türkçe', html: 'tr', og: 'tr_TR', newsPath: 'haberler' },
  en: { label: 'EN', name: 'English', html: 'en', og: 'en_US', newsPath: 'news' },
  zh: { label: '中文', name: '简体中文', html: 'zh-Hans', og: 'zh_CN', newsPath: 'news' },
};

const isT = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
  && Object.prototype.hasOwnProperty.call(v, 'tr') && Object.keys(v).every((k) => LANGS.includes(k));
const pick = (v, lang) => (isT(v) ? (String(v[lang] || '').trim() ? v[lang] : v.tr || '') : v);

/* tum agaci verilen dile cevir (kopya dondurur) */
function localize(node, lang) {
  if (isT(node)) return pick(node, lang);
  if (Array.isArray(node)) return node.map((x) => localize(x, lang));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = localize(v, lang);
    return out;
  }
  return node;
}

/* hangi diller yayinda (Turkce her zaman acik) */
const enabledLangs = (c) => ['tr', ...FOREIGN.filter((l) => !(c && c.languages) || c.languages[l] !== false)];

/* ilk kurulum / guncelleme: depodaki ceviri taslagini, Turkcesi degismemis alanlara uygula */
function applySeed(content, seed) {
  let n = 0;
  for (const [p, t] of Object.entries(seed || {})) {
    const keys = p.split('.');
    const last = keys.pop();
    let o = content;
    for (const k of keys) { o = o == null ? o : o[k]; }
    if (!o || typeof o !== 'object' || !(last in o)) continue;
    const cur = o[last];
    const tr = isT(cur) ? cur.tr : cur;
    if (typeof tr !== 'string' || tr !== t.tr) continue;
    const next = isT(cur) ? { ...cur } : { tr };
    let changed = false;
    for (const l of FOREIGN) if (t[l] && !String(next[l] || '').trim()) { next[l] = t[l]; changed = true; }
    if (changed) { o[last] = next; n++; }
  }
  return n;
}

/* sitedeki sabit arayuz metinleri */
const STR = {
  tr: {
    months: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
    carousel: 'Öne çıkanlar', slide: 'slayt', pickSlide: 'Slayt seç', nthSlide: (n) => `${n}. slayt`, prev: 'Önceki slayt', next: 'Sonraki slayt',
    makers: 'Çalıştığımız üreticiler', readMore: 'Devamını oku', partNo: 'Parça numarası', partPh: 'Örn. STM32F407VGT6', query: 'Sorgula',
    allPosts: 'Tüm yazılar', address: 'Adres', phone: 'Telefon', email: 'E-posta', hours: 'Çalışma saatleri', location: 'Konum',
    formTitle: 'Talep formu', fName: 'Ad Soyad *', fCompany: 'Firma', fEmail: 'E-posta *', fPhone: 'Telefon', fSubject: 'Konu', fMessage: 'Mesajınız *',
    fMessagePh: 'Parça numaraları, adetler ve istenen teslim tarihi…', fNote: 'Bilgileriniz yalnızca talebinizi yanıtlamak için kullanılır.', send: 'Gönder',
    home: 'Ana sayfa', homeAria: 'ana sayfa', skip: 'İçeriğe geç', mainMenu: 'Ana menü', openMenu: 'Menüyü aç', footMenu: 'Alt menü',
    pages: 'Sayfalar', contact: 'İletişim', follow: 'Takip edin', quick: 'Hızlı iletişim', call: 'Ara', quote: 'Teklif İsteyin', getQuote: 'Teklif Alın',
    news: 'Haberler', noPosts: 'Henüz yazı yok.', otherPosts: 'Diğer yazılar', language: 'Dil',
  },
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    carousel: 'Highlights', slide: 'slide', pickSlide: 'Choose slide', nthSlide: (n) => `Slide ${n}`, prev: 'Previous slide', next: 'Next slide',
    makers: 'Manufacturers we work with', readMore: 'Read more', partNo: 'Part number', partPh: 'e.g. STM32F407VGT6', query: 'Search',
    allPosts: 'All posts', address: 'Address', phone: 'Phone', email: 'Email', hours: 'Working hours', location: 'Location',
    formTitle: 'Request form', fName: 'Full name *', fCompany: 'Company', fEmail: 'Email *', fPhone: 'Phone', fSubject: 'Subject', fMessage: 'Your message *',
    fMessagePh: 'Part numbers, quantities and required delivery date…', fNote: 'Your details are used only to respond to your request.', send: 'Send',
    home: 'Home', homeAria: 'home page', skip: 'Skip to content', mainMenu: 'Main menu', openMenu: 'Open menu', footMenu: 'Footer menu',
    pages: 'Pages', contact: 'Contact', follow: 'Follow us', quick: 'Quick contact', call: 'Call', quote: 'Request a Quote', getQuote: 'Get a Quote',
    news: 'News', noPosts: 'No posts yet.', otherPosts: 'Other posts', language: 'Language',
  },
  zh: {
    months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    carousel: '重点推荐', slide: '幻灯片', pickSlide: '选择幻灯片', nthSlide: (n) => `第 ${n} 张`, prev: '上一张', next: '下一张',
    makers: '合作制造商', readMore: '阅读全文', partNo: '料号', partPh: '例如 STM32F407VGT6', query: '查询',
    allPosts: '全部文章', address: '地址', phone: '电话', email: '邮箱', hours: '工作时间', location: '位置',
    formTitle: '询价表单', fName: '姓名 *', fCompany: '公司', fEmail: '邮箱 *', fPhone: '电话', fSubject: '主题', fMessage: '留言 *',
    fMessagePh: '料号、数量及要求交期…', fNote: '您的信息仅用于回复您的询价。', send: '提交',
    home: '首页', homeAria: '首页', skip: '跳到正文', mainMenu: '主菜单', openMenu: '打开菜单', footMenu: '页脚菜单',
    pages: '页面', contact: '联系方式', follow: '关注我们', quick: '快速联系', call: '致电', quote: '获取报价', getQuote: '获取报价',
    news: '新闻', noPosts: '暂无文章。', otherPosts: '其他文章', language: '语言',
  },
};

module.exports = { LANGS, FOREIGN, META, STR, isT, pick, localize, enabledLangs, applySeed };
