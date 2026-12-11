// Per-character look settings for viewer.html.
//
// Wuthering Waves exports name their materials after the body part
// (MI_<model>_Hair, _Bangs, _Face, _Eye, _Up, _Down, ...), so the shader
// set-up in the viewer is the same for everyone and only these numbers change.
// A model without a profile here gets DEFAULT_PROFILE: an honest render of the
// exported textures with no colour corrections tuned for someone else.
//
// Adding a character: copy the Changli entry, change `match` to a piece of the
// model's file name, and tune the values against a game capture
// (tools/measure/shoot.js).
//
// Every grade field, with the value used when it is left out:
//   rim 0.2      strength of the silhouette light
//   grade 1      saturation of the albedo (0 = grey, 1 = as exported)
//   tint [1,1,1] colour multiplier (hair warmth, for instance)
//   cool 0.15    how much the shaded side takes coolTint
//   coolTint     [0.92, 0.95, 1.08]
//   pale 0       brightens near-white fabric
//   blue 0       pushes near-white fabric towards ice blue
//   neutral 0    strips a colour cast from near-white fabric
//   skin 0       pulls peach skin towards porcelain
//   tip 0        hair-tip colour wash (with tipLow/tipHigh, metres from the
//                head joint, and the profile's tipColor)
//   strand 0     keeps the pale strands of the hair cool white
//   pastel 0     softens the hair colour towards pastel
//   metal 0      turns mid-grey fittings blue-grey (1 for clothing)
//
// Grade keys are tried in the order written; the first whose pattern occurs
// in the material name wins, `default` catches the rest.

export const DEFAULT_PROFILE = {
  id: 'default',
  label: 'default',
  tipColor: 0xa9b9e4, // sRGB hex (THREE.Color); arrays elsewhere are linear
  // Warm shade on the face, so the fringe shadow is rose rather than grey.
  // Same value as Changli's: the game lights every resonator the same way.
  faceShadeTint: [1.06, 0.9, 0.93],
  // Cast shadow on the face (the face is the only mesh that receives one).
  // The game shades faces with an SDF map, so a hard shadow map patch reads
  // wrong: only the hair casts, at reduced strength, with a widened edge.
  //   casters    material names whose meshes cast onto the face
  //   intensity  0 = no cast shadow, 1 = full shadow-map shadow
  //   radius     PCF filter radius in shadow-map texels (soft edge)
  // Profiles without faceShadow keep the full-strength, every-mesh shadow.
  faceShadow: { casters: /Hair|Bang/, intensity: 0.35, radius: 3 },
  // Only the corrections that came from the export pipeline or the game's
  // lighting, not from one character's design, are on by default:
  //   skin     the exported albedo is peachier than the game's porcelain skin
  //   neutral  near-white cloth carries a lavender cast the game does not show
  //   cool     shaded cloth takes the stage's cool ambient
  // Hair colour, ice-blue fabric and hair tips stay per-character.
  // Keys match by substring, so 'Bang' also covers 'Bangs' and 'Bang01'.
  grades: {
    Bang: { rim: 0.25 },
    Hair: { rim: 0.25 },
    Face: { cool: 0, skin: 0.3 },
    Eye: { cool: 0 },
    // effects, stars, glass: as exported
    XingStar: {},
    Fx: {},
    Alpha: {},
    Glass: {},
    // Up, Down, Cloth, Skirt, Cloak, Hand, Leg...: clothing and body
    default: { cool: 0.18, neutral: 0.5, skin: 0.35, metal: 1 },
  },
};

export const PROFILES = [
  {
    id: 'changli',
    label: 'Changli',
    // matches R2T1ChangLiMd10011*.glb
    match: /ChangLi/i,
    // Icy blue-white, as in m2-res_1080p.mp4; 0x6a6f9e at 0.9 turned the
    // braids and the ends periwinkle.
    tipColor: 0xa9b9e4,
    faceShadeTint: [1.06, 0.9, 0.93],
    grades: {
      // Coral hair: the exported albedo is already the right salmon, so the
      // hair is only nudged warm. Live game capture: #f59a97 on the crown.
      Bangs: { rim: 0.3, tint: [1.12, 1.08, 1.05], cool: 0.45, coolTint: [1.0, 0.86, 0.90], tip: 0.5, tipLow: -0.08, tipHigh: 0.02, strand: 1, pastel: 0.45 },
      Hair: { rim: 0.3, tint: [1.12, 1.08, 1.05], cool: 0.45, coolTint: [1.0, 0.86, 0.90], tip: 0.5, tipLow: -0.46, tipHigh: -0.22, strand: 1, pastel: 0.45 },
      Face: { cool: 0, skin: 0.3 },
      Eye: { cool: 0 },
      // "Up" carries the white dress *and* the skin, so the ice-blue cast is a
      // low-saturation mask in the shader (blue) rather than a flat tint.
      Up: { cool: 0.18, coolTint: [0.86, 1.0, 1.12], pale: 0.4, blue: 0.8, neutral: 0.75, skin: 0.45, metal: 1 },
      Down: { cool: 0.24, pale: 0.4, blue: 0.8, neutral: 0.55, skin: 0.45, metal: 1 },
      Cloth: { cool: 0.24, pale: 0.4, blue: 0.7, neutral: 0.55, metal: 1 },
      default: { cool: 0.24, pale: 0.4, blue: 0.7, neutral: 0.55 },
    },
  },
];

const BASE_GRADE = {
  rim: 0.2, grade: 1, tint: [1, 1, 1], cool: 0.15, coolTint: [0.92, 0.95, 1.08],
  pale: 0, blue: 0, neutral: 0, skin: 0, tip: 0, tipLow: 0, tipHigh: 0,
  strand: 0, pastel: 0, metal: 0,
};

// `?profile=<id>` wins, then the first profile whose pattern occurs in the
// model path, then the default.
export function profileFor(modelPath, requested) {
  if (requested) {
    if (requested === DEFAULT_PROFILE.id) return DEFAULT_PROFILE;
    const byId = PROFILES.find((p) => p.id === requested);
    if (byId) return byId;
  }
  return PROFILES.find((p) => p.match.test(modelPath)) ?? DEFAULT_PROFILE;
}

// The full set of grade values for one material name.
export function gradeOf(profile, materialName) {
  const grades = profile.grades ?? {};
  const key = Object.keys(grades).find((k) => k !== 'default' && materialName.includes(k)) ?? 'default';
  return { ...BASE_GRADE, ...(grades[key] ?? {}) };
}

// Internal folder / model codename -> official in-game English name.
const CHARACTER_NAMES = {
  Aimisi: 'Aemeath',
  AimisiGD: 'Aemeath (Mecha)',
  Anke: 'Encore',
  Anna: 'Anna',
  Aogusita: 'Augusta',
  Baer: 'Baer',
  BaiLian: 'Baizhi',
  Bulante: 'Brant',
  Buling: 'Buling',
  Calbrena: 'Galbrena',
  ChangLi: 'Changli',
  Chun: 'Camellya',
  Daniya: 'Denia',
  DengDeng: 'Lumi',
  FeiBi: 'Phoebe',
  Fuludelisi: 'Fleurdelys',
  Fuluoluo: 'Phrolova',
  Jiabeilina: 'Galbrena',
  Jianxin: 'Jianxin',
  Jingran: 'Jingran',
  Jinxi: 'Jinhsi',
  Jiyan: 'Jiyan',
  Jueyuan: 'Verina',
  Kakaluo: 'Calcharo',
  Kamola: 'Carlotta',
  Kanteleila: 'Cantarella',
  Katixiya: 'Cartethyia',
  Lili: 'Lili',
  Lingyang: 'Lingyang',
  Linnaea: 'Lynae',
  Linnai: 'Lynae',
  Lucy: 'Lucy',
  Luhesi: 'Luuk Herssen',
  Luokeke: 'Roccia',
  Luosela: 'Lucilla',
  Lupa: 'Lupa',
  Maxiaofang: 'Chixia (CBT)',
  Micai: 'Micai',
  Mone: 'Mornye',
  PlayerFemale: 'Rover (Female)',
  PlayerMale: 'Rover (Male)',
  QianXia: 'Chixia',
  Qingxiao: 'Qingxiao',
  Qiushui: 'Aalto',
  Qiuyuan: 'Qiuyuan',
  Rebecca: 'Rebecca',
  Sanhua: 'Sanhua',
  ShenXin: 'Xinyuehu (Awakened)',
  Shouanren: 'Shorekeeper',
  Suisui: 'Suisui',
  Suoming: 'Suoming',
  Taidaonv: 'Chisa',
  Taohua: 'Taohua',
  Xiakong: 'Ciaccona',
  XiangLiYao: 'Xiangli Yao',
  Xigelika: 'Sigrika',
  Xin: 'Xinyuehu',
  Xuanling: 'Xuanling',
  Yangyang: 'Yangyang',
  Yangyangwumao: 'Yangyang (No Hat)',
  Yinlin: 'Yinlin',
  YouHu: 'Youhu',
  Younuo: 'Iuno',
  Yuanwu: 'Yuanwu',
  Zanni: 'Zani',
  Zhezhi: 'Zhezhi',
};

export function characterName(modelPath, fallback) {
  const m = /R2T1([A-Za-z]+?)Md(\d+)/i.exec(modelPath);
  if (!m) return fallback;
  const [, rawCode, variant] = m;
  const key = Object.keys(CHARACTER_NAMES).find((k) => k.toLowerCase() === rawCode.toLowerCase());
  const base = key ? CHARACTER_NAMES[key] : rawCode;
  if (variant === '20011') return `${base} (Skin)`;
  return base;
}
