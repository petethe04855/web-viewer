// Embeds the exported PNG textures into the glTF binary so the model and its
// textures travel as a single .glb file.
//
//   node scripts/embed-textures.mjs <model.glb> <textureRoot> [out.glb]
//
// CUE4Parse-Conversion writes material placeholders without image data; the
// textures exist as separate PNGs, so they are appended here as new bufferViews.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { inflateSync } from 'node:zlib';

const [glbPath, textureRoot, outArg] = process.argv.slice(2);
if (!glbPath || !textureRoot) {
  console.error('usage: node embed-textures.mjs <model.glb> <textureRoot> [out.glb]');
  process.exit(1);
}

// Fallback material suffix -> texture stem for models exported without MI_*.json.
const TEXTURE_FOR_MATERIAL = {
  bangs: 'T_R2T1ChangLiMd10011Bangs',
  hair: 'T_R2T1ChangLiMd10011Hair',
  face: 'T_R2T1ChangLiMd10011Face',
  up: 'T_R2T1ChangLiMd10011Up',
  down: 'T_R2T1ChangLiMd10011Down',
  cloth: 'T_R2T1ChangLiMd10011Cloth',
  eye: 'T_R2T1ChangLiMd10011Eye',
  '5xingstar': 'T_5XingStar',
  '6xingstar': 'T_6XingStar',
};

function textureNameFromRef(ref) {
  const obj = ref?.ObjectName;
  if (typeof obj !== 'string') return null;
  const m = /'([^']+)'/.exec(obj);
  return m ? m[1] : null;
}

// Textures are scattered across shared folders (CommonTexture, ...), so index the
// whole export tree by file name once instead of assuming they sit next to the model.
// Shared material instances (MI_3XingStar_Bailian, ...) live in
// Character/MaterialInstance rather than next to the model, so their JSON is
// indexed the same way.
const textureIndex = new Map();
const materialIndex = new Map();
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const lower = entry.name.toLowerCase();
    if (entry.isDirectory()) walk(full);
    else if (lower.endsWith('.png')) textureIndex.set(lower, full);
    else if (lower.startsWith('mi_') && lower.endsWith('.json') && !materialIndex.has(lower)) materialIndex.set(lower, full);
  }
})(textureRoot);

const findTexture = (name) => textureIndex.get(name.toLowerCase()) ?? null;

const buf = readFileSync(glbPath);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb file');

const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));

const binStart = 20 + jsonLen + 8;
const binLen = buf.readUInt32LE(20 + jsonLen);
let bin = buf.subarray(binStart, binStart + binLen);

const glbDir = dirname(glbPath);

function resolveTextures(materialName) {
  // 1. Prefer the exported material JSON (`--materials` format) next to the .glb.
  for (const candidate of [`${materialName}.json`, `MI_${materialName}.json`]) {
    let jsonPath = join(glbDir, candidate);
    if (!existsSync(jsonPath)) jsonPath = materialIndex.get(candidate.toLowerCase());
    if (!jsonPath) continue;
    try {
      const matJson = JSON.parse(readFileSync(jsonPath, 'utf8'));
      const tex = matJson.Textures;
      if (tex) {
        // MainTex is what the WuWa toon shader samples. PM_Diffuse is
        // CUE4Parse's guess and is often wrong: T_DefaultColorWhite_Linear_D
        // (outfits rendered blank white) or T_5XingStar_D (the rarity-star
        // effect, rendered as red and rainbow cloth). Placeholder textures are
        // skipped wherever they turn up.
        // Effect materials (Fx01, ...) have no MainTex: their albedo sits in
        // BaseCol, while PM_Diffuse points at an overlay such as T_Textbook_FX
        // (white glyphs on black). The material's own T_<stem>_D, wherever it
        // is listed, beats any shared *_FX texture.
        const pick = (...refs) => refs.map((r) => (typeof r === 'string' ? r : textureNameFromRef(r)))
          .find((n) => n && !/^T_DefaultColor/i.test(n)) ?? null;
        const own = Object.values(tex).map(textureNameFromRef)
          .find((n) => n && n.toLowerCase() === `t_${materialName.replace(/^MI_/i, '')}_d`.toLowerCase());
        const notFx = (r) => { const n = textureNameFromRef(r); return n && !/_FX$/i.test(n) ? r : null; };
        const diffName = pick(tex.MainTex, tex.BaseCol, tex.BaseColor, own, notFx(tex.PM_Diffuse), tex.PM_Diffuse);
        const normName = pick(tex.Normal_Roughness_Metallic, tex.PM_Normals);
        const diffuse = diffName ? findTexture(`${diffName}.png`) : null;
        const normal = normName ? findTexture(`${normName}.png`) : null;
        // Fur shells sample only a strand mask (T_Fur02_M); their colour is a
        // material parameter. Returned as a flat colour instead of the mask.
        const furColor = matJson.Colors?.SkinBaseColor;
        if (diffName && /_M$/i.test(diffName) && furColor) return { diffuse: null, normal, matJson, color: furColor };
        if (diffuse) return { diffuse, normal, matJson };
      }
    } catch { /* ignore malformed json */ }
  }

  // 2. Fallback: derive T_<name>_D / _N from material name (e.g. MI_R2T1JinxiMd10011Up).
  const stem = materialName.replace(/^MI_/i, '');
  const directDiff = findTexture(`T_${stem}_D.png`);
  if (directDiff) {
    return { diffuse: directDiff, normal: findTexture(`T_${stem}_N.png`) };
  }

  // 3. Last resort: Changli / shared suffix table.
  const key = Object.keys(TEXTURE_FOR_MATERIAL).find((k) =>
    materialName.toLowerCase().endsWith(k));
  if (!key) return { diffuse: null, normal: null };
  const mapped = TEXTURE_FOR_MATERIAL[key];
  return {
    diffuse: findTexture(`${mapped}_D.png`),
    normal: findTexture(`${mapped}_N.png`),
  };
}

// Share of the texture whose alpha is solid (>= 0.9), empty (<= 0.1) and in
// between. Only colour type 6 (8-bit RGBA, non-interlaced) is read; anything
// else reports null and the material stays opaque.
function alphaStats(file) {
  const b = readFileSync(file);
  if (b[25] !== 6 || b[24] !== 8 || b[28] !== 0) return null;
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  const idat = [];
  for (let p = 8; p < b.length;) {
    const len = b.readUInt32BE(p);
    if (b.toString('ascii', p + 4, p + 8) === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + len));
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * 4;
  let prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  let hi = 0, lo = 0, n = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? cur[x - 4] : 0, up = prev[x], c = x >= 4 ? prev[x - 4] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) {
        const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      cur[x] = v & 255;
    }
    for (let x = 3; x < stride; x += 28) {
      n++;
      if (cur[x] >= 230) hi++;
      else if (cur[x] <= 25) lo++;
    }
    prev = Buffer.from(cur);
  }
  return { hi: hi / n, lo: lo / n, mid: (n - hi - lo) / n };
}

// The game marks lace, fur, veils and glass Masked or Translucent, but the
// albedo's alpha is not always opacity: on many toon cloth maps it is a flat
// ~0.4 grey that carries a shader mask. It is used as opacity only when it
// looks like one (a solid share of fully opaque texels), or when the material
// is a dedicated Alpha/Glass part sampling its own Alpha/Glass map.
function applyBlend(material, matJson, diffuse) {
  const blend = matJson?.BlendMode ?? 0;
  if (blend !== 1 && blend !== 2) return;
  const stats = alphaStats(diffuse);
  if (!stats) return;
  const dedicated = /alpha|glass/i.test(material.name) && /alpha|glass/i.test(basename(diffuse));
  if (stats.hi < 0.3 && !dedicated) return;
  if (stats.hi > 0.99) return; // fully opaque map: nothing to cut or blend
  const props = matJson.Properties?.BasePropertyOverrides ?? {};
  if (stats.mid <= 0.1) {
    material.alphaMode = 'MASK';
    material.alphaCutoff = props.OpacityMaskClipValue ?? 0.3333;
  } else {
    material.alphaMode = 'BLEND';
  }
}

// TwoSided is its own flag in UE, not part of the blend mode: opaque cloth
// (Aimisi's Up01 sleeve frills) is two-sided too. Without it the inside of a
// single-layer frill is culled and the black outline hull behind shows through.
function applyTwoSided(material, matJson) {
  delete material.doubleSided;
  if (matJson?.Properties?.BasePropertyOverrides?.TwoSided) material.doubleSided = true;
}

// Which PNGs are needed, decided from the material names in the glb.
const needed = new Map();
for (const material of gltf.materials ?? []) {
  const { diffuse, normal, matJson, color } = resolveTextures(material.name);
  if (color) {
    // UE colours in the material JSON are linear, as glTF's factor is.
    material.pbrMetallicRoughness = { ...(material.pbrMetallicRoughness ?? {}), baseColorFactor: [color.R, color.G, color.B, 1], metallicFactor: 0, roughnessFactor: 0.75 };
    delete material.pbrMetallicRoughness.baseColorTexture;
    delete material.normalTexture;
    material.userData = { ...(material.userData ?? {}), textures: { diffuse: null, normal: null, color: [color.R, color.G, color.B] } };
    // its PM_Normals is a flowmap for the strands, not a normal map
    applyTwoSided(material, matJson);
    continue;
  }
  if (!diffuse) { console.warn(`no diffuse texture for ${material.name}`); continue; }

  material.userData = { ...(material.userData ?? {}), textures: { diffuse, normal } };
  // Re-running on a glb that was already embedded (an _animated.glb, say)
  // must not keep a stale alpha mode from an earlier pass.
  delete material.alphaMode;
  delete material.alphaCutoff;
  applyBlend(material, matJson, diffuse);
  applyTwoSided(material, matJson);
  needed.set('base:' + material.name, { file: diffuse, role: 'base', material });
  if (normal) needed.set('normal:' + material.name, { file: normal, role: 'normal', material });
}

// Grow the binary chunk with the PNG payloads (4-byte aligned, as glTF requires).
const parts = [bin];
let offset = bin.length;
const appended = [];

for (const entry of needed.values()) {
  if (offset % 4 !== 0) {
    const padding = 4 - (offset % 4);
    parts.push(Buffer.alloc(padding));
    offset += padding;
  }
  const png = readFileSync(entry.file);
  appended.push({ ...entry, byteOffset: offset, byteLength: png.length });
  parts.push(png);
  offset += png.length;
}
bin = Buffer.concat(parts);

gltf.bufferViews = gltf.bufferViews ?? [];
gltf.images = gltf.images ?? [];
gltf.textures = gltf.textures ?? [];
gltf.samplers = gltf.samplers ?? [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];

for (const { material, role, byteOffset, byteLength } of appended) {
  const bufferView = gltf.bufferViews.length;
  gltf.bufferViews.push({ buffer: 0, byteOffset, byteLength });

  const image = gltf.images.length;
  gltf.images.push({ bufferView, mimeType: 'image/png' });

  const texture = gltf.textures.length;
  gltf.textures.push({ sampler: 0, source: image });

  material.pbrMetallicRoughness = material.pbrMetallicRoughness ?? {};
  if (role === 'base') {
    material.pbrMetallicRoughness.baseColorTexture = { index: texture };
    material.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
    material.pbrMetallicRoughness.metallicFactor = 0;
    material.pbrMetallicRoughness.roughnessFactor = 0.75;
  } else {
    material.normalTexture = { index: texture, scale: 1 };
  }
}

// The exported vertex colours are shader masks, not panel colours: three.js and
// Blender multiply them into the base colour and turn the whole outfit green.
// Drop the attribute from every primitive so the base textures stand on their own.
for (const mesh of gltf.meshes ?? []) {
  for (const primitive of mesh.primitives ?? []) delete primitive.attributes?.COLOR_0;
}

// Drop textures, images and buffer views nothing refers to any more, then
// repack the binary chunk. Without this, re-embedding into a glb that already
// carries textures (the _animated.glb files) would keep every old PNG.
function compact() {
  const texUsed = new Set();
  const visit = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (/Texture$/.test(k) && v && typeof v.index === 'number') texUsed.add(v.index);
      else visit(v);
    }
  };
  for (const m of gltf.materials ?? []) visit(m);
  const texMap = new Map();
  const textures = [];
  (gltf.textures ?? []).forEach((t, i) => { if (texUsed.has(i)) { texMap.set(i, textures.length); textures.push(t); } });
  const remapTex = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (/Texture$/.test(k) && v && typeof v.index === 'number') v.index = texMap.get(v.index);
      else remapTex(v);
    }
  };
  for (const m of gltf.materials ?? []) remapTex(m);
  const imgMap = new Map();
  const images = [];
  for (const t of textures) {
    if (!imgMap.has(t.source)) { imgMap.set(t.source, images.length); images.push(gltf.images[t.source]); }
    t.source = imgMap.get(t.source);
  }
  gltf.textures = textures;
  gltf.images = images;

  // every bufferView reference left in the document
  const refs = [];
  for (const a of gltf.accessors ?? []) {
    if (a.bufferView !== undefined) refs.push([a, 'bufferView']);
    if (a.sparse) refs.push([a.sparse.indices, 'bufferView'], [a.sparse.values, 'bufferView']);
  }
  for (const im of gltf.images) if (im.bufferView !== undefined) refs.push([im, 'bufferView']);
  const viewMap = new Map();
  const views = [];
  const chunks = [];
  let at = 0;
  for (const [obj, key] of refs) {
    const old = obj[key];
    if (!viewMap.has(old)) {
      const v = gltf.bufferViews[old];
      if (at % 4) { chunks.push(Buffer.alloc(4 - (at % 4))); at += 4 - (at % 4); }
      chunks.push(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
      viewMap.set(old, views.length);
      views.push({ ...v, buffer: 0, byteOffset: at });
      at += v.byteLength;
    }
    obj[key] = viewMap.get(old);
  }
  gltf.bufferViews = views;
  bin = Buffer.concat(chunks);
}
compact();

for (const image of gltf.images) delete image.uri;
gltf.buffers = [{ byteLength: bin.length }];

let json = Buffer.from(JSON.stringify(gltf), 'utf8');
if (json.length % 4 !== 0) json = Buffer.concat([json, Buffer.alloc(4 - (json.length % 4), 0x20)]);
if (bin.length % 4 !== 0) bin = Buffer.concat([bin, Buffer.alloc(4 - (bin.length % 4))]);

const total = 12 + 8 + json.length + 8 + bin.length;
const out = Buffer.alloc(total);
let p = 0;
out.writeUInt32LE(0x46546c67, p); p += 4;
out.writeUInt32LE(2, p); p += 4;
out.writeUInt32LE(total, p); p += 4;
out.writeUInt32LE(json.length, p); p += 4;
out.writeUInt32LE(0x4e4f534a, p); p += 4;
json.copy(out, p); p += json.length;
out.writeUInt32LE(bin.length, p); p += 4;
out.writeUInt32LE(0x004e4942, p); p += 4;
bin.copy(out, p);

const outPath = outArg ?? join(dirname(glbPath), basename(glbPath, '.glb') + '_textured.glb');
writeFileSync(outPath, out);
console.log(`wrote ${outPath} (${(total / 1048576).toFixed(1)} MB, ${gltf.images.length} images, ${gltf.materials.length} materials)`);
