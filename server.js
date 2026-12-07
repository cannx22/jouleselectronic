'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { renderSite, renderNewsIndex, renderArticle } = require('./views/site');
const { FOREIGN, META, enabledLangs, applySeed } = require('./lib/i18n');
const translator = require('./lib/translate');

const PORT = process.env.PORT || 3080;
const ROOT = __dirname;
/* STORAGE_DIR verilirse (Coolify'da kalici disk) icerik, sifre, mesajlar ve yuklenen dosyalar orada tutulur.
   Verilmezse eskisi gibi proje klasoru kullanilir. */
const STORAGE_DIR = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : null;
const BUNDLED_UPLOADS = path.join(ROOT, 'public', 'uploads');
const DATA_DIR = STORAGE_DIR ? path.join(STORAGE_DIR, 'data') : path.join(ROOT, 'data');
const UPLOAD_DIR = STORAGE_DIR ? path.join(STORAGE_DIR, 'uploads') : BUNDLED_UPLOADS;
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
/* depodaki varsayilan gorselleri kalici diske kopyala (var olanlara dokunmaz) */
if (UPLOAD_DIR !== BUNDLED_UPLOADS && fs.existsSync(BUNDLED_UPLOADS)) {
  for (const f of fs.readdirSync(BUNDLED_UPLOADS)) {
    const dst = path.join(UPLOAD_DIR, f);
    if (!fs.existsSync(dst)) fs.copyFileSync(path.join(BUNDLED_UPLOADS, f), dst);
  }
}
const FILES = {
  defaults: path.join(ROOT, 'data', 'defaults.json'),
  content: path.join(DATA_DIR, 'content.json'),
  auth: path.join(DATA_DIR, 'auth.json'),
  messages: path.join(DATA_DIR, 'messages.json'),
  settings: path.join(DATA_DIR, 'settings.json'), // ceviri servisi anahtari vb. (icerikten ayri, onizlemeye gitmez)
  seed: path.join(ROOT, 'data', 'i18n-seed.json'),
};

/* ---------- storage helpers ---------- */
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSON(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, { salt, hash }) {
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

if (!fs.existsSync(FILES.content)) fs.copyFileSync(FILES.defaults, FILES.content);
if (!fs.existsSync(FILES.messages)) writeJSON(FILES.messages, []);
if (!fs.existsSync(FILES.auth)) {
  const user = process.env.ADMIN_USER || 'admin';
  const pass = process.env.ADMIN_PASSWORD || 'joules2026';
  writeJSON(FILES.auth, { username: user, ...hashPassword(pass) });
  console.log(`\n  İlk kurulum: admin paneli kullanıcı adı "${user}"` + (process.env.ADMIN_PASSWORD ? ' (şifre ADMIN_PASSWORD değişkeninden)' : ', şifre "joules2026"') + '\n');
}

let content = readJSON(FILES.content, readJSON(FILES.defaults, {}));
/* cok dil: ceviri taslagini bir kez, Turkcesi degismemis alanlara uygula */
function seedTranslations(c) {
  const seed = readJSON(FILES.seed, {});
  const n = applySeed(c, seed);
  if (Object.keys(seed).length) c.i18nSeed = 1;
  if (!c.languages) c.languages = { en: true, zh: true };
  return n;
}
/* tek seferlik: sirket unvani "Ltd. Şti." -> "A.Ş." (canli sitedeki eski icerik icin) */
{
  const f = content.footer || {};
  const cur = f.copyright;
  const tr = cur && typeof cur === 'object' ? cur.tr : cur;
  if (typeof tr === 'string' && /Ltd\.?\s*Şti\.?/i.test(tr)) {
    const fixed = tr.replace(/(San\.?\s*ve\s*Tic\.?\s*)?Ltd\.?\s*Şti\.?/i, 'A.Ş.').replace(/\s{2,}/g, ' ');
    if (cur && typeof cur === 'object') cur.tr = fixed; else f.copyright = fixed;
    writeJSON(FILES.content, content);
    console.log('  Şirket unvanı güncellendi: ' + fixed);
  }
}
/* tek seferlik: varsayilan gorselli slaytlara depodaki elektronik videolarini bagla (canli sitedeki eski icerik icin) */
if (!content.heroVideoSeed && content.hero && Array.isArray(content.hero.slides)) {
  const VID = { '/uploads/pcb-dark.jpg': '/uploads/video-cip.mp4', '/uploads/pcb-green.jpg': '/uploads/video-pcb.mp4', '/uploads/components.jpg': '/uploads/video-dizgi.mp4' };
  let n = 0;
  content.hero.slides.forEach((s) => {
    if (s && !s.video && VID[s.image] && fs.existsSync(path.join(UPLOAD_DIR, path.basename(VID[s.image])))) { s.video = VID[s.image]; s.media = 'video'; n++; }
  });
  content.heroVideoSeed = 1;
  writeJSON(FILES.content, content);
  if (n) console.log(`  Slaytlara video bağlandı: ${n}`);
}
/* tek seferlik: 3. slayta dizgi makinesi videosu (eski varsayilan videolardan biriyse) */
if (!content.heroVideoSlide3 && content.hero && Array.isArray(content.hero.slides)) {
  const s3 = content.hero.slides[2];
  if (s3 && ['/uploads/video-lehim.mp4', '/uploads/video-cip.mp4'].includes(s3.video) && fs.existsSync(path.join(UPLOAD_DIR, 'video-dizgi.mp4'))) {
    s3.video = '/uploads/video-dizgi.mp4'; s3.media = 'video';
    console.log('  3. slayta dizgi videosu bağlandı');
  }
  content.heroVideoSlide3 = 1;
  writeJSON(FILES.content, content);
}
if (!content.i18nSeed) {
  const n = seedTranslations(content);
  writeJSON(FILES.content, content);
  console.log(`  Çeviri taslağı uygulandı: ${n} alan`);
}

/* ---------- sessions ---------- */
const sessions = new Map(); // token -> expires
const SESSION_MS = 1000 * 60 * 60 * 8;
function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}
function requireAuth(req, res, next) {
  const token = getCookie(req, 'jsid');
  const exp = token && sessions.get(token);
  if (!exp || exp < Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ error: 'Oturum gerekli' });
  }
  sessions.set(token, Date.now() + SESSION_MS);
  next();
}

/* simple in-memory rate limiter */
const hits = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > max;
}

/* ---------- app ---------- */
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Coolify/Traefik arkasinda gercek ziyaretci IP'si (hiz siniri icin)
app.get('/health', (req, res) => res.json({ ok: true }));
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const origin = (req) => `${req.protocol}://${req.get('host')}`;
const langRoutes = (lang, prefix) => {
  const on = (req, res, next) => (enabledLangs(content).includes(lang) ? next() : res.redirect(302, '/'));
  app.get(prefix || '/', on, (req, res) => res.type('html').send(renderSite(content, lang, { origin: origin(req) })));
  const news = (prefix || '') + '/' + META[lang].newsPath;
  app.get(news, on, (req, res) => res.type('html').send(renderNewsIndex(content, lang, { origin: origin(req) })));
  app.get(news + '/:slug', on, (req, res, next) => {
    const html = renderArticle(content, String(req.params.slug), lang, { origin: origin(req) });
    if (!html) return next();
    res.type('html').send(html);
  });
};
langRoutes('tr', '');
FOREIGN.forEach((l) => langRoutes(l, '/' + l));

if (UPLOAD_DIR !== BUNDLED_UPLOADS) app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h', index: false }));
app.use(express.static(path.join(ROOT, 'public'), { maxAge: '1h', index: false }));
app.get(['/admin', '/admin/'], (req, res) => res.sendFile(path.join(ROOT, 'public', 'admin', 'index.html')));

/* public: contact form */
const CONTACT_ERR = {
  tr: { rate: 'Çok fazla deneme. Lütfen biraz sonra tekrar deneyin.', invalid: 'Lütfen ad, geçerli bir e-posta ve mesaj alanlarını doldurun.' },
  en: { rate: 'Too many attempts. Please try again a little later.', invalid: 'Please fill in your name, a valid email address and your message.' },
  zh: { rate: '尝试次数过多，请稍后再试。', invalid: '请填写姓名、有效的邮箱地址和留言。' },
};
app.post('/api/contact', (req, res) => {
  const b = req.body || {};
  const E = CONTACT_ERR[b.lang] || CONTACT_ERR.tr;
  if (rateLimit('c:' + req.ip, 5, 10 * 60 * 1000)) return res.status(429).json({ error: E.rate });
  if (b.website) return res.json({ ok: true }); // honeypot
  const clip = (v, n) => String(v || '').trim().slice(0, n);
  const msg = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    read: false,
    name: clip(b.name, 120),
    company: clip(b.company, 160),
    email: clip(b.email, 160),
    phone: clip(b.phone, 40),
    subject: clip(b.subject, 80),
    message: clip(b.message, 5000),
    lang: FOREIGN.includes(b.lang) ? b.lang : 'tr',
  };
  if (!msg.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.email) || !msg.message) {
    return res.status(400).json({ error: E.invalid });
  }
  const list = readJSON(FILES.messages, []);
  list.unshift(msg);
  writeJSON(FILES.messages, list);
  res.json({ ok: true });
});

/* admin: auth */
app.post('/api/admin/login', (req, res) => {
  if (rateLimit('l:' + req.ip, 10, 15 * 60 * 1000)) return res.status(429).json({ error: 'Çok fazla deneme. 15 dakika sonra tekrar deneyin.' });
  const { username, password } = req.body || {};
  const auth = readJSON(FILES.auth, null);
  if (!auth || username !== auth.username || !password || !verifyPassword(String(password), auth)) {
    return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.setHeader('Set-Cookie', `jsid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`);
  res.json({ ok: true, username: auth.username });
});
app.post('/api/admin/logout', (req, res) => {
  const token = getCookie(req, 'jsid');
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', 'jsid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/me', requireAuth, (req, res) => {
  res.json({ username: readJSON(FILES.auth, {}).username });
});
app.post('/api/admin/password', requireAuth, (req, res) => {
  const { current, next: nextPw, username } = req.body || {};
  const auth = readJSON(FILES.auth, null);
  if (!current || !verifyPassword(String(current), auth)) return res.status(400).json({ error: 'Mevcut şifre hatalı.' });
  if (!nextPw || String(nextPw).length < 8) return res.status(400).json({ error: 'Yeni şifre en az 8 karakter olmalı.' });
  writeJSON(FILES.auth, { username: String(username || auth.username).trim() || auth.username, ...hashPassword(String(nextPw)) });
  res.json({ ok: true });
});

/* admin: content */
app.get('/api/admin/content', requireAuth, (req, res) => res.json(content));
app.put('/api/admin/content', requireAuth, (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || !body.site || !body.theme) {
    return res.status(400).json({ error: 'Geçersiz içerik.' });
  }
  content = body;
  writeJSON(FILES.content, content);
  res.json({ ok: true, savedAt: new Date().toISOString() });
});
app.post('/api/admin/preview', requireAuth, (req, res) => {
  if (!req.body || typeof req.body !== 'object') return res.status(400).end();
  const lang = ['tr', ...FOREIGN].includes(req.query.lang) ? req.query.lang : 'tr';
  try { res.type('html').send(renderSite(req.body, lang)); } catch (e) { res.status(400).send('Önizleme oluşturulamadı: ' + e.message); }
});
app.post('/api/admin/reset', requireAuth, (req, res) => {
  content = readJSON(FILES.defaults, {});
  seedTranslations(content);
  writeJSON(FILES.content, content);
  res.json(content);
});

/* admin: ceviri servisi */
const settings = () => readJSON(FILES.settings, {});
app.get('/api/admin/translate/status', requireAuth, (req, res) => res.json(translator.status(settings())));
app.put('/api/admin/translate/settings', requireAuth, (req, res) => {
  const b = req.body || {};
  const cur = settings();
  const tr = { ...(cur.translate || {}) };
  if (b.provider !== undefined) tr.provider = translator.PROVIDERS[b.provider] ? b.provider : 'deepl';
  if (typeof b.key === 'string') tr.key = b.key.trim().slice(0, 300);
  writeJSON(FILES.settings, { ...cur, translate: tr });
  res.json(translator.status(settings()));
});
app.post('/api/admin/translate', requireAuth, async (req, res) => {
  if (rateLimit('t:' + req.ip, 120, 10 * 60 * 1000)) return res.status(429).json({ error: 'Çok fazla çeviri isteği. Birkaç dakika sonra tekrar deneyin.' });
  const { target, texts } = req.body || {};
  if (!FOREIGN.includes(target) || !Array.isArray(texts) || !texts.length || texts.length > 50) return res.status(400).json({ error: 'Geçersiz çeviri isteği.' });
  const clean = texts.map((t) => String(t ?? '').slice(0, 20000));
  try { res.json({ texts: await translator.translate(settings(), clean, target) }); } catch (e) { res.status(400).json({ error: e.message }); }
});

/* admin: media */
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/webm': '.webm' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const base = path.parse(file.originalname).name.toLowerCase()
        .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c]))
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'gorsel';
      cb(null, `${base}-${Date.now().toString(36)}${ALLOWED[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 60 * 1024 * 1024 }, // video icin; gorseller asagida 8 MB ile sinirlanir
  fileFilter: (req, file, cb) => cb(null, Boolean(ALLOWED[file.mimetype])),
});
app.post('/api/admin/upload', requireAuth, upload.single('file'), (req, res) => {
  if (req.file && req.file.mimetype.startsWith('image/') && req.file.size > 8 * 1024 * 1024) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Görseller en fazla 8 MB olabilir.' });
  }
  if (!req.file) return res.status(400).json({ error: 'Yalnızca JPG, PNG, WEBP, AVIF, GIF görsel (en fazla 8 MB) veya MP4/WEBM video (en fazla 60 MB) yükleyebilirsiniz.' });
  res.json({ url: '/uploads/' + req.file.filename });
});
app.get('/api/admin/media', requireAuth, (req, res) => {
  const files = fs.readdirSync(UPLOAD_DIR)
    .filter((f) => /\.(jpe?g|png|webp|avif|gif|mp4|webm)$/i.test(f))
    .map((f) => {
      const st = fs.statSync(path.join(UPLOAD_DIR, f));
      return { name: f, url: '/uploads/' + f, size: st.size, mtime: st.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  res.json(files);
});
app.delete('/api/admin/media/:name', requireAuth, (req, res) => {
  const name = path.basename(req.params.name);
  const used = JSON.stringify(content).includes('/uploads/' + name);
  if (used) return res.status(409).json({ error: 'Bu görsel sitede kullanılıyor. Önce ilgili alandan kaldırın.' });
  try { fs.unlinkSync(path.join(UPLOAD_DIR, name)); } catch { return res.status(404).json({ error: 'Dosya bulunamadı.' }); }
  res.json({ ok: true });
});

/* admin: messages */
app.get('/api/admin/messages', requireAuth, (req, res) => res.json(readJSON(FILES.messages, [])));
app.patch('/api/admin/messages/:id', requireAuth, (req, res) => {
  const list = readJSON(FILES.messages, []);
  const m = list.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Bulunamadı' });
  m.read = Boolean(req.body && req.body.read);
  writeJSON(FILES.messages, list);
  res.json(m);
});
app.delete('/api/admin/messages/:id', requireAuth, (req, res) => {
  writeJSON(FILES.messages, readJSON(FILES.messages, []).filter((x) => x.id !== req.params.id));
  res.json({ ok: true });
});

app.use((req, res) => res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>404</title><p style="font-family:sans-serif;padding:40px">Sayfa bulunamadı. <a href="/">Ana sayfaya dön</a></p>'));

app.listen(PORT, () => {
  console.log(`Joules Elektronik  →  http://localhost:${PORT}`);
  console.log(`Admin paneli       →  http://localhost:${PORT}/admin`);
});
