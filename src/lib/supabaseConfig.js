// ---------------------------------------------------------------------------
// ใส่ค่าของโปรเจกต์ Supabase ของคุณที่นี่
//
// ค่าสองตัวนี้ "ไม่ใช่ความลับ" โดยการออกแบบของ Supabase: anon public key ถูกทำมา
// เพื่อฝังในฝั่ง client โดยเฉพาะ ความปลอดภัยจริงมาจาก Row Level Security ใน
// schema.sql (เปิดเฉพาะ select/insert, ปิด update/delete)
//
// ห้ามใส่ service_role key หรือ database password ลงในไฟล์นี้เด็ดขาด
// เพราะทั้งเว็บและ repository เป็น public
// ---------------------------------------------------------------------------

export const SUPABASE_URL = 'https://YOUR-PROJECT-REF.supabase.co'
export const SUPABASE_ANON_KEY = 'YOUR-ANON-PUBLIC-KEY'

/** ชื่อ public storage bucket สำหรับรูปรีวิว (สร้างเองใน Supabase dashboard) */
export const REVIEW_PHOTO_BUCKET = 'review-photos'

/** พิกัดเริ่มต้นของแผนที่ (กรุงเทพฯ) และระดับซูม */
export const DEFAULT_MAP_CENTER = [13.7563, 100.5018]
export const DEFAULT_MAP_ZOOM = 12

const PLACEHOLDERS = [SUPABASE_URL, SUPABASE_ANON_KEY].map((v) => v.includes('YOUR-'))

/** true เมื่อเจ้าของเว็บใส่ค่า Supabase จริงแล้ว */
export function isSupabaseConfigured() {
  return !PLACEHOLDERS.some(Boolean)
}
