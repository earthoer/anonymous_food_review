import '../lib/theme.js'
import { formatNumber, h, render, renderModeBanner, setStatus } from '../lib/dom.js'
import { formatRating, rankRestaurants, starBar, summarizeRestaurant } from '../lib/popularity.js'
import { getClient } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const listEl = document.getElementById('restaurant-list')
const heroStatsEl = document.getElementById('hero-stats')

function statCell(label, value) {
  return h('div', { class: 'stat' }, [
    h('dt', { class: 'stat-label', text: label }),
    h('dd', { class: 'stat-value', text: String(value) }),
  ])
}

function renderHeroStats(all) {
  const reviewCount = all.reduce((total, restaurant) => total + restaurant.reviewCount, 0)
  const ratingSum = all.reduce(
    (total, restaurant) => total + restaurant.averageRating * restaurant.reviewCount,
    0,
  )
  render(heroStatsEl, [
    statCell('ร้านในระบบ', formatNumber(all.length)),
    statCell('รีวิวทั้งหมด', formatNumber(reviewCount)),
    statCell('ดาวเฉลี่ย', formatRating(reviewCount > 0 ? ratingSum / reviewCount : 0)),
  ])
}

function restaurantCard(restaurant, index) {
  return h('li', { class: index === 0 ? 'card card--featured' : 'card' }, [
    h('a', { class: 'card-link', href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}` }, [
      h('span', { class: 'card-rank', 'aria-hidden': 'true', text: String(index + 1) }),
      h('h3', { class: 'card-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
      h('p', { class: 'card-rating' }, [
        h('span', { class: 'stars', 'aria-hidden': 'true', text: starBar(restaurant.averageRating) }),
        h('span', { class: 'rating-value', text: formatRating(restaurant.averageRating) }),
        h('span', { class: 'review-count', text: `${formatNumber(restaurant.reviewCount)} รีวิว` }),
      ]),
      restaurant.area ? h('p', { class: 'chip', text: restaurant.area }) : null,
      restaurant.description ? h('p', { class: 'card-desc', text: restaurant.description }) : null,
      h('span', { class: 'card-cta', text: 'อ่านรีวิว' }),
    ]),
  ])
}

function emptyState() {
  return h('li', { class: 'empty-state' }, [
    h('p', { class: 'empty-title', text: 'ยังไม่มีร้านไหนถูกรีวิวเลย' }),
    h('p', { class: 'empty-text', text: 'เปิดแผนที่แล้วเลือกร้านที่อยากเล่าถึง เป็นคนแรกได้เลย' }),
    h('a', { class: 'btn btn--primary', href: './map.html', text: 'เปิดแผนที่ร้าน' }),
  ])
}

async function main() {
  const client = getClient()
  renderModeBanner(client)

  setStatus(statusEl, 'กำลังโหลดร้าน...')
  try {
    const restaurants = await client.getRestaurants()
    const summarized = restaurants.map(summarizeRestaurant)
    const ranked = rankRestaurants(restaurants)

    setStatus(statusEl, '')
    renderHeroStats(summarized)
    render(listEl, ranked.length ? ranked.map(restaurantCard) : [emptyState()])
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }
}

main()
