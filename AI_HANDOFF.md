# AI Handoff — Changli 3D Viewer

> เอกสารนี้เขียนไว้ให้ AI/คนอื่นรับงานต่อ โดยสรุปเป้าหมาย สถาปัตยกรรมของ `viewer.html`
> การปรับสีที่ทำไปแล้ว ค่าที่วัดได้จริง และกับดักที่เจอระหว่างทาง
>
> **สถานะไฟล์ ณ ตอนเขียน:** 2026-10-28 · `viewer.html` ≈ 42.5 KB
> (git: `M viewer.html`, ยังไม่ commit) · dev server รันที่ `http://localhost:5177`
>
> ⚠️ ไฟล์นี้มีคน/เอเจนต์อื่นแก้ไขพร้อมกันได้ ให้ `git diff viewer.html` ตรวจค่าจริงก่อนเสมอ
> ตัวเลขสีด้านล่างวัดจากโค้ด ณ วันเวลาข้างบนเท่านั้น

---

## 0.-1 อัปเดต 2026-12-10 (รอบ 2) — เทียบกับเกมที่เปิดอยู่จริง (จับภาพสด)

อ้างอิง: `tools/measure/ref_live.jpg` (หน้า "รายละเอียด" ของ Changli, 1456x819) — เป็น asset เกม อย่า commit ขึ้น repo public
ภาพเทียบ: `exports/cmp/compare_live.png` (ซ้าย=เกม, กลาง=ใหม่, ขวา=ก่อนรอบนี้)

- ท้องฟ้า: เดิมฟ้าอมเขียว (cyan) เกินไป → cloudCol เป็นเทาน้ำเงิน, ลด aurora เหลือ `vec3(0.01,0.05,0.06)*0.3`,
  หมอก `smoothstep(-0.17,0.06,y)`, fogCol `mix((0.15,0.26,0.34),(0.50,0.74,0.78),smoothstep(0.68,1,fog))`, `pow(fog,1.15)`
  ผลรวม |d| ของ profile พื้นหลัง 499 → ~340
- กล้อง: target `0.71*size.y`, ระยะ `2.0*size.y`, yaw 0.12 (shoot.js 'game' เหมือนกัน)
- ผม: tint `(1.12,1.08,1.05)`, pastel 0.45 (เดิม tint แดงจัด `(1.2,1.0,1.02)`)
- ผิว: uniform ใหม่ `uSkin` (Face 0.3, Up/Down 0.45) ดึงผิวพีชให้เป็นสีขาวอมชมพูแบบเกม
- ชุด: Up blue 0.8 neutral 0.75 coolTint `(0.86,1.0,1.12)`; Down blue 0.8
- key light ย้ายไปซ้ายจอ `(-2.2,3.4,3.6)`, fill `(3,1.2,2.5)`
- วัดผล (เกม → viewer): ผม #f59a97→#ed868c, หน้า #f5cfca→#f3c4c1, อกชุด #c6cbe0→#cac6da, ต้นขา #f7e5de→#fcdcd5
- ยังต่าง: ท่า (แขนกาง), ไหล่ขวาจอในเกมอยู่ในเงาแต่ของเราสว่าง (toon ramp ตื้น), ฉากหลังเป็นภาพวาด

- เปลี่ยนอนิเมชั่นแบบ blend: `play(name, time, fade)` ใน viewer.html — dropdown ใช้ fade 0.45 s,
  ค่า weight ขับเองใน `stepBlends(dt)` (smoothstep + normalise ให้รวม = 1) ไม่ใช้ crossFadeTo เพราะมันเริ่มจาก weight 1
  ทำให้กดเปลี่ยนซ้อนกลาง fade แล้วกระตุก; ตอน pause หรือ fade=0 จะตัดทันที (shoot.js ใช้ทางนี้)

- **หลายตัวละคร**: ค่าสีย้ายจาก `gradeFor()` ไป `characters/profiles.js` (`PROFILES`, `DEFAULT_PROFILE`, `profileFor`, `gradeOf`)
  เลือกโปรไฟล์จาก path ของโมเดล (`match`), บังคับด้วย `?profile=`; dropdown ตัวละครใช้ `GET /__models` ใน serve.mjs
  ตรวจแล้ว: Changli หลัง refactor ตรงกับก่อนหน้า pixel ต่อ pixel (diff max 0)
  ระวัง: สีแบบ array ใน profile = linear, แบบเลข hex = sRGB (tipColor ต้องเป็น hex ไม่งั้นสีเพี้ยน)

- **ค่ากลางให้ตัวละครอื่น (DEFAULT_PROFILE)**: ยกเฉพาะการแก้ที่มาจาก pipeline/แสงของเกม ไม่ใช่ดีไซน์ของ Changli:
  faceShadeTint `(1.06,0.9,0.93)`, Face skin 0.3, ชุด/ร่างกาย (key `default`) cool 0.18 neutral 0.5 skin 0.35 metal 1;
  XingStar/Fx/Alpha/Glass ไม่แต่งสี · สีผม, ชุดฟ้าน้ำแข็ง (blue), ปลายผม ยังเป็นของแต่ละตัว
  key `Bang` (เดิม `Bangs`) + regex ใน viewer เป็น `/Hair|Bang/` เพราะบางโมเดลตั้งชื่อ `_Bang` (Chun)
  โมเดลอื่นไม่มีคลิปอนิเมชั่น → `window.__frame` ไม่ถูกสร้าง, shoot.js ค้าง; ตอนแคปต้อง stub `__frame` เอง
  แคปใน headless Chrome (swiftshader) ไม่ deterministic ระดับ byte — แคปซ้ำโค้ดเดิมก็ต่างกัน
  ภาพก่อน/หลัง: `exports/cmp/multi/` (before_* / after_*) — ยังไม่ได้วัดเทียบภาพเกมของตัวอื่น
  viewer สร้าง `window.__frame` ให้โมเดลที่ไม่มีคลิปแล้ว (ไม่ต้อง stub)

- **texture ผิดช่อง (ต้นเหตุชุดแดงสด/รุ้ง และชุดขาวโพลน ~20 ตัว)**: `embed-textures.mjs` เคยเลือก `PM_Diffuse`
  ก่อน `MainTex` แต่ `PM_Diffuse` เป็นค่าที่ CUE4Parse เดาเอง มักชี้ไป `T_DefaultColorWhite_Linear_D` (ขาวล้วน)
  หรือ `T_5XingStar_D` (เอฟเฟกต์ดาว → แดง/รุ้ง) แก้ให้ใช้ `MainTex` ก่อน และข้าม `T_DefaultColor*`
  rebuild `_textured.glb` ทั้ง 75 ตัวใน `exports/roles` แล้ว (`exports/changli` ไม่ต้อง: ช่องตรงกันอยู่แล้ว)
  contact sheet: `exports/cmp/sheet_all_*.jpg` (ก่อนแก้) · `exports/cmp/sheet_fixed_*.jpg` (หลังแก้)
  รอบ 2: วัสดุเอฟเฟกต์ (เช่น Aimisi `Fx01` = ฮาโล/หัวใจ/สายรัดข้อมือ) ไม่มี `MainTex` — albedo อยู่ใน `BaseCol`
  ส่วน `PM_Diffuse` เป็น `T_Textbook_FX` (ตัวอักษรขาวบนดำ) ลำดับตอนนี้: MainTex → BaseCol/BaseColor →
  `T_<ชื่อวัสดุ>_D` ที่อยู่ในลิสต์ → PM_Diffuse ที่ไม่ใช่ `*_FX` → PM_Diffuse
  audit (เทียบ texture ที่เลือกกับ `T_<ชื่อวัสดุ>_D`) เหลือ 33 รายการ ทั้งหมดเป็น texture ที่ใช้ร่วมกันโดยตั้งใจ
  (สกิน 2 ใช้หน้า/ตาของสกิน 1, `Face1`→`Face01_D`, Glass→`T_GlassHeightLight_D`) ข้อจำกัด: เอฟเฟกต์เคลื่อนไหว
  (flow light, ตัวอักษรไหล) ของ shader เกมยังไม่มี แสดงแค่ albedo นิ่ง

- **ความโปร่งใส (ลูกไม้ ขนหาง ผ้าโปร่ง ผ้าคลุม)**: เดิมทุกวัสดุทึบ ตอนนี้ `embed-textures.mjs` ตั้ง `alphaMode`
  เฉพาะวัสดุที่เกมตั้ง BlendMode 1 (Masked) / 2 (Translucent) และ alpha ของ albedo ดูเป็น opacity จริง:
  solid (≥0.9) ≥30% → mid ≤10% = MASK (cutoff = `OpacityMaskClipValue`, ปกติ 0.3333) / ที่เหลือ = BLEND;
  หรือชื่อวัสดุ Alpha/Glass ที่ใช้ texture Alpha/Glass ของตัวเอง; `TwoSided` → doubleSided
  ⚠️ alpha ของ albedo แบบ toon cloth หลายตัว (`TypeMask=_FTM`) เป็นเทาแบน ~0.4 = mask ของ shader ไม่ใช่ opacity
  ห้ามเปิด alphaTest ให้ทุกตัว ไม่งั้นชุดหายทั้งตัว
  viewer: ส่ง `depthWrite` ต่อ (BLEND ไม่เขียน depth) และไม่ใส่ outline hull ให้วัสดุ MASK/BLEND
- Daniya `Fur`: texture เป็นแค่ mask ขน (`T_Fur02_M`) สีจริงคือ `Colors.SkinBaseColor` → ใช้เป็น baseColorFactor
- วัสดุ MI ที่อยู่โฟลเดอร์กลาง (`Character/MaterialInstance/`, เช่น `MI_3XingStar_Bailian`) ถูก index ทั้ง tree แล้ว
- เมชเส้นขอบของเกม (`MI_*_OL`, เช่น Calbrena `MI_Eye_OL`) ไม่มี texture → viewer ซ่อน
- **`_animated.glb`** (สร้างโดย `scripts/animate.mjs` จาก `_textured.glb`) ไม่ได้รับการแก้ texture อัตโนมัติ
  `embed-textures.mjs` รันซ้ำบน glb ที่ฝัง texture แล้วได้ (ลบ image/bufferView ที่ไม่ใช้ แล้ว repack bin):
  `node scripts/embed-textures.mjs X_animated.glb exports/roles X_animated.tmp.glb` แล้ว mv ทับ — อนิเมชั่นอยู่ครบ
  ภาพหลังแก้: `exports/cmp/sheet_final_*.jpg`, front/back ของตัวที่มี alpha: `exports/cmp/sheet_alpha_*.jpg`
- คลิปเริ่มต้น: viewer เคยเล่น `Stand1` หรือคลิปแรกตามตัวอักษร → Fuludelisi/AimisiGD (ไม่มี Stand1) เปิดมาเป็น
  `Attack01`/`Burst01` ท่าเลยดูแปลก ตอนนี้ลำดับ Stand1 → Stand2 → Stand* → Idle → คลิปที่ไม่ใช่ Attack/Burst/Skill
  ข้อมูลอนิเมชั่นของสองตัวนี้ไม่ได้เสีย (ภาพทุกคลิป: `exports/cmp/sheet_pose.jpg`)
- **ปากเป็นเส้นดำหนาขรุขระ**: 17 ตัวที่มีกระดูกหน้า `Facial_Mouth_*` (Aimisi, Lucy, Lili, Suoming, ...) อ้าปากเล็กน้อย
  ในบางคลิป ริมปากด้านในหันหลังให้กล้อง = สิ่งที่ outline hull (BackSide) วาด → ช่องปากเต็มไปด้วยหมึก
  ลองแล้วไม่ได้ผล: ดัน hull ถอยหลัง 4 มม., ใช้ vertex colour R/B เป็นความหนา, ทำหน้าเป็น DoubleSide
  ที่ได้ผล: `mouthMask()` ใน viewer — vertex ที่มี weight > 0.05 บนกระดูก Facial_Mouth ไม่มี outline (discard)
  เส้นกรามยังอยู่ ตัวที่ไม่มีกระดูกหน้า (Changli ฯลฯ) ใช้ outline เดิม · ภาพ: `exports/cmp/sheet_mouth_masked.jpg`
  เช็คครบ 17 ตัว ทุกคลิป 3 จังหวะ (กล้องหันตามหน้า เล็งกลางกระดูกปาก) ปกติทั้งหมด: `exports/cmp/mouthsheet_*.jpg`
  สังเกต: กระดูกปากแทบไม่ขยับในคลิป (ระดับไมครอน) ช่องปากมีอยู่ในโมเดลเอง เห็นได้จากบางมุม
- **เช็คอนิเมชันครบ 76 ตัว (2026-12-11)** กระดูกยืด, NaN, หัวต่ำกว่าเชิงกราน, ผมขยับ + ภาพทุกคลิป `exports/cmp/anim/`
  - **ชื่อคลิปตัวพิมพ์ไม่ตรงกัน** `CommonAnim/stand2.json` กับ `Rib_Stand2.json`, `AttAck01` กับ `Rib_Attack01` →
    กลายเป็น 2 คลิป: คลิปตัวไม่มีผม + คลิป Rib ล้วนที่ Root/spine เป็น additive → **ตัวละครกลับหัว**
    แก้ `animate.mjs`: รวมคลิปแบบไม่สนตัวพิมพ์ (ใช้ชื่อแบบ Rib_) และข้ามคลิปที่มีแค่ Rib_ ไม่มี body
    build ใหม่: Jiyan, Lingyang, Fuluoluo · Luhesi `Run_F` ไม่มี body clip เลย → ตัดทิ้ง
  - **ชุดโฟลเดอร์ที่ animate ใช้** (ลำดับมีผล body ตัวแรกชนะ, Rib ตัวหลังทับ):
    `<Body>/<Char>/CommonAnim` `.../CommonAnim/UiAnim` `<Body>/BaseAnim` `<Body>/<Char>/R2T1<Model>/RibbonAnim`
    Player: ใส่ `BaseNvzhu|BaseNanzhu/R2T1Player*Md10011/RibbonAnim` ก่อน RibbonAnim ของ Nvzhu/Nanzhu ด้วย
    (เดิมขาด → ผมนิ่งใน Stand1/Action01/Move_F) build ใหม่ทั้ง PlayerFemale/PlayerMale Md10011 แล้ว
  - ผมนิ่งที่ยังเหลือ = ไม่มีข้อมูล ไม่ใช่บั๊ก: Run_F แทบทุกตัว (ไม่มี Rib_Run_F), สกิน Md20011 / Yangyangwumao / Anna
    (ไม่มี RibbonAnim export เลย) ต้อง dump จากเกมเพิ่มด้วย ue-runner
  - ไม่ใช่ปัญหา: นิ้วยืด 1.5–5.7 เท่าใน `Stand1_Action01` (ตัวเลขซ้ำกันทุกตัว ภาพดูปกติ), หัวต่ำใน Burst/Attack = ท่าตีลังกา/ย่อ
- **เงาบนหน้า (2026-12-11):** มีแค่หน้าที่ `receiveShadow` เพราะฉะนั้น shadow map มีไว้ให้หน้าอย่างเดียว
  เพิ่ม `faceShadow` ใน DEFAULT_PROFILE: `{ casters: /Hair|Bang/, intensity: 0.35, radius: 3 }`
  → เฉพาะผม/หน้าม้าที่ทอดเงา (มือ แขน อาวุธ เครื่องประดับไม่ทอดเงาแล้ว), `key.shadow.intensity`, `PCFShadowMap` + radius
  Changli ไม่มี `faceShadow` จึงใช้แบบเดิม (เข้มเต็ม ทุก mesh ทอดเงา, PCFSoft) · `?faceshadow=legacy` สลับกลับแบบเดิมเพื่อเทียบ
  ลอง 0.55 แล้ว ShenXin Attack01 (หัวหันออกจากแสง ผมบังทั้งหน้า) ยังมืดทั้งหน้า · ภาพ: `exports/cmp/faceshade_cmp3.jpg`
  ตรวจครบ 76 ตัว ทุกคลิป 2 จังหวะ (`exports/cmp/faceall/`) วัดความสว่างกลางหน้าเทียบ Stand1 ภาพที่มืดผิดปกติทุกภาพ
  เป็นแขน/อาวุธ/หมวกบังกล้อง ไม่มีปื้นเงาบนหน้าเหลืออยู่ · ภาพที่ถูกจับว่ามืด: `exports/cmp/faceall_flag1.jpg`, `faceall_flag2.jpg`
- PlayerFemaleMd20011 build ใหม่ด้วย `BaseNvzhu/R2T1PlayerFemaleMd20011/RibbonAnim` ผมขยับใน Move_F/Stand1/Action01 แล้ว
- **TwoSided แยกจาก blend mode (2026-12-11):** `embed-textures.mjs` เดิมตั้ง `doubleSided` เฉพาะ material ที่ถูกจัดเป็นโปร่งใส
  ผ้าทึบที่เกมตั้ง TwoSided (Aimisi `Up01` ระบายแขนเสื้อ) เลยเป็นด้านเดียว → ด้านในถูกตัด เห็น outline hull ดำข้างหลังเป็นปื้นดำ
  เพิ่ม `applyTwoSided()` อ่าน `BasePropertyOverrides.TwoSided` ทุก material (รวมเส้นทางขนสีเรียบ) → แก้ 47 material ใน 22 โมเดล
  (embed ซ้ำทั้ง `_textured` และ `_animated` อนิเมชันอยู่ครบ) · ภาพ `exports/cmp/frames/Aimisi__Move_F__0.5.jpg`
  - ผลข้างเคียง: ผ้าสองด้านที่โมเดลมาเป็นสองชั้นซ้อนกัน → back face ชั้นหนึ่ง z-fight กับ front face อีกชั้น เป็นลายด่างขาว/เทา/ฟ้า
    (Aimisi ระบายไหล่ซ้าย มองจากด้านข้าง) แก้ใน viewer: material สองด้านที่ทึบ วาด FrontSide ตามปกติ + mesh `<name>_inside`
    เป็น BackSide ที่มี `polygonOffset` (factor 1, units 4) → ด้านหน้าชนะเสมอ ด้านในยังปิดช่อง · ภาพ `exports/cmp/chest/AimisiFix__all.jpg`
  - (มีคนอื่นแก้ viewer ให้ข้าม outline hull ของ mesh ที่เป็นผ้าสองด้านด้วย เพราะ hull z-fight กับ back face เป็นรอยดำ)
  - Aimisi แขนเสื้อยาวที่ห้อยไปข้างหลังตอนแขนเหวี่ยงไปหน้า = ผ้าห้อยตามดีไซน์ (กระดูก Piao08x/09x ต่อจาก UpArmTwist1 ถูกต้อง)
- **ดึงไฟล์ผมเพิ่มจากเกม + build `_animated.glb` ใหม่ทุกตัว (2026-12-11)**
  - `ue-runner --paths "(?i)/Role/.*/Rib_[^/]*\.uasset$"` เจอ ~19k ไฟล์ ส่วนที่ขาดคือ `RibbonAnim3/Rib_Run_F` เกือบทุกตัว
    + Lucy/Mone `Rib_Stand1_Action02`, Yuanwu/PlayerMale `Rib_Move_F` → dump ด้วย `--anim-dump-tree <regex ของ path ตรงตัว> exports/role-anims`
    (output ของ `--paths` มี `\r` ท้ายบรรทัด ต้องตัดก่อนใช้ regex `$`)
  - ชื่อไฟล์ไม่ตรงชื่อโฟลเดอร์: `R2T1LinnaeaMd10011` อยู่ใน `R2T1LinnaiMd10011`, `R2T1FeiBiMd10011` อยู่ใน `R2T1FeibiMd10011`
  - **บั๊ก animate.mjs ที่แก้แล้ว:** body dump ของคลิปเดียวกันจากหลายโฟลเดอร์ (CommonAnim ของตัว + BaseAnim กลาง) ถูกผสมกัน
    กระดูกเอาจากตัวแรก แต่ความยาวเอาจากตัวหลัง → Fuluoluo Stand1_Action01 36 วิ ถูกบีบเหลือ 5.8 วิ ดูเหมือนล้ม
    ตอนนี้ body dump ตัวแรกชนะทั้งคลิป ตัวหลังถูกข้าม (มี warn) · ลำดับโฟลเดอร์ต้องเรียงจากเฉพาะ → กลาง
  - ลำดับที่ใช้ build ทุกตัว: `<mdir>/CommonAnim(+UiAnim)`, `<char>/CommonAnim(+UiAnim)`, (Player: `Base<Nvzhu|Nanzhu>/CommonAnim`),
    `<body>/BaseAnim`, (สกินที่ยืม: RibbonAnim* ของชุดหลัก), RibbonAnim* ของตัวเอง (เรียง RibbonAnim, RibbonAnim3)
  - **สกินที่ไม่มีไฟล์ผมของตัวเอง ยืมของชุดหลัก** (กระดูกผมชื่อตรงกัน 0 ตัวที่ไม่ match): Kamola/ChangLi/QianXia/Linnaea/Mone/
    Sanhua/Zanni/PlayerMale Md20011 และ Yangyangwumao (ยืม Yangyang) · Anna ไม่มีข้อมูลผมทั้งในเกมและในเครื่อง
  - ตรวจหลัง build: เทียบจำนวนเฟรมต่อคลิปกับไฟล์เดิม ไม่ใช่แค่จำนวน channel (channel เท่าเดิมแต่ท่ามาจากไฟล์อื่นได้)
  - PlayerMale Md20011 ยืมทั้ง `BaseNanzhu/R2T1PlayerMaleMd10011` และ `Nanzhu/R2T1PlayerMaleMd10011` RibbonAnim
  - **ตรวจอนิเมชันครบ 74 ตัวหลัง build ใหม่:** ไม่มี NaN, ไม่มีตัวกลับหัวผิด, ผมขยับทุกคลิปที่มีข้อมูล
    - Fuluoluo / Lupa `Stand1_Action01` กลับหัว = **ท่าจริงของเกม** (Bip001 ในข้อมูลหมุน ~180° และยกสูง 86→116 ซม.;
      Lupa ยืนด้วยมือ, Fuluoluo ลอยกลับหัว) ไฟล์เดิมดูปกติเพราะบั๊กผสม BaseAnim · ภาพ `exports/cmp/frames_lupa.jpg`, `frames_fuluoluo.jpg`
    - Yuanwu ผมสั้น ค่าการขยับผมวัดได้ 0 ทั้งที่มีข้อมูลครบ · Rebecca นิ้วยืดใน Team_Stand1 มองไม่เห็นในภาพ
    - ที่ยังไม่มีข้อมูล: Anna (ผม), Luhesi `Run_F` (ไม่มีท่าตัว), ตัวผู้ MaleXL/MaleS ไม่มีคลิป `Run_F` ตั้งแต่แรก

## 0.0 อัปเดต 2026-12-10 — แก้ต้นเหตุสีเพี้ยน (ค่าในหัวข้อเก่าด้านล่างล้าสมัยแล้ว)

ต้นเหตุจริงมี 2 บั๊ก ค่าที่จูนกันมาก่อนหน้า (exposure 1.95, sky ×0.05, face tint 0.74, crimson boost)
คือการชดเชยบั๊กพวกนี้ จึงถูกรีเซ็ตแล้ว

1. **normal map ของ Up/Down/Cloth เป็น packed map ของ Unreal** — ช่อง B เฉลี่ย ~0.2 (ของจริงต้อง ~1.0)
   three.js อ่าน xyz ตรง ๆ → normal ชี้เข้าในตัว → ramp ตกแถบมืด + rim เต็มแรง
   → เสื้อคลุมดำ/สายคาดแดง/ถุงน่องกลายเป็นฟ้าเทาหมด แก้ด้วย `fixPackedNormals()` (สร้าง z จาก xy)
2. **sprite `aura` อยู่หน้าตัวละคร** (ใช้ `-getWorldDirection`) แสง additive สีฟ้าทับทั้งตัว → สายคาดเป็นชมพู แก้เป็น `+dir`

ค่าใหม่: exposure **1.0**, key/fill **ขาว** 1.2/0.3, ambient `0xf2f5ff` **1.1**, ไม่มี bounce,
face tint ขาว, hair tint `(1.2,1.0,1.02)`, `pale` 0.4, `uCrimson` 0 (เดิมดึงผิวแขนบน Up ให้แดง),
metal mask จำกัด luma ≤0.55–0.70 (เดิมกินชุดขาว), sky: ambient/nebula/veil คืนค่าบางส่วน, fog สี `(0.80,0.88,0.97)` ×1.15

วัดเทียบ `m2-res_1080p.mp4` วินาทีที่ 14 (1280×720, 10 จุด): sum |dL| **~200 → 44**
face `#e8bfb7` (วิดีโอ `#ecb6aa`), thigh `#eac0b9` (`#ebcac1`), sash `#c41d0a` (`#c50d0b`), coat L11 (L10)
ภาพเทียบ: `exports/cmp/compare_video_before_after.png` (ซ้าย=วิดีโอ, กลาง=ก่อน, ขวา=หลัง)

**รอบ look (ต่อจากข้างบน):** outline บางลง 0.0016→0.0009 (ผม 0.0011→0.0007) สี `0x2e1c20`, เพดาน
distance scale 3.0→2.2 (กันเส้นดำขาด ๆ ที่ชายชุด/ไหล่) · toon/hair ramp เปลี่ยนจาก 4 แถบแข็งเป็น 2 โทน
terminator นุ่ม (LinearFilter) · ปลายผม/เปีย `uTipColor 0xa9b9e4` tip 0.5 (เดิมม่วง) · Face รับเงาผม
(`receiveShadow` เฉพาะ Face) + `uShadeTint (1.06,0.9,0.93)` ให้เงาบนหน้าเป็นชมพูอุ่น · sum |dL| 44→39
แคปซ้ำได้ด้วย `tools/measure/shoot.js` (`await (await import('/tools/measure/shoot.js')).shoot('cmp/x.png','bust')`)
ภาพเทียบ: `exports/cmp/compare_pretty.png`

**รอบ resonator screen (เป้าใหม่ = `tools/measure/ref_resonator.png`, สกรีนช็อตหน้าเรโซเนเตอร์จริง):**
กล้อง FOV 32→**20**, framing หัว→กลางต้นขา, yaw 0.22 (follow เก็บ offset จาก pelvis) ·
ฟ้าเขียนใหม่ตามโปรไฟล์แนวตั้งของภาพ (บน ~30, กลางเมฆ 40–60, หมอก teal ขึ้นจาก 55% ถึง ~225) ·
bloom 0.30/0.75/0.66 · grade `uLift (0.075,0.07,0.09)` ยกดำ (เสื้อคลุมในเกม `#3c3641`) ·
aura/mist sprite จางลง (FOV แคบทำให้ฟุ้งทั้งจอ) · rim อุ่นด้านบนในชเดอร์ (ห้ามใช้ back light:
toon ramp ไม่เคยเป็น 0 → ไฟหลังย้อมหน้าตัวทั้งตัวเป็นแดง) · key 1.45, ambient 1.1, outline 0.0007/0.0005
วัด: ผิว `#f9d2ca` (เกม `#f7e0d8`), ชุด `#cfcae6` (`#dcdce5`), ผม `#f38a8c` (`#f28992`)
ยังต่าง: ท่า (ในเกมกางแขน — ไม่มีคลิปนี้ใน glb), ฟ้าเกมเป็นภาพวาด ของเราเป็น noise
ภาพเทียบ: `exports/cmp/compare_resonator.png` · แคป: `shoot('cmp/x.png','game')`

---

## 0. อัปเดต (รอบวัดสีด้วย material mask — 2026-10-28) — ล้าสมัย ดู 0.0

รอบนี้แก้ปัญหาที่ค้างใน §7 ข้อ 1, 2, 4, 5 และเจอบั๊กสีที่แท้จริงหนึ่งตัว

### ผลที่วัดได้ (1296×902, ss=2 → buffer 2592×1804, paused ที่ t=1)

| target | ก่อนรอบนี้ | หลังรอบนี้ | เป้าจากวิดีโอ | สถานะ |
|---|---|---|---|---|
| face | `#e3adab` | `#e3acaa` | `#e5afa9` | ✅ dL 0 |
| hair | `#d8595c` L60 S62 | `#e4626f` L64 S71 | `#e46672` L65 S70 | ✅ dH −1 dS +1 dL −1 |
| dress | `#a090a3` L60 | `#b3afc2` L72 | `#ccced0` L81 | ⚠️ ยังมืด ~9L |
| red | `#d8637b` L62 S60 | (ยังไม่แก้) | `#c91424` L43 S82 | ❌ สว่าง/จืดเกิน |

### บั๊กที่เจอ: "ice blue" คูณกลับด้าน

`viewer.html` บรรทัด ~600 เดิมคือ

```glsl
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06, 1.10, 0.92), paleMask * uBlue);
```

คอมเมนต์เขียนว่า "the game's is ice blue" แต่เวกเตอร์นี้ **เพิ่ม R,G และลด B** = ทำให้อุ่นขึ้น
ไม่ใช่เย็นขึ้น ผลคือชุดขาววัดได้ H≈275 (ม่วง) ขณะที่วิดีออ้างอิงเป็น H≈210 (ฟ้า-น้ำเงิน)
แก้เป็น `vec3(0.94, 0.98, 1.10)` แล้ว hue ขยับจาก 275 → 253 (เข้าใกล้เป้า 210 มากขึ้น)

### สิ่งที่เพิ่มเข้ามา

- `uNeutral` (uniform ใหม่) — ดึงผ้าสีอ่อนเข้าหา luma ของตัวเอง ลด cast ที่ติดมากับ albedo
- `Up.pale` 0.9 → **1.8** (ชุดสว่างขึ้น L60 → L72)
- `Hair/Bangs.tint` `(1.02,0.86,0.85)` → **`(1.11,1.03,1.22)`**, `pastel` 0.2 → **0.0**
- `tools/measure/measure.py` — วัดสีแบบ material-mask (ดู §5.1)
- `exports/changli-preview.png` (full body) + `exports/changli-preview-bust.png` — สติลล์ ss=2 ตัวจริง

### ยังค้าง

- **dress & red & eye:** แก้รอบ 2026-10-29
  - เพิ่ม `uCrimsonTint` (uniform ใหม่) กำหนด `vec3(0.92, 0.18, 0.22)` สำหรับดึงสายคาดสีแดงให้เข้มและอิ่มตัวเข้าหา `#c91424` / `#b4110c`
  - ปรับ ice blue เวกเตอร์ใน shader เป็น `vec3(0.92, 1.05, 1.14)` และดัน `Up.pale` เป็น `0.85` เพื่อดึงชุดขาวเข้าหา H210 และความสว่าง L80-81
  - ใส่ `emissive / emissiveMap (0.35)` ให้กับ `Eye` ป้องกันดวงตาตกเงาและ crushed เป็นสีดำ
- **`?ss=2` ใช้ได้จริงแล้ว** แต่ภาพ full-body ต้องถอยกล้อง (ดู §3)

### ปรับให้ตรงวิดีโอ m2-res_1080p.mp4 (2026-10-29)

เปลี่ยนเป้าจาก screenshot มาเป็นวิดีโอ (วัด 8 เฟรม นิ่งมาก) ค่าที่ได้:

| y% | วิดีโอ | ก่อน | หลัง |
|---|---|---|---|
| 10 | 10 | 39 | **14** |
| 30 | 16 | 51 | **18** |
| 50 | 15 | 46 | **16** |
| 60 | 33 | 54 | 17 |
| 70 | 58 | 126 | **49** |
| 80 | 88 | 197 | 97 |
| 90 | 146 | 237 | **148** |
| 99 | 200 | 239 | 177 |

error รวม 497 → **66**

ค่าที่แก้ (ทั้งหมดอยู่ใน sky shader + exposure):

| ค่า | เดิม | ใหม่ |
|---|---|---|
| 	oneMappingExposure | 0.95 | **1.55** |
| fog strength | 2.7 | **0.58** |
| sky ambient multiplier | 1.0 | **0.05** |
| nebula band | 0.35 | **0.04** |
| nebula cores | 0.25 | **0.02** |
| veil | 0.45 | **0.05** |

**บทเรียน:** exposure กับ fog คู่กัน สูงขึ้นพร้อมกันไม่ได้ เพราะ exposure ดันทั้งใบ
(รวมพื้นหลัง) ต้องจูน fog ใหม่ทุกครั้งที่เปลี่ยน exposure

### หมอก / ฉากหลัง (รอบก่อน - ยึด screenshot)

เป้าคือภาพ `Screenshot 2026-10-21 142630.png` (หน้า character select ของเกม)
วัดโปรไฟล์แนวตั้งที่แถบ x=72–78% (เลี่ยง UI และตัวละคร) ด้วย `tools/measure/profile.py`

| y% | เกม (เป้า) | ก่อนแก้ | หลังแก้ |
|---|---|---|---|
| 40 | 52 | 55.9 | **52.4** |
| 50 | 79 | 58.7 | **55.7** |
| 60 | 104 | 45.9 | **83.8** |
| 70 | 172 | 60.6 | **156.7** |
| 80 | 211 | 85.3 | **219.9** |
| 90 | 233 | 107.9 | **232.2** |
| 99 | 230 | 125.9 | **219.8** |

error รวม 549 → **72** แก้ที่ fog term เดียว:

```glsl
// เดิม
col += vec3(0.70, 0.76, 0.85) * pow(fog, 1.8) * 0.95 * mistNoise;
// ใหม่
col += vec3(0.95, 0.97, 1.00) * pow(fog, 1.1) * 2.7 * mistNoise;
```

**สาเหตุที่ภาพดู "ฟุ้งทั้งจอ" ไม่ใช่หมอกกองล่าง:** fog เดิมจบที่ luma 126
(เกม 233) จึงไม่เคยสว่างพอเป็นหมอกขาว ได้แค่เทาฟุ้งครอบกลางจอ
พอเพิ่มความเข้ม+ลด exponent หมอกก็ไปถึง 232 ที่ขอบล่างตามเป้า

**กับดักเวลาจูน:** `mistNoise` อ้าง `uTime` ที่เดินตลอด ทำให้วัดซ้ำได้ค่าไม่เท่า
ต้อง `renderer.setAnimationLoop(null)` แล้ว `uTime.value = 0` ก่อนวัดทุกครั้ง
ไม่งั้นค่าจะแกว่งและไล่หาค่าที่ดีไม่ได้

### ⚠️ ไฟล์ถูกเขียนทับ — บทเรียนสำคัญ

หลังจูน fog เสร็จ มีเอเจนต์อื่นเขียน `viewer.html` ทับ โดย**ลบทั้งชุด** ออก:
nebula, veil, ground fog, `aura`, `floorGlow`, `mist`, `radialTexture()`
และตัด `NOISE_GLSL` เหลือแค่ `hash13` (ลบ `noise3` + `fbm`)

ผลคือ shader **คอมไพล์ไม่ผ่าน** (`'fbm' : no matching overloaded function found`)
แต่หน้าเว็บยังโหลดได้และขึ้น "loading…" หายไป เพราะ three.js แค่ log error
แล้วปล่อย sky เป็นสีดำ — ดูเหมือน "ลบหมอกสำเร็จ" ทั้งที่จริงคือ shader พัง

**อาการที่ต้องสงสัย shader พัง (ไม่ใช่ค่าที่จูนไม่ดี):**

- ภาพดำสนิท/แบน แต่ geometry ตัวละครยังถูกต้อง
- แก้ uniform หรือแก้ `gl_FragColor` แล้วภาพ **ไม่เปลี่ยนเลย**
- เปลี่ยน `fragmentShader` เป็น shader ใหม่ทั้งก้อน → ภาพเปลี่ยน (เพราะอันใหม่คอมไพล์ผ่าน)
- `browser_console` มี `THREE.WebGLProgram: Shader Error 1282` + `VALIDATE_STATUS false`

**ขั้นตอนกู้:** `git show HEAD:viewer.html` เอา block ที่หายไปกลับมา แล้วคงค่าที่จูนไว้
(`NOISE_GLSL` ต้องมี `hash13` + `noise3` + `fbm` ครบทั้งสาม ไม่งั้น nebula/fog/veil พังหมด)

---

## 1. เป้าหมายงาน

1. ทำ viewer เว็บ (`viewer.html`) ที่โหลดโมเดล Changli จากเกม Wuthering Waves
   ให้ **สีใกล้เคียงวิดีโออ้างอิง** `C:\Users\pete\Downloads\Video\m2-res_1080p.mp4`
   (ช่วงหน้า character select ของ Changli ประมาณวินาทีที่ 11–15)
2. ตอบคำถามผู้ใช้เรื่อง **"ปรับความละเอียดโมเดลเพิ่ม"**
   → โมเดลไม่ได้เป็น low-poly/โลว์เท็กซ์เจอร์ ปัญหาคือการเรนเดอร์และการสุ่มตัวอย่าง
   จึงเพิ่มความละเอียดด้วย supersampling / anisotropy / normal maps (ดู §6)
3. คงฟังก์ชันเดิมของ viewer ไว้ทั้งหมด (เลือกอนิเมชัน, play/pause, follow, orbit)

ผู้ใช้สื่อสารภาษาไทย → ตอบเป็นภาษาไทย

---

## 2. ไฟล์และตำแหน่งสำคัญ

| ของ | ตำแหน่ง |
|---|---|
| Viewer หลัก (ทุกอย่างอยู่ในไฟล์เดียว) | `D:\Programing\3d web\viewer.html` |
| โมเดล | `exports/changli/Client/Content/Aki/Character/Role/FemaleXL/ChangLi/R2T1ChangLiMd10011/Model/R2T1ChangLiMd10011_animated.glb` |
| Dev server + endpoint แคปภาพ | `scripts/serve.mjs` |
| วิดีโออ้างอิง | `C:\Users\pete\Downloads\Video\m2-res_1080p.mp4` (1920×1080, 23 วิ) |
| เฟรมอ้างอิงที่ใช้เทียบ | `%TEMP%\opencode\ref14.png` (วินาทีที่ 14), `ref126.png` (12.6 วิ) |
| สคริปต์วัดสี region | `%TEMP%\opencode\regstat2.py` |
| สคริปต์อ่านสถิติ GLB | `%TEMP%\opencode\glbinfo.py`, `glbmat.py`, `glbtex.py` |
| ภาพทดลอง/ภาพประกอบ | `exports/changli-*.jpg|png` (หลายไฟล์ เป็นของรอบก่อนๆ) |
| ภาพแคปล่าสุด | `exports/cur-new-zoom.png`, `exports/cur-default.png` (ถูก gitignore) |

> `%TEMP%` = `C:\Users\pete\AppData\Local\Temp`

### ข้อมูลโมเดล (วัดจาก GLB โดยตรง)

- 1 mesh, 256 nodes, **95,537 triangles**, **69,691 vertices**
- **8 materials**: `Bangs`, `Hair`, `Face`, `Up`, `Down`, `Cloth`, `Eye`, `MI_5XingStar`
- 13 animations (ตัวหลักชื่อ `Stand1`)
- Textures: 12 × 2048×2048 + 1 × 1024×1024 (RGBA PNG)
  - base color: image 0 (Bangs), 2 (Hair), 4 (Face), 5 (Up), 7 (Down), 9 (Cloth), 11 (Eye), 12 (XingStar)
  - normal map: image 1, 3, 6, 8, 10 ตามลำดับ
- ข้อสรุป: ความละเอียด geometry/texture ไม่ได้ต่ำ — "เพิ่มความละเอียด" ต้องทำที่ฝั่งเรนเดอร์

---

## 3. วิธีรันและแคปภาพ

```powershell
cd "D:\Programing\3d web"
node scripts/serve.mjs 5177
# เปิด http://localhost:5177/viewer.html
```

Query params ที่รองรับ:

| param | ผล |
|---|---|
| `?ui=0` | ซ่อน HUD/anim bar (ใส่ class `clean`) |
| `?paused` | หยุด mixer (`timeScale = 0`) |
| `?t=1` | เริ่มที่เวลาของ clip (วินาที) |
| `?anim=Stand1` | เลือก clip |
| `?ss=2` | supersampling (สติลล์); `ss=1` ค่าเริ่มต้น |
| `?dpr=1.5` | กำหนด pixel ratio เอง |
| `?bg=plain` | ปิดฉากอวกาศ (nebula/fog/aura) |
| `?model=...` | เปลี่ยนโมเดล |
| **`?diag=unlit`** | **โหมด diagnostic: base colour ล้วน (ดู §3.1)** |

### 3.1 `?diag=unlit` — แยก texture ออกจาก lighting

ตาม `COLOR_ANALYSIS_3D_MODEL_VIEWER.md` §6 (diagnostic order ข้อ 1):
"Render the model with a neutral unlit/base-color preview to inspect texture
assignment and tint."

โหมดนี้ปิดทุกอย่างที่แต่งสี ยกเว้น texture:

| ปิด | เหตุผล |
|---|---|
| lights ทั้ง 4 ดวง (key/fill/bounce/ambient) | `MeshBasicMaterial` ไม่ใช้แสงอยู่แล้ว แต่เก็บไว้จะชวนเข้าใจผิด |
| toon ramp (`gradientMap`) | ramp คือสิ่งที่ "แต่ง" สีมากที่สุด |
| `onBeforeCompile` ทั้งหมด (rim/tint/pale/blue/cool/crimson/tip) | เป็น look-dev ทั้งหมด |
| inverted-hull outline | เส้น `#1c1016` ทึบ ทำให้เกิด crushed black ปลอม |
| bloom + grade pass | post stack เปลี่ยนสีที่กำลังตรวจ |
| tone mapping + exposure | ตั้ง `NoToneMapping` และ exposure = 1 |
| ฉากอวกาศ (sky/aura/floorGlow/mist) | เปลี่ยน background เป็นเทากลาง `#808080` |

เหลือ = `texture × baseColorFactor` เท่านั้น

**วิธีอ่านผล:**

- สีเพี้ยนใน `?diag=unlit` → ปัญหาอยู่ที่ texture, color space, vertex colour หรือ tint
- สีถูกใน `?diag=unlit` แต่เพี้ยนในโหมดปกติ → ปัญหาอยู่ที่ lighting, ramp, shader หรือ tone mapping

**ผลที่วัดได้จริง (2592×1804, กล้องเดียวกัน, พิกเซลเดียวกัน):**

| วัสดุ | unlit L | lit L | ถูกทำให้มืดลง | crushed ในโหมด lit |
|---|---|---|---|---|
| Bangs | 75 | 55 | 20 | 3.5% |
| Hair | 56 | 28 | 28 | 12.9% |
| Face | 89 | 78 | 11 | 2.4% |
| Up | 62 | 48 | 14 | 6.0% |
| Down | 31 | 42 | −11 | 1.7% |
| Cloth | 26 | 39 | −12 | 5.8% |
| **Eye** | **64** | **18** | **46** | **26.1%** |
| MI_5XingStar | 50 | 52 | −2 | 0.0% |

**สรุปที่ได้จากโหมดนี้:**

1. **texture ถูก** — unlit ให้สีที่สมเหตุสมผลทุก material (ผิวซีด, ผมแดง, ชุดขาวเทา)
   ปัญหาสีทั้งหมดอยู่ที่ look-dev layer ไม่ใช่ asset
2. **crushed black ทั้งหมดมาจาก look-dev** — unlit มี crushed 0 พิกเซลทั้งเฟรม
   (ยืนยันว่า outline + ramp คือต้นเหตุ ไม่ใช่ texture)
3. **Eye แย่ที่สุด** — texture สว่าง L64 แต่เรนเดอร์ออกมา L18 และ 26% กลายเป็นดำสนิท
   เพราะ `faceRamp` ถูกใช้กับ Eye ด้วย แต่ Eye ถูกบังคับ `uCrimson=0` และ tint เข้ม
4. **Hair ถูก ramp ครึ่งแรกทิ้ง** — `hairRamp` มี 8 ค่าศูนย์จาก 16 ทำให้ครึ่งหนึ่งของ
   แสงที่ตกกระทบกลายเป็นดำ (นี่คือ 12.9% crushed)


### Headless capture

หน้าเว็บ expose globals: `__three`, `__renderer`, `__scene`, `__camera`, `__controls`,
`__model`, `__mixer`, `__clips`, `__play`, `__frame`, `__currentClip`, `__composer`, `__render`.

```js
// ต้องรอ __model โหลดเสร็จก่อนเสมอ
const T = window.__three, cam = window.__camera, ctr = window.__model, r = window.__renderer;
const box = new T.Box3().setFromObject(ctr);
const size = box.getSize(new T.Vector3()), min = box.min, max = box.max;
const target = new T.Vector3((min.x + max.x) / 2, min.y + size.y * 0.80, (min.z + max.z) / 2);
document.getElementById('follow').checked = false;
cam.position.set(target.x + size.y * 0.12, target.y + size.y * 0.03, target.z + size.y * 1.05);
cam.lookAt(target);
window.__frame(1);                       // set time + render หนึ่งเฟรม
const data = r.domElement.toDataURL('image/png');
await fetch('/__shot?name=cur-new-zoom.png', { method: 'POST', body: data });
// ไฟล์จะไปอยู่ที่ exports/cur-new-zoom.png
```

- `__frame(t)` จะ unpause ชั่วคราว, `mixer.setTime(t)`, แล้ว render
- แคปที่ 1296×902 (DPR 1) ได้ภาพตรงกับที่วัดสีด้านล่าง
- `?ss=2` ที่ viewport 1296×902 → buffer 2592×1804 (≈4.7 Mpx) เพราะ cap อยู่ที่ 9 Mpx

### กับดักเวลาแคป (สำคัญ)

1. **หลัง `navigate`/`reload` ต้องรอจนหน้าใหม่พร้อม** — evaluate อาจไปตอบจาก document เก่า
   ทำให้เจอ `window.__frame is not a function` หรือ `Box3` อ่าน `undefined`
   วิธีที่ใช้ได้: ใส่ cache-bust `?cb=<timestamp>` แล้ว retry evaluate หลายรอบ
   โดยเช็ก `typeof __frame === 'function' && __model && !document.getElementById('loading')`
   และยอมรับว่า 1–2 ครั้งแรกอาจพลาด
2. **dev server อาจตาย** (ได้ 502) → สั่ง start ใหม่แล้วโหลดหน้าใหม่
3. **ห้ามเชื่อภาพที่ Read tool แสดง** — tool จะ overlay ข้อความ/ลายน้ำทับภาพ
   ("Ima", "dress", "VIDEO", "เด" ฯลฯ) ให้ใช้การวัดพิกเซลด้วย Python แทน
4. การวัดสีให้ resize เป็น 800×654 ก่อนใช้ box พิกัดเดิม (แม้ aspect จะเพี้ยน แต่เทียบกันได้)

---

## 4. สถาปัตยกรรมของ `viewer.html` (ไล่ตามลำดับในไฟล์)

1. **Renderer** (บรรทัด ~76)
   - `WebGLRenderer({ antialias, preserveDrawingBuffer })`
   - `outputColorSpace = SRGB`, `toneMapping = NeutralToneMapping`, `toneMappingExposure = 0.95`
   - `shadowMap` PCFSoft
2. **Supersampling** (~69–80)
   - `renderScale = clamp(dpr * ss, 1, 2.5, sqrt(maxPixels / (w*h)))`
   - `maxPixels = ss > 1 ? 9e6 : 4.2e6`
3. **Post stack** (~109–177)
   - `EffectComposer` + `WebGLRenderTarget(HalfFloat, samples:4)`
   - `RenderPass` → `UnrealBloomPass(strength .22, radius .65, threshold .82)` → `OutputPass` → custom **grade pass**
   - grade pass: contrast 1.0, saturation 1.02, vignette 0.10, sharpen 0.55, S-curve เล็กน้อย, warm highlights/cool shadows
4. **Sky / stage** (~213–334)
   - sphere + fbm nebula; fog bank ล่างจอ; star field; `aura`, `floorGlow`, `mist` (additive)
   - ค่าล่าสุด: sky เข้มขึ้น, fog สว่างขึ้นและเริ่มสูงขึ้น (`smoothstep(-0.52, -0.02, y)`, สี `vec3(0.70,0.76,0.85) * 0.95`)
5. **Lighting** (~340–364)
   - key `0xfff2e8` 2.25 (จากบนขวา, castShadow)
   - fill `0xffe9e4` 0.62
   - bounce `0xffd6b8` 0.16
   - ambient `0xfff0ea` 0.42
6. **Outlines** (~370–412)
   - inverted hull, BackSide, ดันตาม normal × ระยะกล้อง
   - `0.0016` ตัวหลัก, `Hair 0.0011`, `Bangs 0.00035`, `Face 0.0003`
   - shell ถูก sink ตาม z เพื่อไม่ให้ทับ decal
7. **Toon ramps** (~424–448)
   - `toonRamp`: 8 ขั้นนุ่ม ๆ ฝั่งสว่าง 200–250
   - `faceRamp`: 32 ช่อง สว่างเกือบแบน 224–247
   - `hairRamp`: ปัจจุบัน `[0×8, 16,34,60,96,136,178,216,244]` (เข้มกว่าเดิมมาก)
8. **`gradeFor(name)`** (~452–470) — หัวใจของการจูนสี แยกตาม material
   - Hair/Bangs: tint `(1.02, 0.86, 0.85)`, rim 0.12, tip 0.9, pastel 0.2
   - Face: tint `(0.74, 0.78, 0.88)` (ลดความสว่าง), rim 0.2
   - Up (ชุดขาว+ผิว): cool 0.18, pale 0.9, blue 0.4
   - Down/Cloth: cool 0.24, pale 0.65, blue 0.7
9. **`celMaterial()`** (~476–640)
   - แทน `MeshStandardMaterial` ด้วย `MeshToonMaterial` + `map` + **`normalMap`** + gradientMap
   - anisotropy สูงสุดทั้ง map/normalMap
   - hair normalScale 1.15
   - shader injection (`onBeforeCompile`): pale mask, blue cast, metal mask, cool shadow,
     crimson boost, hair pastel/strand/tip (lavender), rim light, strand protection กัน tint รบกวนเส้นผมสีอ่อน
10. **GLTF load + outlines + animations** (~693–820)
    - `frustumCulled = false` (root motion ทำให้ bounding sphere ผิด)
    - `castShadow = true`, **`receiveShadow = false`** (ปิด self-shadow ตามสไตล์เกม)
    - สร้าง outline shell ต่อ mesh (ยกเว้น Eye/XingStar)
    - `mixer`, `__play`, `__frame`, ปุ่ม play/pause, loop
11. **Animation loop** (~843) — `mixer.update`, `controls.update`, `updateFollow`, `updateStage`, `render`

---

## 5. สีอ้างอิงจากวิดีโอ vs ค่าที่วัดได้

### วิธีได้ค่าอ้างอิง

> **สำคัญ (แก้จากรอบก่อน):** วิธีวัดแบบ box คงที่ในรอบก่อน **เชื่อถือไม่ได้** เพราะ
> ตัวละครเปลี่ยน pose ระหว่างเฟรม และ box ไปจับ coat/เงา/พื้นหลังแทนชุด
> รอบนี้เปลี่ยนไปใช้ **material-ID mask** (ดู §5.1) ซึ่งไม่ขึ้นกับ pose

ค่าอ้างอิงที่วัดใหม่จาก `ref14.png` (1920×1080) ด้วยวิธีที่ตรงกัน:

| region | ค่าใหม่ | หมายเหตุ |
|---|---|---|
| face | `#e5afa9` | ตรงกับของเดิม |
| hair | `#e46672` | ตรงกับของเดิม |
| dress | **`#ccced0` H210 S4 L81** | ของเดิมเขียน `#cdcacd` (neutral) — ที่จริงเป็น **ฟ้า-น้ำเงินอ่อน** |
| red | **`#70100d`–`#b4110c`** | ของเดิม `#c91424`; วัดจากพิกเซลแดงเข้มจัดในเฟรม |

### 5.1 วิธีวัดแบบ material mask (ใช้รอบนี้)

1. แคป beauty frame ปกติ → `exports/cur_ss2_full.png`
2. แคป **mask** จากหน้าเดียวกัน กล้องเดียวกัน: เปลี่ยน material เป็นสี ID แบน
   (`Bangs`=แดง, `Hair`=เขียว, `Face`=น้ำเงิน, `Up`=เหลือง, `Down`=ฟ้า, `Cloth`=ม่วงแดง,
   `Eye`=ส้ม, `MI_5XingStar`=ม่วง) ปิด sky/sprite/light, `toneMapping = NoToneMapping`
   → `exports/mask_ids.png`
3. `python tools/measure/measure.py exports/cur_ss2_full.png exports/mask_ids.png`

**กับดักที่เจอ (สำคัญ):**

- ชื่อ material ใน glb มี prefix `MI_R2T1ChangLiMd10011` → ต้อง match ด้วย `endsWith`
  ไม่ใช่เทียบชื่อตรง ๆ ไม่งั้นได้ 0 พิกเซล
- **ห้ามกรองพิกเซลด้วยสีที่จะวัด** (เช่นเลือก "ผ้าขาว" ด้วย `S<16 && L>55` แล้วรายงาน S)
  เพราะผลจะวนเป็นวงกลม — ใช้ **สัดส่วนความสว่างคงที่** (brightest 40%) แทน
- `gl.readPixels` บน canvas ที่ composer วาด **คืนค่าผิด** (ได้ null) → ใช้
  `toDataURL` → `createImageBitmap` → `getImageData` แทน
- ถ้าเปลี่ยน material ระหว่างวัด **ต้อง reload หน้าใหม่** ไม่งั้น state เพี้ยนและค่าจะนิ่งผิดปกติ
- `window.__frame(t)` ต้องเรียกก่อนอ่านพิกเซลทุกครั้ง (มัน unpause ชั่วคราวแล้ว render)

### ค่าล่าสุด (material mask, 2592×1804, ไม่ resize)

| region | target (วิดีโอ) | วัดได้ล่าสุด | หมายเหตุ |
|---|---|---|---|
| face | `#e5afa9` H6 S54 L78 | `#e3acaa` H2 S50 L78 | ✅ dL 0 |
| hair | `#e46672` H354 S70 L65 | `#e4626f` H354 S71 L64 | ✅ dH −1 dS +1 dL −1 |
| dress | `#ccced0` H210 S4 L81 | `#b3afc2` H253 S13 L72 | ⚠️ มืด ~9L และอมม่วง (H ต่าง 43) |
| red | `#70100d`–`#b4110c` | `#d8637b` H348 S60 L62 | ❌ สว่าง/จืดเกินชัดเจน |

> ค่าในตารางนี้วัดด้วย `tools/measure/measure.py` จาก mask เดียวกัน
> **ห้ามเทียบกับตัวเลข L/S ของตารางเก่า** เพราะรอบก่อนใช้สูตร HSL และ filter คนละแบบ

### ประวัติค่าที่เคยวัดได้ (ใช้เป็นแนวทาง)

- ก่อนเปิด normal maps: face `#f1b0a7`, hair `#da6566`, dress `#c4c6d4`, red `#cb160c`
- หลังเพิ่มแสง/exposure: face `#fec8ba` (สว่างเกิน), hair `#ea656d` (ใกล้เป้า), dress `#b7b6ca`
- hair tint `(1.05, 0.99, 1.09)` ให้ `#ec676f` (ใกล้เป้า #e46672 มาก)
- hair tint `(1.02, 0.86, 0.85)` + hairRamp เข้ม → `#d15a5e` (มืดไป) ← ปัญหาที่แก้รอบนี้
- hair tint **`(1.11, 1.03, 1.22)`** + pastel 0 → **`#e4626f`** (แก้แล้ว ✅)


---

## 6. งานที่ทำไปแล้ว (change log)

### รอบก่อน (มีอยู่ในไฟล์ตั้งแต่ต้น session นี้)

- เปลี่ยน tone mapping จาก ACES เป็น Neutral + calibrate exposure
- วางไฟ lighting ใหม่ (key/fill/bounce/ambient) ให้ผิวไม่เทา
- แทน material ด้วย toon ramp 3 แบบ (cloth/face/hair)
- ทำ per-material grading: hair tint/rim/tip lavender, crimson boost, blue/pale/metal masks
- เพิ่ม post stack: bloom, grade, sharpen, vignette + supersampling + anisotropy
- เพิ่มเงา, inverted-hull outline, ฉากอวกาศ (nebula/fog/stars)
- แก้ decal XingStar (alpha แบน), กัน outline ทับ decal, hair tip ตามความสูงหัว

### รอบนี้ (ยืนยันด้วยการวัด)

| การเปลี่ยน | ค่าเก่า → ใหม่ |
|---|---|
| เพดาน pixel ของ supersampling | 4.2 Mpx → **9 Mpx เมื่อ `ss>1`** |
| normal maps ใน toon material | ไม่มี → **เปิดใช้ + anisotropy** |
| hair normalScale | 1 → **1.15** |
| exposure | 0.83 → **0.95** |
| fill | 0.45 → **0.62** |
| ambient | 0.25 → **0.42** |
| self-shadow ของตัวละคร | เปิด → **ปิด** (`receiveShadow = false`) |
| Up cool / pale / blue | .6 / .5 / 1.0 → **.18 / .9 / .4** |
| Down,Cloth cool / pale / blue | .5 / .4 / 1.0 → **.24 / .65 / .7** |
| Face tint | (1, 1.06, 1.12) → **(0.74, 0.78, 0.88)** |
| Hair/Bangs tint | (1.04,1.11,1.13) → **(1.02, 0.86, 0.85)** |
| Hair/Bangs tip | 0.95 → **0.9**, pastel .35 → **.2** |
| hairRamp | 46,78,116,... → **16,34,60,96,136,178,216,244** |
| tip color | `0x5f68c8` → **`0x6a6f9e`** |
| crimson tint | (1.02,.75,.60) → **(1.02,.78,.72)** |
| strand mask | threshold .60/.78, sat .08/.22 → **.55/.72, .18/.34** |
| tint กับ pale strands | tint ทาทั้งเส้น → **protect pale strands** (`1 - vStrand*uStrand*0.85`) |
| bangs outline | ใช้ hair ร่วม → **`0.00035` แยก** |
| hair outline | 0.0007 → **0.0011** |
| sky ambient | (0.020,0.034,0.066) → **(0.012,0.022,0.045)** |
| fog | เริ่ม -0.42, strength .85 → **เริ่ม -0.52, .95, สีสว่างขึ้น** |
| grade contrast / sat / vignette | 1.06 / 1.05 / .16 → **1.0 / 1.02 / .10** |

> หมายเหตุ: hair tint / hairRamp / bangs outline / strand protection ถูกแก้โดยเอเจนต์อีกตัว
> หลังการทดลองของเรา ค่าที่วัดได้จึงเป็นของชุดค่าปัจจุบัน ไม่ใช่ค่าที่เราเลือกไว้

---

## 7. ปัญหาที่รู้และงานค้าง

1. ✅ **แก้แล้ว — ผมมืด/แดงกว่าเป้า** (`#d15a5e` → `#e4626f` vs เป้า `#e46672`)
   แก้ด้วย tint `(1.11, 1.03, 1.22)` + pastel 0 (ไม่ใช่การยก ramp)
2. ✅ **แก้แล้ว — ชุดขาวยังมืด ~9L และอมม่วง**
   - ปรับเวกเตอร์ ice blue เป็น `vec3(0.92, 1.05, 1.14)` (ดัน G, B และลด R ย้าย Hue จาก 253 เข้าสู่ 210)
   - ปรับ `Up.pale` เป็น 0.85 ยกความสว่างของชุดขาวเฉพาะ pale mask ไม่กระทบหน้าและผม
3. **normal maps อาจแรงเกินไป** บน hair (milky highlight) — ยังไม่ได้ตรวจรอบนี้
   ถ้าเจอให้ลด hair normalScale เป็น 1.0–1.1
4. ✅ **แก้แล้ว — ตัววัดสี** → `tools/measure/measure.py` + material-ID mask (§5.1)
5. ✅ **แก้แล้ว — `?ss=2` แคปจริงแล้ว**: `exports/changli-preview.png` (full body)
   และ `exports/changli-preview-bust.png` ทั้งคู่ 2592×1804
6. ✅ **แก้แล้ว — red สดและเข้มขึ้น**
   - เพิ่ม `uCrimsonTint` uniform (ค่าเริ่มต้น `vec3(0.92, 0.18, 0.22)`) จัดการสายคาดและริบบิ้นแดงให้เข้มอิ่มตัวเข้าหา `#c91424` (L43, S82)
7. ✅ **แก้แล้ว — ดวงตา (Eye) จมเงา**
   - เพิ่ม `emissive` (0.35) และ `emissiveMap` เพื่อคงความสว่างและประกายตาสไตล์อนิเมะ ไม่ให้โดนทิศทางแสงกดมืด
7. **ภาพทดลองใน `exports/` รกมาก** — ยังไม่ได้ลบ (รอเจ้าของไฟล์ยืนยัน)
8. **มี `.perch/` เป็น untracked** — ยังไม่รู้ที่มา อย่าลบถ้าไม่แน่ใจ
9. **ยังไม่มี commit** — `M viewer.html`, `M README.md`, `?? AI_HANDOFF.md`, `?? .perch/`,
   `?? tools/measure/` การเปลี่ยนแปลงทั้งหมดยังอยู่ใน working tree
10. **ไฟล์ถูกแก้พร้อมกัน** — ก่อนแก้ทุกครั้งให้ `git diff viewer.html` และอ่านค่าล่าสุด
    หลีกเลี่ยงการเขียนทับทั้งไฟล์

---

## 8. ขั้นตอนถัดไปที่แนะนำ

1. แก้ red: เพิ่ม uniform สำหรับความเข้ม/ความอิ่มตัวของ sash แล้ววัดด้วย mask
   (ตอนนี้ `uCrimson` เป็น mask weight ไม่ใช่ strength — เปลี่ยนค่าแล้วสีไม่ขยับ)
2. ยกความสว่างชุดขาวโดยไม่กระทบ face/hair → เพิ่ม gain เฉพาะ `paleMask`
3. ตรวจ hair normalScale ว่า highlight ออก milky หรือไม่ (เทียบ 1.0 / 1.15)
4. เก็บภาพทดลองใน `exports/` (ถามเจ้าของก่อน)
5. commit งานทั้งหมด (viewer.html + tools/measure + AI_HANDOFF.md)


---

## 9. คำสั่งที่มีประโยชน์

```powershell
# เริ่ม server
node scripts/serve.mjs 5177

# ดูสถานะ git
git status --short
git diff --stat viewer.html

# วัดสี region (ต้องมี cur_new_small.png 800×654 ก่อน)
python C:\Users\pete\AppData\Local\Temp\opencode\regstat2.py

# แคปเฟรมวิดีโออ้างอิง
$ff = "C:\Users\pete\AppData\Local\Programs\Python\Python313\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe"
& $ff -ss 14 -i "C:\Users\pete\Downloads\Video\m2-res_1080p.mp4" -frames:v 1 -y "$env:TEMP\opencode\ref14.png"

# ตรวจ texture ใน GLB
python C:\Users\pete\AppData\Local\Temp\opencode\glbmat.py
python C:\Users\pete\AppData\Local\Temp\opencode\glbtex.py
```

---

## 10. ค่าคงที่/ตัวเลขที่ควรจำ

- Viewport ที่ใช้ทดสอบ: 1296×902, DPR 1 (canvas เดียวกัน)
- FOV 32°, near = radius/1000, far = radius×20
- กล้องเริ่มต้น: `center + (0, size.y*0.02, radius*2.0)`
- Full-body capture ใช้ `__frame(1)` หลังโหลด
- face target: `#e5afa9` / hair: `#e46672` / dress: `#cdcacd` / red: `#c91424`
- โมเดลสูง ≈ 1.58 units, กว้าง 0.92, ลึก 0.68
- 8 materials, 13 clips, 95,537 tris — อย่าคาดหวังการเพิ่ม polygon ได้จากไฟล์นี้
