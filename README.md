# ร้านเด็ด — เว็บรีวิวร้านอาหารแบบไม่ระบุตัวตน

เว็บ static (ไม่มี server) สำหรับรีวิวร้านอาหาร: ดูร้านยอดนิยม ดูร้านบนแผนที่
เพิ่มร้านใหม่ด้วยการคลิกแผนที่ เขียนรีวิวพร้อมแนบรูป และรีพอทรีวิวที่ไม่เหมาะสมได้
ทุกอย่างทำได้โดยไม่ต้องสมัครสมาชิก และเว็บไม่เก็บคุกกี้หรือข้อมูลที่ระบุตัวผู้ใช้

- **เว็บ**: Vite (multi-page) + Vanilla JS/CSS — เสิร์ฟจาก GitHub Pages ได้ตรงๆ
- **ฐานข้อมูล/รูปภาพ**: Supabase (ฟรี) ผ่าน anon public key + Row Level Security
- **แผนที่**: Leaflet + OpenStreetMap (ไม่ต้องใช้ API key)
- **ฟอนต์**: Bai Jamjuree + Sarabun โหลดจาก `node_modules` (self-hosted ไม่เรียก Google Fonts)

## หน้าเว็บ

| ไฟล์                 | หน้า                                                                   |
| -------------------- | ---------------------------------------------------------------------- |
| `index.html`         | ร้านยอดนิยม — เรียงตาม **ดาวเฉลี่ย × จำนวนรีวิว** (เฉพาะร้านที่มีรีวิว ≥ 1) |
| `map.html`           | แผนที่ร้านทั้งหมด รวมร้านที่ยังไม่มีรีวิว (หมุดสีขมิ้น)                      |
| `restaurant.html`    | รายละเอียดร้าน + รีวิวทั้งหมด + ฟอร์มเขียนรีวิว + ปุ่มรีพอท                 |
| `add-restaurant.html`| เพิ่มร้านใหม่ โดยคลิกเลือกตำแหน่งบนแผนที่ (ไม่ต้องกรอกที่อยู่)              |
| `insights.html`      | สรุปย่าน/ร้านแนะนำจากรีวิวที่มีอยู่                                       |

ร้านที่เพิ่งเพิ่มเข้ามาจะยังไม่ขึ้นหน้าแรก จนกว่าจะมีรีวิวแรก — เข้าไปรีวิวได้จากหน้าแผนที่

## โหมดทดลอง (mock mode) — ใช้งานได้ทันทีโดยยังไม่ต้องมี Supabase

ถ้า `src/lib/supabaseConfig.js` ยังเป็นค่า placeholder อยู่ เว็บจะสลับไปใช้
**ฐานข้อมูลจำลองในเบราว์เซอร์** ให้เองโดยอัตโนมัติ ทุกหน้าจะขึ้นแถบสีขมิ้นบอกว่าอยู่ในโหมดทดลอง
และใช้งานได้ครบทุก flow: ดูอันดับ ดูแผนที่ เพิ่มร้าน เขียนรีวิว แนบรูป และกดรายงานรีวิว

- ข้อมูลตั้งต้นเป็นร้านสมมติ 9 ร้าน/17 รีวิว อยู่ใน `src/lib/mockData.js`
- สิ่งที่เพิ่มระหว่างทดลองถูกเก็บใน `localStorage` ของเครื่องคุณเอง (คีย์ `ran-ded:mock-db:v1`)
  เปิดใหม่แล้วข้อมูลยังอยู่ ไม่ได้ส่งออกไปที่ไหนทั้งสิ้น
- กด **"ล้างข้อมูลทดลอง"** บนแถบด้านบนเพื่อกลับไปเป็นข้อมูลตั้งต้น
  (หรือเรียก `createMockClient().reset()` ในโค้ด)
- พอใส่ Project URL / anon key จริงใน `supabaseConfig.js` เว็บจะเปลี่ยนไปใช้ Supabase จริงทันที
  **ไม่ต้องแก้ไฟล์อื่นเลย** และ localStorage จะไม่ถูกใช้อีก

ตัวสลับอยู่ที่ `createDataClient()` ใน `src/lib/supabaseClient.js` — mock client
(`src/lib/mockClient.js`) กับ client จริง (`src/lib/data.js`) มีเมธอดชุดเดียวกันเป๊ะ:
`getRestaurants` · `getRestaurant` · `getReviews` · `addRestaurant` · `addReview` ·
`uploadPhoto` · `reportReview`

## สิ่งที่เจ้าของเว็บต้องทำก่อนใช้งานจริง

1. สมัคร [Supabase](https://supabase.com) (แพ็กเกจฟรี) แล้วสร้างโปรเจกต์ใหม่
2. เปิด **SQL Editor** วางเนื้อหาไฟล์ [`schema.sql`](./schema.sql) ทั้งไฟล์แล้วกด Run
   (ถ้ารันส่วน storage ไม่ผ่าน ให้ทำข้อ 3 ก่อนแล้วรันซ้ำ)
3. เปิด **Storage** สร้าง bucket ชื่อ `review-photos` และตั้งเป็น **Public bucket**
4. เปิด **Project Settings → API** คัดลอก *Project URL* กับ *anon public key*
   ไปใส่ใน `src/lib/supabaseConfig.js`
5. commit แล้ว push — GitHub Pages จะ deploy ให้เอง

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
    supabaseClient.js   ตัวเลือก client: placeholder → mock, ค่าจริง → Supabase
    data.js             client ตัวจริง (query/insert/upload/RPC ผ่าน supabase-js)
    mockClient.js       client จำลอง ทำงานบน localStorage + รีเซ็ตได้
    mockData.js         ข้อมูลร้าน/รีวิวตัวอย่างของโหมดทดลอง
    popularity.js       ดาวเฉลี่ย, คะแนนความนิยม, กรอง+เรียงลิสต์
    validation.js       ตรวจฟอร์มรีวิว/ฟอร์มเพิ่มร้าน/ไฟล์รูป
    dom.js              ตัวช่วยสร้าง DOM (ใช้ textContent ไม่ใช้ innerHTML) + แถบโหมดทดลอง
    mapView.js          ตั้งค่า Leaflet + OpenStreetMap
    theme.js            โหลดฟอนต์ที่ self-host ไว้
  pages/                สคริปต์ของแต่ละหน้า
  styles/main.css       design system ทั้งเว็บ (mobile first → 48rem → 68rem)
schema.sql              ตาราง + RLS + RPC report_review()
```

## ความเป็นส่วนตัว

- ไม่มีคุกกี้ ไม่มีการล็อกอิน ไม่มี analytics ไม่มีฟอนต์/สคริปต์จาก third-party
- Supabase client ถูกสร้างด้วย `persistSession: false` จึงไม่เก็บ session ใดๆ ไว้ในเครื่อง
- ตารางรีวิวเก็บแค่ ดาว / ข้อความ / URL รูป / เวลา — ไม่มีคอลัมน์ผู้เขียน
- ชื่อไฟล์รูปที่อัปโหลดเป็น UUID สุ่ม ไม่ผูกกับผู้ใช้
- `localStorage` ถูกใช้ **เฉพาะในโหมดทดลอง** เพื่อเก็บข้อมูลร้าน/รีวิวสมมติไว้ในเครื่องผู้ทดลองเอง
  ไม่มีการเก็บ id ผู้ใช้ และโหมดใช้งานจริงไม่แตะ localStorage เลย

## ยังไม่ได้ทำ (ตั้งใจงดไว้ก่อน)

รายการนี้บันทึกไว้เพื่อให้รู้ว่าอะไรยังขาด ไม่ใช่ว่าลืม:

- **AI ตรวจรีวิวที่โดนรายงานอัตโนมัติ / cron job** — ต้องมี secret key ที่เก็บฝั่ง server
  ซึ่ง static site ทำไม่ได้ ต้องตั้งเป็น Supabase Edge Function + scheduled job ทีหลัง
- **หน้า admin / ระบบล็อกอิน** — ตอนนี้จัดการผ่าน Supabase dashboard เท่านั้น
- **แก้ไข/ลบรีวิวผ่านหน้าเว็บ** — RLS ปิด update/delete ไว้ ลบได้จาก dashboard เท่านั้น
- **analytics ทุกชนิด** — งดตามนโยบายความเป็นส่วนตัว
- ปุ่มรีพอทเพิ่ม `report_count` ได้เรื่อยๆ โดยไม่กันการกดซ้ำ (เพราะไม่เก็บตัวตนผู้ใช้)
  ใช้เป็นสัญญาณให้เจ้าของเว็บไปตรวจเอง ไม่ได้ซ่อนรีวิวอัตโนมัติ
- โหมดทดลองไม่ sync กับ Supabase จริง — เป็นคนละฐานข้อมูลกันโดยสิ้นเชิง
