// Embeds the exported PNG textures into the glTF binary so the model and its
// textures travel as a single .glb file.
//
//   node scripts/embed-textures.mjs <model.glb> <textureRoot> [out.glb]
//
// CUE4Parse-Conversion writes material placeholders without image data; the
// textures exist as separate PNGs, so they are appended here as new bufferViews.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';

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
const textureIndex = new Map();
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.toLowerCase().endsWith('.png')) textureIndex.set(entry.name.toLowerCase(), full);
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
    const jsonPath = join(glbDir, candidate);
    if (!existsSync(jsonPath)) continue;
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
        if (diffuse) return { diffuse, normal };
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

// Which PNGs are needed, decided from the material names in the glb.
const needed = new Map();
for (const material of gltf.materials ?? []) {
  const { diffuse, normal } = resolveTextures(material.name);
  if (!diffuse) { console.warn(`no diffuse texture for ${material.name}`); continue; }

  material.userData = { ...(material.userData ?? {}), textures: { diffuse, normal } };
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
