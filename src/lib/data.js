import { REVIEW_PHOTO_BUCKET } from './supabaseConfig.js'

// ทุกฟังก์ชันรับ supabase client เข้ามาเป็นพารามิเตอร์ตัวแรก
// ทำให้เทสต์ด้วย mock client ได้โดยไม่ต้องต่อเน็ต

const RESTAURANT_FIELDS = 'id, name, area, description, lat, lng, created_at'

function unwrap({ data, error }) {
  if (error) throw new Error(error.message ?? 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล')
  return data
}

/** ร้านทั้งหมดพร้อมดาวของทุกรีวิว (ใช้คำนวณความนิยมฝั่ง client) */
export async function fetchRestaurantsWithRatings(client) {
  const result = await client.from('restaurants').select(`${RESTAURANT_FIELDS}, reviews(rating)`)
  return unwrap(result) ?? []
}

/** ร้านเดียวพร้อมรีวิวทั้งหมด เรียงรีวิวใหม่สุดขึ้นก่อน */
export async function fetchRestaurant(client, id) {
  const result = await client
    .from('restaurants')
    .select(`${RESTAURANT_FIELDS}, reviews(id, rating, comment, photo_url, report_count, created_at)`)
    .eq('id', id)
    .order('created_at', { referencedTable: 'reviews', ascending: false })
    .single()
  return unwrap(result)
}

/** เพิ่มร้านใหม่ คืนร้านที่เพิ่งสร้าง */
export async function insertRestaurant(client, { name, area, description, lat, lng }) {
  const result = await client
    .from('restaurants')
    .insert({
      name,
      area: area || null,
      description: description || null,
      lat,
      lng,
    })
    .select(RESTAURANT_FIELDS)
    .single()
  return unwrap(result)
}

/** เพิ่มรีวิว (ไม่มีการบันทึกข้อมูลผู้เขียนใดๆ) */
export async function insertReview(client, { restaurantId, rating, comment, photoUrl = null }) {
  const result = await client
    .from('reviews')
    .insert({
      restaurant_id: restaurantId,
      rating,
      comment,
      photo_url: photoUrl,
    })
    .select('id')
    .single()
  return unwrap(result)
}

function randomFileName(file) {
  const extension = (file.name?.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${id}.${extension || 'jpg'}`
}

/** อัปโหลดรูปรีวิวเข้า public bucket แล้วคืน public URL (ชื่อไฟล์สุ่ม ไม่ผูกกับผู้ใช้) */
export async function uploadReviewPhoto(client, file) {
  const path = randomFileName(file)
  const { error } = await client.storage.from(REVIEW_PHOTO_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (error) throw new Error(error.message ?? 'อัปโหลดรูปไม่สำเร็จ')

  const { data } = client.storage.from(REVIEW_PHOTO_BUCKET).getPublicUrl(path)
  return data?.publicUrl ?? null
}

/**
 * รีพอทรีวิว: เรียก RPC ที่เพิ่มได้แค่ report_count เท่านั้น
 * (client ไม่มีสิทธิ์ update ตาราง reviews โดยตรง)
 */
export async function reportReview(client, reviewId) {
  const { error } = await client.rpc('report_review', { review_id: reviewId })
  if (error) throw new Error(error.message ?? 'ส่งรายงานไม่สำเร็จ')
  return true
}
