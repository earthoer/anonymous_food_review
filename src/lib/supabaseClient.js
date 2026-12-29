import { createClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from './supabaseConfig.js'

let client = null

/**
 * สร้าง Supabase client แบบไม่ผูกตัวตนผู้ใช้เลย:
 * ปิด session persistence ทั้งหมด จึงไม่มีการเขียน cookie หรือ localStorage
 */
export function getClient() {
  if (!isSupabaseConfigured()) {
    throw new Error('ยังไม่ได้ตั้งค่า Supabase ใน src/lib/supabaseConfig.js')
  }
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

export { isSupabaseConfigured }
