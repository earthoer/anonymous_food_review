import { fetchRestaurantsWithRatings } from '../lib/data.js'
import { configNotice, h, render, setStatus } from '../lib/dom.js'
import { formatRating, rankRestaurants, starBar } from '../lib/popularity.js'
import { getClient, isSupabaseConfigured } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const listEl = document.getElementById('restaurant-list')

function restaurantCard(restaurant, index) {
  return h('li', { class: 'card' }, [
    h('a', { class: 'card-link', href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}` }, [
      h('span', { class: 'card-rank', text: `#${index + 1}` }),
      h('h2', { class: 'card-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
      h('p', { class: 'card-rating' }, [
        h('span', { class: 'stars', 'aria-hidden': 'true', text: starBar(restaurant.averageRating) }),
        h('span', { class: 'rating-value', text: formatRating(restaurant.averageRating) }),
        h('span', { class: 'review-count', text: `${restaurant.reviewCount} รีวิว` }),
      ]),
      restaurant.area ? h('p', { class: 'card-area', text: `ย่าน${restaurant.area}` }) : null,
      restaurant.description ? h('p', { class: 'card-desc', text: restaurant.description }) : null,
    ]),
  ])
}

function emptyState() {
  return h('li', { class: 'empty-state' }, [
    h('p', { text: 'ยังไม่มีร้านไหนถูกรีวิวเลย' }),
    h('a', { class: 'button', href: './map.html' }, ['หาร้านบนแผนที่แล้วรีวิวเป็นคนแรก']),
  ])
}

async function main() {
  if (!isSupabaseConfigured()) {
    statusEl.replaceWith(configNotice())
    return
  }

  setStatus(statusEl, 'กำลังโหลดร้าน...')
  try {
    const restaurants = await fetchRestaurantsWithRatings(getClient())
    const ranked = rankRestaurants(restaurants)
    setStatus(statusEl, '')
    render(listEl, ranked.length ? ranked.map(restaurantCard) : [emptyState()])
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }
}

main()
