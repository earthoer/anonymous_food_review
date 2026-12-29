import { REVIEW_PHOTO_BUCKET } from './supabaseConfig.js'

// client ตัวจริงที่คุยกับ Supabase
// เมธอดทั้งหมดต้องตรงกับ mockClient.js เป๊ะๆ เพราะหน้าเว็บเรียกผ่าน interface เดียวกัน

const RESTAURANT_FIELDS = 'id, name, area, description, lat, lng, created_at'
const REVIEW_FIELDS = 'id, restaurant_id, rating, comment, photo_url, report_count, created_at'

function unwrap({ data, error }) {
  if (error) throw new Error(error.message ?? 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล')
  return data
}

function randomFileName(file) {
  const extension = (file.name?.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${id}.${extension || 'jpg'}`
}

/**
 * ห่อ supabase-js client ให้เป็น interface เดียวกับ mock client
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 */
export function createSupabaseDataClient(supabase) {
  return {
    mode: 'supabase',
    isMock: false,

    /** ร้านทั้งหมดพร้อมดาวของทุกรีวิว (ใช้คำนวณความนิยมฝั่ง client) */
    async getRestaurants() {
      const result = await supabase.from('restaurants').select(`${RESTAURANT_FIELDS}, reviews(rating)`)
      return unwrap(result) ?? []
    },

    async getRestaurant(id) {
      const result = await supabase.from('restaurants').select(RESTAURANT_FIELDS).eq('id', id).single()
      return unwrap(result)
    },

    async getReviews(restaurantId) {
      const result = await supabase
        .from('reviews')
        .select(REVIEW_FIELDS)
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
      return unwrap(result) ?? []
    },

    async addRestaurant({ name, area = null, description = null, lat, lng }) {
      const result = await supabase
        .from('restaurants')
        .insert({ name, area: area || null, description: description || null, lat, lng })
        .select(RESTAURANT_FIELDS)
        .single()
      return unwrap(result)
    },

    /** เพิ่มรีวิว (ไม่มีการบันทึกข้อมูลผู้เขียนใดๆ) */
    async addReview({ restaurantId, rating, comment, photoUrl = null }) {
      const result = await supabase
        .from('reviews')
        .insert({ restaurant_id: restaurantId, rating, comment, photo_url: photoUrl })
        .select(REVIEW_FIELDS)
        .single()
      return unwrap(result)
    },

    /** อัปโหลดรูปเข้า public bucket แล้วคืน public URL (ชื่อไฟล์สุ่ม ไม่ผูกกับผู้ใช้) */
    async uploadPhoto(file) {
      const path = randomFileName(file)
      const { error } = await supabase.storage.from(REVIEW_PHOTO_BUCKET).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      })
      if (error) throw new Error(error.message ?? 'อัปโหลดรูปไม่สำเร็จ')

      const { data } = supabase.storage.from(REVIEW_PHOTO_BUCKET).getPublicUrl(path)
      return data?.publicUrl ?? null
    },

    /**
     * รีพอทรีวิว: เรียก RPC ที่เพิ่มได้แค่ report_count เท่านั้น
     * (anon key ไม่มีสิทธิ์ update ตาราง reviews โดยตรง)
     */
    async reportReview(reviewId) {
      const { error } = await supabase.rpc('report_review', { review_id: reviewId })
      if (error) throw new Error(error.message ?? 'ส่งรายงานไม่สำเร็จ')
      return true
    },
  }
}
