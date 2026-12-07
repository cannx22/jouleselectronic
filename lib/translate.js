'use strict';
/* Turkceden ceviri servisi (adaptorlu).
   Anahtar ortam degiskeninden (DEEPL_API_KEY / GOOGLE_TRANSLATE_KEY) ya da admin panelinden gelir;
   ortam degiskeni varsa o kullanilir. */

const PROVIDERS = {
  deepl: {
    name: 'DeepL',
    env: 'DEEPL_API_KEY',
    target: { en: 'EN-US', zh: 'ZH-HANS' },
    async run(key, texts, target) {
      /* ucretsiz anahtarlar ":fx" ile biter ve ayri adres kullanir */
      const host = /:fx$/.test(key) ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
      const res = await fetch(host + '/v2/translate', {
        method: 'POST',
        headers: { Authorization: 'DeepL-Auth-Key ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: texts, source_lang: 'TR', target_lang: this.target[target], preserve_formatting: true }),
      });
      if (res.status === 403) throw new Error('DeepL anahtarı geçersiz.');
      if (res.status === 456) throw new Error('DeepL aylık karakter kotası doldu.');
      if (!res.ok) throw new Error('DeepL hatası (' + res.status + ').');
      const data = await res.json();
      return data.translations.map((t) => t.text);
    },
  },
  google: {
    name: 'Google Translate',
    env: 'GOOGLE_TRANSLATE_KEY',
    target: { en: 'en', zh: 'zh-CN' },
    async run(key, texts, target) {
      const res = await fetch('https://translation.googleapis.com/language/translate/v2?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: texts, source: 'tr', target: this.target[target], format: 'text' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('Google Translate hatası: ' + ((data.error && data.error.message) || res.status));
      return data.data.translations.map((t) => t.translatedText);
    },
  },
};

function resolve(settings) {
  const s = (settings && settings.translate) || {};
  for (const [id, p] of Object.entries(PROVIDERS)) {
    if (process.env[p.env]) return { id, key: process.env[p.env], source: 'env' };
  }
  const id = PROVIDERS[s.provider] ? s.provider : 'deepl';
  return { id, key: s.key || '', source: s.key ? 'panel' : null };
}

function status(settings) {
  const r = resolve(settings);
  const mask = r.key ? r.key.slice(0, 4) + '••••' + r.key.slice(-4) : '';
  return { provider: r.id, providerName: PROVIDERS[r.id].name, configured: Boolean(r.key), source: r.source, masked: mask,
    providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, name: p.name })) };
}

async function translate(settings, texts, target) {
  const r = resolve(settings);
  if (!r.key) throw new Error('Çeviri servisi ayarlanmamış. "Diller & Çeviri" sayfasından API anahtarı girin.');
  /* bos metinleri servise gonderme */
  const idx = [], send = [];
  texts.forEach((t, i) => { if (String(t).trim()) { idx.push(i); send.push(t); } });
  const out = texts.map(() => '');
  if (!send.length) return out;
  const got = await PROVIDERS[r.id].run(r.key, send, target);
  idx.forEach((i, k) => { out[i] = got[k] || ''; });
  return out;
}

module.exports = { PROVIDERS, status, translate };
