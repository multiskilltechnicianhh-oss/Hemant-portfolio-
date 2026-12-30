const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();

const allowedOrigins = [
  "https://multiskilltechnicianhh-oss.github.io"
];

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, x-owner-password"
    );
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

const OWNER_PASSWORD = process.env.OWNER_PASSWORD || '';
// On a host, point DATA_DIR at a persistent disk so uploads survive restarts.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'Website Info');
const SAMPLE_DIR = path.join(DATA_DIR, 'Work Samples');
const META_FILE = path.join(DATA_DIR, 'Work Samples.json');
const CATEGORIES = ['Website Making', 'ID Design Making', 'Function Making', 'Video Editing'];
fs.mkdirSync(SAMPLE_DIR, {recursive: true});

function load() {
  try { return JSON.parse(fs.readFileSync(META_FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
function save(list) {
  fs.writeFileSync(META_FILE + '.tmp', JSON.stringify(list, null, 2));
  fs.renameSync(META_FILE + '.tmp', META_FILE);
}
function requireOwner(req, res, next) {
  if (!OWNER_PASSWORD) return res.status(503).json({error: 'OWNER_PASSWORD is not set on the server'});
  const hash = s => crypto.createHash('sha256').update(s).digest();
  const given = req.get('x-owner-password') || '';
  if (!crypto.timingSafeEqual(hash(given), hash(encodeURIComponent(OWNER_PASSWORD)))) {
    return res.status(401).json({error: 'Incorrect owner password'});
  }
  next();
}
const upload = multer({
  storage: multer.diskStorage({
    destination: SAMPLE_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID())
  }),
  limits: {fileSize: 100 * 1024 * 1024, files: 1},
  defParamCharset: 'utf8'
});

app.post('/api/owner/verify', requireOwner, (req, res) => res.json({ok: true}));

app.get('/api/work-samples', (req, res) => {
  res.set('Cache-Control', 'no-store').json(load());
});

app.post('/api/work-samples', requireOwner, upload.single('file'), (req, res) => {
  const file = req.file;
  if (!file || !CATEGORIES.includes(req.body.category)) {
    if (file) fs.unlinkSync(file.path);
    return res.status(400).json({error: 'Missing file or service'});
  }
  const item = {id: file.filename, category: req.body.category, name: file.originalname,
    type: file.mimetype, size: file.size, created: Date.now()};
  save([...load(), item]);
  res.json(item);
});

app.get('/api/work-samples/:id/file', (req, res) => {
  const item = load().find(x => x.id === req.params.id);
  if (!item) return res.status(404).send('Work sample not found');
  const inline = /^(image\/(png|jpe?g|gif|webp)|video\/|application\/pdf)/.test(item.type);
  res.sendFile(path.resolve(SAMPLE_DIR, item.id), {headers: {
    'Content-Type': item.type,
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(item.name)}`
  }});
});

app.delete('/api/work-samples/:id', requireOwner, (req, res) => {
  const list = load();
  const item = list.find(x => x.id === req.params.id);
  if (!item) return res.status(404).json({error: 'Work sample not found'});
  save(list.filter(x => x !== item));
  fs.rmSync(path.join(SAMPLE_DIR, item.id), {force: true});
  res.json({ok: true});
});

// Only the website files are public; the data folder and server code are not.
for (const [route, file] of [['/', 'index.html'], ['/index.html', 'index.html'], ['/style.css', 'style.css'], ['/script.js', 'script.js']]) {
  app.get(route, (req, res) => res.sendFile(path.join(__dirname, file)));
}
app.use((err, req, res, next) => {
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500)
    .json({error: err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 100 MB' : 'Server error'});
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`Hemant portfolio running on port ${PORT}`));
