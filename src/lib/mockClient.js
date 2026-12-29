import { createSeedState } from './mockData.js'

// โหมดทดลอง: ฐานข้อมูลจำลองที่ทำงานในเบราว์เซอร์ล้วนๆ
// ใช้ interface เดียวกับ client ตัวจริงใน data.js ทุกเมธอด
// หน้าเว็บจึงไม่ต้องรู้เลยว่ากำลังคุยกับ mock หรือ Supabase
//
// ข้อมูลที่เพิ่มระหว่างทดลองเก็บใน localStorage ของเครื่องผู้ใช้เอง
// ไม่ได้ส่งไปไหน และกดล้างได้จากแถบแจ้งเตือนด้านบนของทุกหน้า

export const MOCK_STORAGE_KEY = 'ran-ded:mock-db:v1'

/** localStorage ที่ใช้ได้จริงเท่านั้น (ไม่มีใน Node / โดนปิดใน private mode) */
function browserStorage() {
  try {
    const probe = '__ran-ded-probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return null
  }
}

/** ใช้แทน localStorage เมื่อเขียนลงเครื่องไม่ได้ — ข้อมูลอยู่แค่ในหน้าที่เปิดอยู่ */
function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function newId(prefix) {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

function newestFirst(a, b) {
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
}

/**
 * สร้าง client จำลอง
 * @param {object} options
 * @param {Storage|null} options.storage ที่เก็บ state (ไม่ใส่ = localStorage ถ้าใช้ได้)
 * @param {object} options.seed ข้อมูลตั้งต้น (ไม่ใส่ = ข้อมูลตัวอย่างใน mockData.js)
 */
export function createMockClient({ storage, seed } = {}) {
  const store = storage === undefined ? (browserStorage() ?? memoryStorage()) : (storage ?? memoryStorage())
  const seedState = seed ?? createSeedState()

  function readState() {
    try {
      const raw = store.getItem(MOCK_STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed?.restaurants) || !Array.isArray(parsed?.reviews)) return null
      return parsed
    } catch {
      return null
    }
  }

  let state = readState() ?? clone(seedState)

  function persist() {
    // เขียนไม่ได้ (quota เต็ม/ปิด storage) ก็ยังใช้งานต่อได้จาก state ในหน่วยความจำ
    try {
      store.setItem(MOCK_STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }

  function reviewsOf(restaurantId) {
    return state.reviews.filter((review) => review.restaurant_id === restaurantId)
  }

  function requireRestaurant(id) {
    const restaurant = state.restaurants.find((item) => item.id === id)
    if (!restaurant) throw new Error('ไม่พบร้านนี้ (ข้อมูลทดลองอาจถูกล้างไปแล้ว)')
    return restaurant
  }

  return {
    mode: 'mock',
    isMock: true,

    async getRestaurants() {
      return state.restaurants.map((restaurant) => ({
        ...clone(restaurant),
        reviews: reviewsOf(restaurant.id).map((review) => ({ rating: review.rating })),
      }))
    },

    async getRestaurant(id) {
      return clone(requireRestaurant(id))
    },

    async getReviews(restaurantId) {
      return clone(reviewsOf(restaurantId).sort(newestFirst))
    },

    async addRestaurant({ name, area = null, description = null, lat, lng }) {
      const restaurant = {
        id: newId('mock-r'),
        name,
        area: area || null,
        description: description || null,
        lat,
        lng,
        created_at: new Date().toISOString(),
      }
      state.restaurants.push(restaurant)
      persist()
      return clone(restaurant)
    },

    async addReview({ restaurantId, rating, comment, photoUrl = null }) {
      requireRestaurant(restaurantId)
      const review = {
        id: newId('mock-v'),
        restaurant_id: restaurantId,
        rating,
        comment,
        photo_url: photoUrl,
        report_count: 0,
        created_at: new Date().toISOString(),
      }
      state.reviews.push(review)
      persist()
      return clone(review)
    },

    /** แปลงรูปเป็น data URL เพื่อให้โหมดทดลองแสดงรูปได้โดยไม่ต้องมี storage จริง */
    async uploadPhoto(file) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'))
        reader.readAsDataURL(file)
      })
      return dataUrl
    },

    async reportReview(reviewId) {
      const review = state.reviews.find((item) => item.id === reviewId)
      if (!review) throw new Error('ไม่พบรีวิวนี้')
      review.report_count += 1
      persist()
      return true
    },

    /** ล้างข้อมูลทดลองทั้งหมด กลับไปเป็นชุดตั้งต้น */
    reset() {
      state = clone(seedState)
      try {
        store.removeItem(MOCK_STORAGE_KEY)
      } catch {
        /* ignore */
      }
      return true
    },
  }
}
