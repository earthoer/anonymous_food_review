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
 * กรองร้านที่ยังไม่มีรีวิวออก แล้วเรียงตามคะแนนความนิยมจากมากไปน้อย
 * เสมอกันตัดสินด้วยจำนวนรีวิว → ดาวเฉลี่ย → ชื่อร้าน (ให้ผลลัพธ์คงที่)
 */
export function rankRestaurants(restaurants, { minReviews = MIN_REVIEWS_FOR_LIST } = {}) {
  if (!Array.isArray(restaurants)) return []

  return restaurants
    .map(summarizeRestaurant)
    .filter((restaurant) => restaurant.reviewCount >= minReviews)
    .sort((a, b) => {
      if (b.popularityScore !== a.popularityScore) return b.popularityScore - a.popularityScore
      if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating
      return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'th')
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
