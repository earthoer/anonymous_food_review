import '../lib/theme.js'
import { formatNumber, h, render, renderModeBanner, setStatus } from '../lib/dom.js'
import { formatRating, popularityScore, starBar, summarizeRestaurant } from '../lib/popularity.js'
import { getClient } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const overviewEl = document.getElementById('overview')
const topAreasEl = document.getElementById('top-areas')
const topRatedEl = document.getElementById('top-rated')
const needsReviewEl = document.getElementById('needs-review')

const TOP_N = 5
const NEEDS_REVIEW_N = 8

function statCell(label, value) {
  return h('div', { class: 'stat' }, [
    h('dt', { class: 'stat-label', text: label }),
    h('dd', { class: 'stat-value', text: String(value) }),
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

function rankItem({ title, subtitle, href, ratio = 0 }) {
  const inner = [
    h('span', { class: 'rank-title', text: title }),
    h('span', { class: 'rank-sub', text: subtitle }),
    ratio > 0
      ? h('span', { class: 'rank-meter', 'aria-hidden': 'true', style: `--meter:${Math.round(ratio * 100)}%` })
      : null,
  ]
  return h('li', { class: 'rank-item' }, [
    href ? h('a', { class: 'rank-body', href }, inner) : h('div', { class: 'rank-body' }, inner),
  ])
}

function emptyItem(message) {
  return h('li', { class: 'empty-state' }, [h('p', { class: 'empty-text', text: message })])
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
    statCell('ร้านทั้งหมด', formatNumber(restaurants.length)),
    statCell('ร้านที่มีรีวิวแล้ว', formatNumber(reviewed.length)),
    statCell('รีวิวทั้งหมด', formatNumber(totalReviews)),
    statCell('ดาวเฉลี่ยทั้งเว็บ', formatRating(siteAverage)),
  ])

  const areas = summarizeAreas(restaurants).slice(0, TOP_N)
  const maxAreaScore = areas[0]?.popularityScore ?? 0
  render(
    topAreasEl,
    areas.length
      ? areas.map((area) =>
          rankItem({
            title: area.area,
            subtitle: `${starBar(area.averageRating)} ${formatRating(area.averageRating)} · ${formatNumber(area.reviewCount)} รีวิว จาก ${formatNumber(area.restaurantCount)} ร้าน`,
            ratio: maxAreaScore > 0 ? area.popularityScore / maxAreaScore : 0,
          }),
        )
      : [emptyItem('ยังไม่มีย่านที่มีรีวิว — ร้านที่เพิ่มเข้ามาอาจยังไม่ได้ระบุย่าน')],
  )

  const topRated = [...reviewed]
    .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)
    .slice(0, TOP_N)
  const maxRatedScore = Math.max(...topRated.map((restaurant) => restaurant.popularityScore), 0)
  render(
    topRatedEl,
    topRated.length
      ? topRated.map((restaurant) =>
          rankItem({
            title: restaurant.name ?? 'ไม่มีชื่อร้าน',
            subtitle: `${starBar(restaurant.averageRating)} ${formatRating(restaurant.averageRating)} · ${formatNumber(restaurant.reviewCount)} รีวิว`,
            href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`,
            ratio: maxRatedScore > 0 ? restaurant.popularityScore / maxRatedScore : 0,
          }),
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
          rankItem({
            title: restaurant.name ?? 'ไม่มีชื่อร้าน',
            subtitle: restaurant.area ? `ย่าน${restaurant.area}` : 'รอรีวิวแรก',
            href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`,
          }),
        )
      : [emptyItem('ทุกร้านในระบบมีรีวิวแล้ว')],
  )
}

async function main() {
  const client = getClient()
  renderModeBanner(client)

  setStatus(statusEl, 'กำลังสรุปข้อมูล...')
  try {
    const restaurants = (await client.getRestaurants()).map(summarizeRestaurant)
    setStatus(statusEl, '')
    renderInsights(restaurants)
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }
}

main()
