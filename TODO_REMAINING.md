# งานที่เหลือ — 3D web viewer (WuWa character models)

อ่าน `AI_HANDOFF.md` ก่อน เพราะมีที่มาของทุกการแก้ไขก่อนหน้า ส่วนไฟล์นี้มีเฉพาะงานที่ยังไม่ได้ทำ
สถานะ ณ 2026-12-11: texture, alpha, outline ปาก, เงาบนหน้า และอนิเมชันที่แก้ได้ด้วยข้อมูลที่มีอยู่ เสร็จหมดแล้ว และยังไม่ได้ commit
งานที่เหลือคืองานที่ 4 (commit) เท่านั้น

## พื้นฐานที่ต้องรู้

- เปิด viewer: `node scripts/serve.mjs` (พอร์ต 5177) แล้วไปที่ `viewer.html?model=<path .glb>`
  - `&ui=0&paused` ซ่อน UI และหยุดเวลา (ใช้ตอนจับภาพ)
  - `GET /__models` คืนรายชื่อโมเดลทั้งหมด (path, name, label)
  - `POST /__shot` เขียนภาพลงใต้ `exports/` เท่านั้น
- ไฟล์ที่ viewer โหลดคือ `*_animated.glb` ถ้ามี ถ้าไม่มีจะใช้ `*_textured.glb`
- pipeline สร้างไฟล์:
  ```
  node scripts/embed-textures.mjs <X>.glb exports/roles <X>_textured.glb
  node scripts/animate.mjs <X>_textured.glb <X>_animated.glb <dir1> <dir2> ...
  ```
  ลำดับโฟลเดอร์ของ `animate.mjs` มีผล (body clip ตัวแรกชนะ, Rib_ ที่มาทีหลังทับของก่อนหน้า) ชุดมาตรฐานคือ
  ```
  exports/role-anims/<Body>/<Char>/CommonAnim
  exports/role-anims/<Body>/<Char>/CommonAnim/UiAnim
  exports/role-anims/<Body>/BaseAnim
  exports/role-anims/<Body>/<Char>/R2T1<Model>/RibbonAnim
  ```
  `<Body>` คือ FemaleXL, FemaleM, MaleXL, MaleS และอื่นๆ
  ถ้ามีโฟลเดอร์ `Base<Char>/R2T1<Model>/RibbonAnim` (เช่น BaseNvzhu) ให้ใส่ไว้ก่อน RibbonAnim ของตัวละครนั้น
- ตรวจไฟล์หลัง build ใหม่ทุกครั้ง: นับจำนวน `images` และ `materials` เทียบกับไฟล์เดิม และนับ channel ต่อคลิป
  ทุกคลิปที่ดีต้องมี track ของ `Bip001LThigh` คลิปที่ไม่มีคือคลิปที่มีแต่ Rib_ (ตัวละครจะกลับหัว)
- สคริปต์ตรวจที่ใช้รอบก่อนอยู่ใน scratchpad ชั่วคราว อาจหายไปแล้ว ถ้าหายให้เขียนใหม่
  วิธีคือคุม headless Chrome ผ่าน DevTools protocol เปิด viewer ไล่ทุกคลิป แล้ววัดค่าเหล่านี้
  - อัตราการยืดของกระดูก (เทียบ bind pose)
  - มี NaN ไหม
  - ความสูงของหัวเหนือเชิงกราน (ติดลบ = กลับหัวหรือตีลังกา)
  - มุมที่กระดูกผมขยับ (ต่ำกว่า 1° = ผมนิ่ง)

  จากนั้นจับภาพทั้งตัวลง `exports/cmp/anim/<tag>__<clip>.jpg`

## เสร็จแล้ว (2026-12-11)

- ~~งานที่ 1 เงาบนหน้าเป็นปื้นดำ~~ ใช้ `faceShadow` ใน DEFAULT_PROFILE (ดู AI_HANDOFF.md) ถ้าจะปรับต่อ เช่นทำเงาหน้าแบบ SDF
  ให้เทียบภาพกับ `?faceshadow=legacy` และอย่าแตะ profile ของ Changli
- ~~งานที่ 2 PlayerFemaleMd20011 ผมนิ่ง~~ build ใหม่แล้ว

## งานที่ 3 — ผมนิ่ง: เสร็จแล้ว เหลือเฉพาะที่ไม่มีข้อมูลในเกม (2026-12-11)

ดึง `RibbonAnim3/Rib_Run_F` และคลิปผมที่ขาดจากเกมแล้ว build `_animated.glb` ใหม่ทุกตัว สกินที่ไม่มีไฟล์ผมของตัวเองยืมของชุดหลัก
รายละเอียดและลำดับโฟลเดอร์อยู่ใน AI_HANDOFF.md ส่วนที่ยังเหลือ:

| โมเดล | อาการ | สาเหตุ |
|---|---|---|
| Anna | ผมไม่ขยับทุกคลิป | ไม่มีไฟล์ผมทั้งในเกมและในเครื่อง |
| Luhesi | ไม่มีคลิป `Run_F` | ในเกมมีแค่ `Rib_Run_F` ไม่มีท่าตัว |
| ตัวผู้ MaleXL/MaleS (Baer, Jiyan ฯลฯ) | ไม่มีคลิป `Run_F` | ไม่มีท่าตัว Run_F ตั้งแต่แรก |

ไม่ใช่บั๊ก: Fuluoluo/Lupa `Stand1_Action01` กลับหัวเป็นท่าจริงของเกม (ลอยกลับหัว / ยืนด้วยมือ), Yuanwu ผมสั้นวัดค่าได้ 0

## งานที่ 4 — Commit (ต้องถามผู้ใช้ก่อน)

commit `a428c76` (ผู้ใช้ทำเอง) รวม scripts กับการแก้ viewer ช่วงแรกไปแล้ว ไฟล์ที่ยังค้างอยู่:
- `viewer.html` (faceShadow, `?faceshadow=legacy`), `characters/profiles.js` (faceShadow)
- `AI_HANDOFF.md`, `TODO_REMAINING.md`
- `scripts/animate.mjs` (แก้บั๊กผสม body dump หลังจาก commit a428c76)
- `exports/roles/**/*_animated.glb` (build ใหม่ 74 ตัว) และ `exports/role-anims/**` (ไฟล์ผมที่ dump เพิ่ม 44 ไฟล์)

ก่อน commit ให้ดูว่า `.glb` อยู่ใน git ด้วยหรือไม่ (`git status`, `.gitignore`) เพราะไฟล์ใหญ่
และ `viewer.html` มีคนอื่นแก้บนดิสก์ระหว่างทาง ให้ดู diff ก่อนเสมอ
