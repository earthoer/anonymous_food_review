import {
  fetchRestaurant,
  insertReview,
  reportReview,
  uploadReviewPhoto,
} from '../lib/data.js'
import { configNotice, formatDate, h, queryParam, render, setStatus } from '../lib/dom.js'
import { averageRating, formatRating, starBar } from '../lib/popularity.js'
import { createMap, L } from '../lib/mapView.js'
import { getClient, isSupabaseConfigured } from '../lib/supabaseClient.js'
import { MAX_COMMENT_LENGTH, validatePhoto, validateReview } from '../lib/validation.js'

const statusEl = document.getElementById('status')
const detailEl = document.getElementById('restaurant-detail')
const mapEl = document.getElementById('detail-map')
const reviewListEl = document.getElementById('review-list')
const reviewCountEl = document.getElementById('review-count')
const form = document.getElementById('review-form')
const formStatusEl = document.getElementById('form-status')
const submitButton = document.getElementById('submit-review')
const commentEl = document.getElementById('comment')
const commentCountEl = document.getElementById('comment-count')
const photoEl = document.getElementById('photo')

const restaurantId = queryParam('id')
let detailMap = null

/** อนุญาตเฉพาะรูปจาก http(s) เพราะ URL มาจากข้อมูลที่ใครก็ส่งเข้ามาได้ */
function safePhotoUrl(url) {
  if (typeof url !== 'string') return null
  return /^https?:\/\//i.test(url) ? url : null
}

function showFieldErrors(errors) {
  for (const field of ['rating', 'comment', 'photo']) {
    const el = document.getElementById(`error-${field}`)
    if (!el) continue
    el.textContent = errors[field] ?? ''
    el.hidden = !errors[field]
  }
}

function renderDetail(restaurant) {
  const ratings = restaurant.reviews ?? []
  const average = averageRating(ratings)

  document.title = `${restaurant.name} · ร้านเด็ด`
  render(detailEl, [
    h('p', { class: 'breadcrumb' }, [h('a', { href: './index.html', text: '← กลับหน้ายอดนิยม' })]),
    h('h1', { class: 'detail-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
    h('p', { class: 'card-rating' }, [
      h('span', { class: 'stars', 'aria-hidden': 'true', text: starBar(average) }),
      h('span', { class: 'rating-value', text: formatRating(average) }),
      h('span', {
        class: 'review-count',
        text: ratings.length ? `${ratings.length} รีวิว` : 'ยังไม่มีรีวิว — เป็นคนแรกได้เลย',
      }),
    ]),
    restaurant.area ? h('p', { class: 'detail-area', text: `ย่าน${restaurant.area}` }) : null,
    restaurant.description ? h('p', { class: 'detail-desc', text: restaurant.description }) : null,
  ])
}

function renderMap(restaurant) {
  const lat = Number(restaurant.lat)
  const lng = Number(restaurant.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

  mapEl.hidden = false
  if (!detailMap) {
    detailMap = createMap(mapEl, { center: [lat, lng], zoom: 16 })
  } else {
    detailMap.setView([lat, lng], 16)
  }
  L.marker([lat, lng]).addTo(detailMap).bindPopup(restaurant.name ?? 'ร้านนี้')
}

function reportButton(review) {
  const button = h('button', {
    type: 'button',
    class: 'button button--ghost button--small',
    text: 'รายงานรีวิวนี้',
  })

  button.addEventListener('click', async () => {
    button.disabled = true
    button.textContent = 'กำลังส่ง...'
    try {
      await reportReview(getClient(), review.id)
      button.textContent = 'รายงานแล้ว ขอบคุณครับ'
    } catch (error) {
      button.disabled = false
      button.textContent = `รายงานไม่สำเร็จ: ${error.message}`
    }
  })

  return button
}

function reviewItem(review) {
  const photoUrl = safePhotoUrl(review.photo_url)
  return h('li', { class: 'review' }, [
    h('div', { class: 'review-head' }, [
      h('span', { class: 'stars', 'aria-hidden': 'true', text: starBar(review.rating) }),
      h('span', { class: 'sr-only', text: `${review.rating} ดาว` }),
      h('span', { class: 'review-date', text: formatDate(review.created_at) }),
    ]),
    h('p', { class: 'review-comment', text: review.comment ?? '' }),
    photoUrl
      ? h('img', {
          class: 'review-photo',
          src: photoUrl,
          alt: 'รูปจากรีวิว',
          loading: 'lazy',
          referrerpolicy: 'no-referrer',
        })
      : null,
    h('div', { class: 'review-actions' }, [reportButton(review)]),
  ])
}

function renderReviews(reviews) {
  reviewCountEl.textContent = String(reviews.length)
  render(
    reviewListEl,
    reviews.length
      ? reviews.map(reviewItem)
      : [h('li', { class: 'empty-state', text: 'ยังไม่มีรีวิว เขียนรีวิวแรกได้เลย' })],
  )
}

async function load() {
  const restaurant = await fetchRestaurant(getClient(), restaurantId)
  if (!restaurant) throw new Error('ไม่พบร้านนี้')
  renderDetail(restaurant)
  renderMap(restaurant)
  renderReviews(restaurant.reviews ?? [])
}

async function handleSubmit(event) {
  event.preventDefault()

  const file = photoEl.files?.[0] ?? null
  const review = validateReview({
    rating: form.elements.rating.value,
    comment: commentEl.value,
  })
  const photo = validatePhoto(file)

  showFieldErrors({ ...review.errors, ...photo.errors })
  if (!review.valid || !photo.valid) {
    setStatus(formStatusEl, 'กรุณาตรวจสอบข้อมูลในฟอร์มอีกครั้ง', 'error')
    return
  }

  submitButton.disabled = true
  setStatus(formStatusEl, 'กำลังส่งรีวิว...')
  try {
    const client = getClient()
    const photoUrl = file ? await uploadReviewPhoto(client, file) : null
    await insertReview(client, {
      restaurantId,
      rating: review.value.rating,
      comment: review.value.comment,
      photoUrl,
    })

    form.reset()
    commentCountEl.textContent = '0'
    setStatus(formStatusEl, 'ส่งรีวิวแล้ว ขอบคุณครับ', 'success')
    await load()
  } catch (error) {
    setStatus(formStatusEl, `ส่งรีวิวไม่สำเร็จ: ${error.message}`, 'error')
  } finally {
    submitButton.disabled = false
  }
}

async function main() {
  if (!isSupabaseConfigured()) {
    statusEl.replaceWith(configNotice())
    form.hidden = true
    return
  }
  if (!restaurantId) {
    setStatus(statusEl, 'ไม่พบรหัสร้านใน URL กรุณาเลือกร้านจากหน้ายอดนิยมหรือแผนที่', 'error')
    form.hidden = true
    return
  }

  commentEl.addEventListener('input', () => {
    commentCountEl.textContent = String(Math.min(commentEl.value.length, MAX_COMMENT_LENGTH))
  })
  form.addEventListener('submit', handleSubmit)

  setStatus(statusEl, 'กำลังโหลดข้อมูลร้าน...')
  try {
    await load()
    setStatus(statusEl, '')
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
    form.hidden = true
  }
}

main()
