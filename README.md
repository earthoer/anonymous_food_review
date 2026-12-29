# ร้านเด็ด — เว็บรีวิวร้านอาหารแบบไม่ระบุตัวตน

เว็บ static (ไม่มี server) สำหรับรีวิวร้านอาหาร: ดูร้านยอดนิยม ดูร้านบนแผนที่
เพิ่มร้านใหม่ด้วยการคลิกแผนที่ เขียนรีวิวพร้อมแนบรูป และรีพอทรีวิวที่ไม่เหมาะสมได้
ทุกอย่างทำได้โดยไม่ต้องสมัครสมาชิก และเว็บไม่เก็บคุกกี้หรือข้อมูลที่ระบุตัวผู้ใช้

- **เว็บ**: Vite (multi-page) + Vanilla JS/CSS — เสิร์ฟจาก GitHub Pages ได้ตรงๆ
- **ฐานข้อมูล/รูปภาพ**: Supabase (ฟรี) ผ่าน anon public key + Row Level Security
- **แผนที่**: Leaflet + OpenStreetMap (ไม่ต้องใช้ API key)

## หน้าเว็บ

| ไฟล์                 | หน้า                                                                   |
| -------------------- | ---------------------------------------------------------------------- |
| `index.html`         | ร้านยอดนิยม — เรียงตาม **ดาวเฉลี่ย × จำนวนรีวิว** (เฉพาะร้านที่มีรีวิว ≥ 1) |
| `map.html`           | แผนที่ร้านทั้งหมด รวมร้านที่ยังไม่มีรีวิว (หมุดสีส้ม)                        |
| `restaurant.html`    | รายละเอียดร้าน + รีวิวทั้งหมด + ฟอร์มเขียนรีวิว + ปุ่มรีพอท                 |
| `add-restaurant.html`| เพิ่มร้านใหม่ โดยคลิกเลือกตำแหน่งบนแผนที่ (ไม่ต้องกรอกที่อยู่)              |
| `insights.html`      | สรุปย่าน/ร้านแนะนำจากรีวิวที่มีอยู่                                       |

ร้านที่เพิ่งเพิ่มเข้ามาจะยังไม่ขึ้นหน้าแรก จนกว่าจะมีรีวิวแรก — เข้าไปรีวิวได้จากหน้าแผนที่

## สิ่งที่เจ้าของเว็บต้องทำก่อนใช้งานจริง

1. สมัคร [Supabase](https://supabase.com) (แพ็กเกจฟรี) แล้วสร้างโปรเจกต์ใหม่
2. เปิด **SQL Editor** วางเนื้อหาไฟล์ [`schema.sql`](./schema.sql) ทั้งไฟล์แล้วกด Run
   (ถ้ารันส่วน storage ไม่ผ่าน ให้ทำข้อ 3 ก่อนแล้วรันซ้ำ)
3. เปิด **Storage** สร้าง bucket ชื่อ `review-photos` และตั้งเป็น **Public bucket**
4. เปิด **Project Settings → API** คัดลอก *Project URL* กับ *anon public key*
   ไปใส่ใน `src/lib/supabaseConfig.js`
5. commit แล้ว push — GitHub Pages จะ deploy ให้เอง

ถ้ายังไม่ได้ทำขั้นตอนนี้ เว็บจะยังเปิดได้แต่จะขึ้นข้อความแจ้งว่ายังไม่ได้เชื่อมต่อฐานข้อมูล

> **anon public key ไม่ใช่ความลับ** — Supabase ออกแบบมาให้ฝังในฝั่ง browser
> ความปลอดภัยมาจาก Row Level Security ใน `schema.sql`
> **ห้าม**ใส่ `service_role` key หรือรหัสผ่านฐานข้อมูลลงใน repo นี้เด็ดขาด เพราะเป็น public repo

## คำสั่ง

```bash
npm install      # ติดตั้ง dependencies
npm run dev      # เปิด dev server
npm run build    # สร้างเว็บทั้งหมดลง dist/
npm run preview  # ดู dist/ แบบ local
npm test         # รัน unit test (Vitest)
```

> หมายเหตุ: ตรึง `vitest` ไว้ที่ `^4.1.10` ตั้งใจ — peer dependency ของ `vitest@5`
> ทำให้ `npm install` ของ npm ก่อนเวอร์ชัน 11.6 พังด้วย error `Cannot read properties of null (reading 'edgesOut')`
> ([npm/cli#9787](https://github.com/npm/cli/issues/9787)) ถ้าจะอัปเป็น v5 ต้องอัป npm เป็น 11.6+ ก่อน

`vite.config.js` ตั้ง `base: './'` ไว้ ทำให้ asset และลิงก์ทั้งหมดเป็น relative path
จึงใช้งานได้เมื่อเว็บอยู่ใต้ subpath อย่าง `https://<user>.github.io/<repo>/`

## โครงสร้างโค้ด

```
src/
  lib/
    supabaseConfig.js   ค่าตั้งต้นที่เจ้าของเว็บต้องแก้ (URL / anon key / bucket / จุดกึ่งกลางแผนที่)
    supabaseClient.js   สร้าง client แบบปิด session persistence ทั้งหมด
    data.js             คิวรี/insert/upload/RPC ทั้งหมด (รับ client เป็นพารามิเตอร์ → mock ง่าย)
    popularity.js       ดาวเฉลี่ย, คะแนนความนิยม, กรอง+เรียงลิสต์
    validation.js       ตรวจฟอร์มรีวิว/ฟอร์มเพิ่มร้าน/ไฟล์รูป
    dom.js              ตัวช่วยสร้าง DOM (ใช้ textContent ไม่ใช้ innerHTML)
    mapView.js          ตั้งค่า Leaflet + OpenStreetMap
  pages/                สคริปต์ของแต่ละหน้า
  styles/main.css       สไตล์ทั้งเว็บ (mobile first)
schema.sql              ตาราง + RLS + RPC report_review()
```

## ความเป็นส่วนตัว

- ไม่มีการเขียนคุกกี้ ไม่มี localStorage ไม่มีการล็อกอิน ไม่มี analytics
- Supabase client ถูกสร้างด้วย `persistSession: false` จึงไม่เก็บ session ใดๆ ไว้ในเครื่อง
- ตารางรีวิวเก็บแค่ ดาว / ข้อความ / URL รูป / เวลา — ไม่มีคอลัมน์ผู้เขียน
- ชื่อไฟล์รูปที่อัปโหลดเป็น UUID สุ่ม ไม่ผูกกับผู้ใช้

## ข้อจำกัดที่ตั้งใจไว้ (ยังไม่รวมในเวอร์ชันนี้)

- แก้ไข/ลบรีวิวจากหน้าเว็บ — ทำได้จาก Supabase dashboard เท่านั้น
- ระบบ AI ตรวจรีวิวอัตโนมัติ / cron job (ต้องมี secret key แยก ทำบน static site ไม่ได้)
- หน้า admin หรือระบบล็อกอิน
- ปุ่มรีพอทเพิ่ม `report_count` ได้เรื่อยๆ โดยไม่กันการกดซ้ำ (เพราะไม่เก็บตัวตนผู้ใช้)
  ใช้เป็นสัญญาณให้เจ้าของเว็บไปตรวจเอง ไม่ได้ซ่อนรีวิวอัตโนมัติ
