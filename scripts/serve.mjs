// Minimal static file server so the viewer page can load the .glb through http
// (three's GLTFLoader refuses file:// requests).
//
//   node scripts/serve.mjs [port] [root]
//
// Binds to 127.0.0.1 only: /__shot writes files to disk, so it must not be
// reachable from the rest of the network. Set HOST=0.0.0.0 to override.
import { createServer } from 'node:http';
import { createReadStream, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { characterName } from '../characters/profiles.js';

const root = resolve(process.argv[3] ?? process.cwd());
const exportsDir = join(root, 'exports');
const port = Number(process.argv[2] ?? 5177);
const host = process.env.HOST ?? '127.0.0.1';
// A 2592x1804 PNG data URL is ~10 MB; leave room for larger stills.
const MAX_SHOT_BYTES = 64 * 1024 * 1024;
const SHOT_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

// True when `path` is `base` itself or somewhere below it. A plain
// startsWith() would also accept a sibling such as "<root>2/".
const isInside = (base, path) => {
  const rel = relative(base, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8',
  '.mp4': 'video/mp4',
};

// Every character export under exports/, for the viewer's character picker.
// An export folder usually holds three .glb files for one model (plain,
// _textured, _animated); only the most complete one is listed.
const GLB_RANK = { _animated: 3, _textured: 2, '': 1 };
function listModels() {
  const best = new Map();
  const walk = (dir, depth) => {
    if (depth > 14) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        // capture output, not models
        if (entry.name !== 'cmp') walk(full, depth + 1);
        continue;
      }
      if (extname(entry.name).toLowerCase() !== '.glb') continue;
      const stem = entry.name.slice(0, -4);
      const suffix = /_(animated|textured)$/.exec(stem)?.[0] ?? '';
      const key = join(dir, stem.slice(0, stem.length - suffix.length));
      const rank = GLB_RANK[suffix] ?? 0;
      if ((best.get(key)?.rank ?? -1) < rank) {
        const relPath = relative(root, full).split('\\').join('/');
        const baseName = stem.slice(0, stem.length - suffix.length);
        best.set(key, { rank, path: relPath, name: baseName, label: characterName(relPath, baseName) });
      }
    }
  };
  walk(exportsDir, 0);
  return [...best.values()].map(({ path, name, label }) => ({ path, name, label })).sort((a, b) => a.label.localeCompare(b.label));
}

createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }

  // Lets the page hand a canvas capture back to disk, so the render can be
  // inspected without a visible browser window.
  if (req.method === 'POST' && url === '/__shot') {
    // ?name=sub/dir/file.png lets a capture session write numbered frames,
    // but only below exports/ and only as an image.
    const name = new URL(req.url ?? '/', 'http://localhost').searchParams.get('name') ?? 'changli-preview.png';
    const target = resolve(exportsDir, name);
    if (!isInside(exportsDir, target) || target === exportsDir || !SHOT_EXTENSIONS.has(extname(target).toLowerCase())) {
      res.writeHead(400, { 'content-type': 'text/plain' }).end('name must be a .png/.jpg path inside exports/');
      req.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_SHOT_BYTES) {
        aborted = true;
        res.writeHead(413, { 'content-type': 'text/plain' }).end('capture too large');
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const body = Buffer.concat(chunks).toString('utf8');
      const base64 = body.replace(/^data:image\/\w+;base64,/, '');
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(base64, 'base64'));
      res.writeHead(200, { 'content-type': 'text/plain' }).end(target);
    });
    return;
  }
  if (req.method === 'GET' && url === '/__models') {
    res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(listModels()));
    return;
  }

  const path = resolve(root, '.' + (url === '/' ? '/viewer.html' : url));

  if (!isInside(root, path)) {
    res.writeHead(403).end('forbidden');
    return;
  }

  try {
    const info = statSync(path);
    if (info.isDirectory()) throw new Error('is a directory');
    const type = TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream';

    // Byte ranges keep <video> seekable; without them Chromium can only play
    // forward from the start of the file.
    if (req.headers.range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range.trim());
      let start;
      let end;
      if (match && match[1] !== '') {
        start = Number(match[1]);
        end = match[2] === '' ? info.size - 1 : Math.min(Number(match[2]), info.size - 1);
      } else if (match && match[2] !== '') {
        // Suffix range "bytes=-N": the last N bytes of the file.
        start = Math.max(info.size - Number(match[2]), 0);
        end = info.size - 1;
      }
      if (start === undefined || start > end || start >= info.size) {
        res.writeHead(416, { 'content-range': `bytes */${info.size}` }).end();
        return;
      }
      res.writeHead(206, {
        'content-type': type,
        'content-range': `bytes ${start}-${end}/${info.size}`,
        'accept-ranges': 'bytes',
        'content-length': end - start + 1,
        'cache-control': 'no-store',
      });
      createReadStream(path, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'content-type': type,
      'content-length': info.size,
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
    });
    createReadStream(path).pipe(res);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, host, () => console.log(`http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`));
