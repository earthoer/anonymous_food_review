import { createClient } from '@supabase/supabase-js'
import { createSupabaseDataClient } from './data.js'
import { createMockClient } from './mockClient.js'
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from './supabaseConfig.js'

/**
 * ตัวห่อแบบ lazy: สร้าง supabase-js client จริงตอนมีการคิวรีครั้งแรกเท่านั้น
 *
 * เหตุผล: createClient() จะสร้าง RealtimeClient ทันที ซึ่งต้องการ WebSocket
 * ของ runtime (พังบน Node 20 เวลารันเทสต์) ทั้งที่เว็บนี้ไม่ได้ใช้ realtime เลย
 * เปิดไว้เฉพาะเมธอดที่ data.js ใช้จริง: from / rpc / storage.from
 */
function lazySupabase(factory) {
  let instance = null
  const resolve = () => {
    if (!instance) instance = factory()
    return instance
  }

  return {
    from: (...args) => resolve().from(...args),
    rpc: (...args) => resolve().rpc(...args),
    storage: {
      from: (...args) => resolve().storage.from(...args),
    },
  }
}

/**
 * เลือก client ให้อัตโนมัติ:
 *   - supabaseConfig.js ยังเป็นค่า placeholder → mock client (โหมดทดลอง)
 *   - ใส่ Project URL / anon key จริงแล้ว       → Supabase จริง
 * หน้าเว็บเรียกผ่าน interface เดียวกันหมด จึงไม่ต้องแก้ไฟล์อื่นเลยเวลาสลับ
 *
 * Supabase client ถูกสร้างแบบไม่ผูกตัวตนผู้ใช้: ปิด session persistence ทั้งหมด
 * จึงไม่มีการเขียน cookie หรือ localStorage ในโหมดใช้งานจริง
 */
export function createDataClient({
  configured = isSupabaseConfigured(),
  url = SUPABASE_URL,
  key = SUPABASE_ANON_KEY,
} = {}) {
  if (!configured) return createMockClient()

  return createSupabaseDataClient(
    lazySupabase(() =>
      createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }),
    ),
  )
}

let client = null

/** client ตัวเดียวที่ใช้ร่วมกันทั้งหน้า */
export function getClient() {
  if (!client) client = createDataClient()
  return client
}

export { isSupabaseConfigured }
