import { MAX_RATING, MIN_RATING } from './popularity.js'

// ค่าจำกัดต้องตรงกับ CHECK constraint ใน schema.sql
export const MAX_COMMENT_LENGTH = 1000
export const MAX_NAME_LENGTH = 80
export const MAX_AREA_LENGTH = 60
export const MAX_DESCRIPTION_LENGTH = 500
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * ตรวจฟอร์มรีวิว: ดาวต้องเป็นจำนวนเต็ม 1-5, ความเห็นห้ามว่างและไม่เกินความยาวที่กำหนด
 * คืน { valid, errors, value } โดย value คือข้อมูลที่ตัดช่องว่างแล้วพร้อมส่งเข้าฐานข้อมูล
 */
export function validateReview(input = {}) {
  const errors = {}
  const rating = Number(input.rating)
  const comment = text(input.comment)

  if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
    errors.rating = `กรุณาให้ดาว ${MIN_RATING}-${MAX_RATING} ดาว`
  }
  if (comment.length === 0) {
    errors.comment = 'กรุณาเขียนรีวิวสั้นๆ อย่างน้อย 1 ตัวอักษร'
  } else if (comment.length > MAX_COMMENT_LENGTH) {
    errors.comment = `รีวิวยาวเกินไป (ไม่เกิน ${MAX_COMMENT_LENGTH} ตัวอักษร)`
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { rating, comment },
  }
}

/** ตรวจฟอร์มเพิ่มร้านใหม่: ชื่อร้าน + พิกัดที่ได้จากการคลิกแผนที่ */
export function validateRestaurant(input = {}) {
  const errors = {}
  const name = text(input.name)
  const area = text(input.area)
  const description = text(input.description)
  const lat = Number(input.lat)
  const lng = Number(input.lng)

  if (name.length === 0) {
    errors.name = 'กรุณากรอกชื่อร้าน'
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `ชื่อร้านยาวเกินไป (ไม่เกิน ${MAX_NAME_LENGTH} ตัวอักษร)`
  }
  if (area.length > MAX_AREA_LENGTH) {
    errors.area = `ชื่อย่านยาวเกินไป (ไม่เกิน ${MAX_AREA_LENGTH} ตัวอักษร)`
  }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `คำอธิบายยาวเกินไป (ไม่เกิน ${MAX_DESCRIPTION_LENGTH} ตัวอักษร)`
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    errors.location = 'กรุณาคลิกบนแผนที่เพื่อเลือกตำแหน่งร้าน'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { name, area, description, lat, lng },
  }
}

/** ตรวจไฟล์รูปก่อนอัปโหลด (ไม่บังคับแนบรูป) */
export function validatePhoto(file) {
  if (!file) return { valid: true, errors: {} }
  const errors = {}
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    errors.photo = 'รองรับเฉพาะไฟล์ JPEG, PNG หรือ WebP'
  } else if (Number(file.size) > MAX_PHOTO_BYTES) {
    errors.photo = 'ไฟล์รูปใหญ่เกิน 5 MB'
  }
  return { valid: Object.keys(errors).length === 0, errors }
}
