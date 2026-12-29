import { fetchRestaurantsWithRatings } from '../lib/data.js'
import { configNotice, h, render, setStatus } from '../lib/dom.js'
import { formatRating, popularityScore, starBar, summarizeRestaurant } from '../lib/popularity.js'
import { getClient, isSupabaseConfigured } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const overviewEl = document.getElementById('overview')
const topAreasEl = document.getElementById('top-areas')
const topRatedEl = document.getElementById('top-rated')
const needsReviewEl = document.getElementById('needs-review')

const TOP_N = 5
const NEEDS_REVIEW_N = 8

function stat(label, value) {
  return h('li', { class: 'stat' }, [
    h('span', { class: 'stat-value', text: String(value) }),
    h('span', { class: 'stat-label', text: label }),
  ])
}

/** รวมสถิติรายย่าน: ดาวเฉลี่ยถ่วงน้ำหนักด้วยจำนวนรีวิวของแต่ละร้าน */
function summarizeAreas(restaurants) {
  const areas = new Map()

  for (const restaurant of restaurants) {
    const name = (restaurant.area ?? '').trim()
    if (!name) continue
    const entry = areas.get(name) ?? { area: name, restaurantCount: 0, reviewCount: 0, ratingSum: 0 }
    entry.restaurantCount += 1
    entry.reviewCount += restaurant.reviewCount
    entry.ratingSum += restaurant.averageRating * restaurant.reviewCount
    areas.set(name, entry)
  }

  return [...areas.values()]
    .filter((entry) => entry.reviewCount > 0)
    .map((entry) => {
      const average = entry.ratingSum / entry.reviewCount
      return { ...entry, averageRating: average, popularityScore: popularityScore(average, entry.reviewCount) }
    })
    .sort((a, b) => b.popularityScore - a.popularityScore)
}

function rankItem(title, subtitle, href) {
  const content = [
    h('span', { class: 'rank-title', text: title }),
    h('span', { class: 'rank-sub', text: subtitle }),
  ]
  return h('li', { class: 'rank-item' }, [href ? h('a', { href }, content) : h('div', {}, content)])
}

function emptyItem(message) {
  return h('li', { class: 'empty-state', text: message })
}

function renderInsights(restaurants) {
  const reviewed = restaurants.filter((restaurant) => restaurant.reviewCount > 0)
  const totalReviews = restaurants.reduce((total, restaurant) => total + restaurant.reviewCount, 0)
  const ratingSum = restaurants.reduce(
    (total, restaurant) => total + restaurant.averageRating * restaurant.reviewCount,
    0,
  )
  const siteAverage = totalReviews > 0 ? ratingSum / totalReviews : 0

  render(overviewEl, [
    stat('ร้านทั้งหมด', restaurants.length),
    stat('ร้านที่มีรีวิวแล้ว', reviewed.length),
    stat('รีวิวทั้งหมด', totalReviews),
    stat('ดาวเฉลี่ยทั้งเว็บ', formatRating(siteAverage)),
  ])

  const areas = summarizeAreas(restaurants).slice(0, TOP_N)
  render(
    topAreasEl,
    areas.length
      ? areas.map((area) =>
          rankItem(
            area.area,
            `${starBar(area.averageRating)} ${formatRating(area.averageRating)} · ${area.reviewCount} รีวิว จาก ${area.restaurantCount} ร้าน`,
          ),
        )
      : [emptyItem('ยังไม่มีย่านที่มีรีวิว (ร้านที่เพิ่มเข้ามายังไม่ได้ระบุย่าน หรือยังไม่มีรีวิว)')],
  )

  const topRated = [...reviewed]
    .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)
    .slice(0, TOP_N)
  render(
    topRatedEl,
    topRated.length
      ? topRated.map((restaurant) =>
          rankItem(
            restaurant.name ?? 'ไม่มีชื่อร้าน',
            `${starBar(restaurant.averageRating)} ${formatRating(restaurant.averageRating)} · ${restaurant.reviewCount} รีวิว`,
            `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`,
          ),
        )
      : [emptyItem('ยังไม่มีรีวิวในระบบ')],
  )

  const needsReview = restaurants
    .filter((restaurant) => restaurant.reviewCount === 0)
    .slice(0, NEEDS_REVIEW_N)
  render(
    needsReviewEl,
    needsReview.length
      ? needsReview.map((restaurant) =>
          rankItem(
            restaurant.name ?? 'ไม่มีชื่อร้าน',
            restaurant.area ? `ย่าน${restaurant.area}` : 'รอรีวิวแรก',
            `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`,
          ),
        )
      : [emptyItem('ทุกร้านในระบบมีรีวิวแล้ว')],
  )
}

async function main() {
  if (!isSupabaseConfigured()) {
    statusEl.replaceWith(configNotice())
    return
  }

  setStatus(statusEl, 'กำลังสรุปข้อมูล...')
  try {
    const restaurants = (await fetchRestaurantsWithRatings(getClient())).map(summarizeRestaurant)
    setStatus(statusEl, '')
    renderInsights(restaurants)
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }
}

main()
