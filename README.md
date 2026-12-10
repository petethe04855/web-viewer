# web-viewer

Changli 3D viewer — เปิด `viewer.html` ผ่าน `node scripts/serve.mjs 5177`

- งานที่ทำไปแล้ว ค่าที่วัดได้ และแนวทางต่อ: [`AI_HANDOFF.md`](AI_HANDOFF.md)

## หลายตัวละคร

- ตัวเลือกตัวละครมุมซ้ายบนแสดงทุกไฟล์ `.glb` ใต้ `exports/` (ต่อโฟลเดอร์เลือก `_animated` > `_textured` > ไฟล์เปล่า) ผ่าน `GET /__models` ของ `scripts/serve.mjs`
- เปิดตรงได้ด้วย `viewer.html?model=<path ของ .glb>`
- ค่าสีของแต่ละตัวอยู่ใน `characters/profiles.js` — ตัวที่ยังไม่มีโปรไฟล์จะใช้ `default` (แสดง texture ตามที่ export มา ไม่ใส่การแก้สีของ Changli)
- บังคับโปรไฟล์ได้ด้วย `?profile=<id>` เช่น `?profile=default`
