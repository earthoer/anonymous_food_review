// ตรรกะการจัดอันดับความนิยม แยกออกมาจาก DOM/เครือข่ายทั้งหมดเพื่อให้เทสต์ได้ตรงๆ

export const MIN_RATING = 1
export const MAX_RATING = 5

/** จำนวนรีวิวขั้นต่ำที่จะถูกแสดงในหน้า list */
export const MIN_REVIEWS_FOR_LIST = 1

function isValidRating(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= MIN_RATING && value <= MAX_RATING
}

/** ดึงเฉพาะค่าดาวที่ใช้ได้ (1-5) ออกจากลิสต์รีวิว */
function usableRatings(reviews) {
  if (!Array.isArray(reviews)) return []
  return reviews
    .map((review) => (typeof review === 'number' ? review : Number(review?.rating)))
    .filter(isValidRating)
}

/** ดาวเฉลี่ยจากลิสต์รีวิว คืน 0 เมื่อยังไม่มีรีวิว */
export function averageRating(reviews) {
  const ratings = usableRatings(reviews)
  if (ratings.length === 0) return 0
  const sum = ratings.reduce((total, rating) => total + rating, 0)
  return sum / ratings.length
}

/** คะแนนความนิยม = ดาวเฉลี่ย × จำนวนรีวิว */
export function popularityScore(average, reviewCount) {
  const avg = Number(average)
  const count = Number(reviewCount)
  if (!Number.isFinite(avg) || !Number.isFinite(count) || count <= 0) return 0
  return avg * count
}

/**
 * แปลงข้อมูลร้านหนึ่งร้าน (รูปแบบที่ได้จาก Supabase) ให้มีสถิติพร้อมใช้
 * รองรับทั้งแบบที่แนบลิสต์ `reviews` มาด้วย และแบบที่นับมาแล้วเป็น review_count/average_rating
 */
export function summarizeRestaurant(restaurant) {
  const hasReviewList = Array.isArray(restaurant?.reviews)
  const ratings = hasReviewList ? usableRatings(restaurant.reviews) : []

  const reviewCount = hasReviewList ? ratings.length : Number(restaurant?.review_count) || 0
  const average = hasReviewList
    ? averageRating(ratings)
    : reviewCount > 0
      ? Number(restaurant?.average_rating) || 0
      : 0

  return {
    ...restaurant,
    reviewCount,
    averageRating: average,
    popularityScore: popularityScore(average, reviewCount),
  }
}

/**
 * ร้าน "ทั้งหมด" พร้อมสถิติ โดยไม่กรองจำนวนรีวิวทิ้ง
 * ใช้เป็นชุดข้อมูลของช่องค้นหา: ร้านที่ยังไม่มีรีวิวก็ต้องค้นเจอ
 * (ต่างจาก rankRestaurants ที่ตัดร้าน reviewCount < 1 ออกเพราะใช้ทำลิสต์อันดับ)
 */
export function summarizeAll(restaurants) {
  if (!Array.isArray(restaurants)) return []
  return restaurants.map(summarizeRestaurant)
}

const EARTH_RADIUS_KM = 6371

/**
 * ตัวเลขที่ใช้ได้จริงเท่านั้น คืน null ถ้าไม่ใช่
 * ไม่ใช้ Number() ตรงๆ เพราะ Number(null) / Number('') / Number(false) = 0
 * ซึ่งจะทำให้พิกัดที่ว่างเปล่ากลายเป็นละติจูด 0 (กลางมหาสมุทร) แทนที่จะถูกตีว่าไม่มีพิกัด
 */
function toFiniteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** true เมื่อ value มี lat/lng ที่เป็นตัวเลขใช้งานได้ */
export function isCoords(value) {
  if (!value) return false
  const lat = toFiniteNumber(value.lat)
  const lng = toFiniteNumber(value.lng)
  return lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

const toRadians = (degrees) => (degrees * Math.PI) / 180

/** ระยะทางเส้นตรงบนผิวโลกเป็นกิโลเมตร (haversine) — คืน null ถ้าพิกัดใช้ไม่ได้ */
export function distanceKm(from, to) {
  if (!isCoords(from) || !isCoords(to)) return null

  const lat1 = toFiniteNumber(from.lat)
  const lng1 = toFiniteNumber(from.lng)
  const lat2 = toFiniteNumber(to.lat)
  const lng2 = toFiniteNumber(to.lng)

  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** ระยะทางแบบอ่านง่าย เช่น 450 ม. / 1.2 กม. */
export function formatDistance(km) {
  const value = Number(km)
  if (!Number.isFinite(value) || value < 0) return ''
  if (value < 1) return `${Math.round(value * 1000)} ม.`
  if (value < 10) return `${value.toFixed(1)} กม.`
  return `${Math.round(value)} กม.`
}

function byPopularity(a, b) {
  if (b.popularityScore !== a.popularityScore) return b.popularityScore - a.popularityScore
  if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount
  if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating
  return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'th')
}

/**
 * กรองร้านที่ยังไม่มีรีวิวออก แล้วเรียงลำดับ
 *   - ไม่ส่ง origin (ไม่รู้ตำแหน่งผู้ใช้) → เรียงตามคะแนนความนิยมจากมากไปน้อย
 *     เสมอกันตัดสินด้วยจำนวนรีวิว → ดาวเฉลี่ย → ชื่อร้าน (ให้ผลลัพธ์คงที่)
 *   - ส่ง origin เป็นพิกัดผู้ใช้ → เรียงจากใกล้ไปไกล แล้วแนบ distanceKm ไปด้วย
 *     ร้านที่ไม่มีพิกัดจะไปอยู่ท้ายสุดและเรียงกันเองตามความนิยม
 */
export function rankRestaurants(restaurants, { minReviews = MIN_REVIEWS_FOR_LIST, origin = null } = {}) {
  if (!Array.isArray(restaurants)) return []

  const listed = restaurants
    .map(summarizeRestaurant)
    .filter((restaurant) => restaurant.reviewCount >= minReviews)

  if (!isCoords(origin)) return listed.sort(byPopularity)

  return listed
    .map((restaurant) => ({ ...restaurant, distanceKm: distanceKm(origin, restaurant) }))
    .sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return byPopularity(a, b)
      if (a.distanceKm === null) return 1
      if (b.distanceKm === null) return -1
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm
      return byPopularity(a, b)
    })
}

/** ข้อความดาวสำหรับแสดงผล เช่น 4.3 */
export function formatRating(average) {
  const avg = Number(average)
  if (!Number.isFinite(avg) || avg <= 0) return '-'
  return avg.toFixed(1)
}

/** ดาวแบบรูปภาพ เช่น ★★★★☆ */
export function starBar(average) {
  const rounded = Math.round(Number(average) || 0)
  const full = Math.min(MAX_RATING, Math.max(0, rounded))
  return '★'.repeat(full) + '☆'.repeat(MAX_RATING - full)
}
