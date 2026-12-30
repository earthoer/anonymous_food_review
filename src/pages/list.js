import '../lib/theme.js'
import { formatNumber, h, render, renderModeBanner, setStatus } from '../lib/dom.js'
import { geoFallbackText, requestUserLocation } from '../lib/geolocation.js'
import { formatDistance, formatRating, rankRestaurants, starBar, summarizeRestaurant } from '../lib/popularity.js'
import { createSearchBox, matchesName } from '../lib/search.js'
import { getClient } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const listEl = document.getElementById('restaurant-list')
const heroStatsEl = document.getElementById('hero-stats')
const searchMountEl = document.getElementById('search-mount')
const sortSwitchEl = document.getElementById('sort-switch')
const geoNoteEl = document.getElementById('geo-note')

/** สถานะของหน้านี้ อยู่ในหน่วยความจำอย่างเดียว ไม่ถูกเก็บลงเครื่อง */
const state = {
  restaurants: [],
  userCoords: null,
  sortMode: 'popular', // 'popular' | 'near'
  query: '',
  selectedId: null,
}

let searchBox = null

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

function setGeoNote(message, kind = 'info') {
  geoNoteEl.textContent = message ?? ''
  geoNoteEl.className = message ? `locate-note locate-note--${kind}` : 'locate-note'
  geoNoteEl.hidden = !message
}

function restaurantCard(restaurant, index, { showRank }) {
  const distance = Number.isFinite(restaurant.distanceKm) ? formatDistance(restaurant.distanceKm) : ''
  const tags = [
    restaurant.area ? h('span', { class: 'chip', text: restaurant.area }) : null,
    distance ? h('span', { class: 'chip chip--distance', text: `ห่าง ${distance}` }) : null,
  ].filter(Boolean)

  return h('li', { class: index === 0 ? 'card card--featured' : 'card' }, [
    h('a', { class: 'card-link', href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}` }, [
      showRank ? h('span', { class: 'card-rank', 'aria-hidden': 'true', text: String(index + 1) }) : null,
      h('h3', { class: 'card-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
      h('p', { class: 'card-rating' }, [
        h('span', { class: 'stars', 'aria-hidden': 'true', text: starBar(restaurant.averageRating) }),
        h('span', { class: 'rating-value', text: formatRating(restaurant.averageRating) }),
        h('span', { class: 'review-count', text: `${formatNumber(restaurant.reviewCount)} รีวิว` }),
      ]),
      tags.length ? h('p', { class: 'card-tags' }, tags) : null,
      restaurant.description ? h('p', { class: 'card-desc', text: restaurant.description }) : null,
      h('span', { class: 'card-cta', text: 'อ่านรีวิว' }),
    ]),
  ])
}

function emptyState() {
  if (state.query || state.selectedId) {
    const button = h('button', { type: 'button', class: 'btn btn--ghost', text: 'ล้างคำค้น' })
    button.addEventListener('click', resetSearch)
    return h('li', { class: 'empty-state' }, [
      h('p', { class: 'empty-title', text: 'ไม่พบร้านที่ชื่อตรงกับคำค้น' }),
      h('p', {
        class: 'empty-text',
        text: 'ลองพิมพ์สั้นลง หรือร้านนั้นอาจยังไม่มีรีวิว ลองหาในหน้าแผนที่ดู',
      }),
      button,
    ])
  }

  return h('li', { class: 'empty-state' }, [
    h('p', { class: 'empty-title', text: 'ยังไม่มีร้านไหนถูกรีวิวเลย' }),
    h('p', { class: 'empty-text', text: 'เปิดแผนที่แล้วเลือกร้านที่อยากเล่าถึง เป็นคนแรกได้เลย' }),
    h('a', { class: 'btn btn--primary', href: './map.html', text: 'เปิดแผนที่ร้าน' }),
  ])
}

/** รายการร้านที่หน้านี้แสดงได้ (มีรีวิวแล้ว) เรียงตามโหมดที่เลือกอยู่ */
function rankedForCurrentMode() {
  const origin = state.sortMode === 'near' ? state.userCoords : null
  return rankRestaurants(state.restaurants, { origin })
}

function renderList() {
  const ranked = rankedForCurrentMode()
  searchBox?.setRestaurants(ranked)

  let visible = ranked
  if (state.selectedId) {
    visible = ranked.filter((restaurant) => restaurant.id === state.selectedId)
  } else if (state.query.trim() !== '') {
    visible = ranked.filter((restaurant) => matchesName(restaurant.name, state.query))
  }

  const showRank = state.sortMode === 'popular' && !state.selectedId && state.query.trim() === ''
  render(
    listEl,
    visible.length
      ? visible.map((restaurant, index) => restaurantCard(restaurant, index, { showRank }))
      : [emptyState()],
  )
}

function renderSortSwitch() {
  if (!state.userCoords) {
    sortSwitchEl.hidden = true
    return
  }

  const options = [
    { mode: 'near', label: 'ใกล้ฉัน' },
    { mode: 'popular', label: 'ยอดนิยม' },
  ]

  render(
    sortSwitchEl,
    options.map(({ mode, label }) => {
      const active = state.sortMode === mode
      const button = h('button', {
        type: 'button',
        class: active ? 'sort-btn sort-btn--active' : 'sort-btn',
        'aria-pressed': active ? 'true' : 'false',
        text: label,
      })
      button.addEventListener('click', () => {
        if (state.sortMode === mode) return
        state.sortMode = mode
        renderSortSwitch()
        renderList()
      })
      return button
    }),
  )
  sortSwitchEl.hidden = false
}

function resetSearch() {
  state.query = ''
  state.selectedId = null
  searchBox?.clear()
  renderList()
}

/** ขอตำแหน่งใหม่ทุกครั้งที่เข้าหน้า ไม่บล็อกการแสดงผลที่เรนเดอร์ไปแล้ว */
async function applyUserLocation() {
  setGeoNote('กำลังขอตำแหน่งของคุณเพื่อหาร้านใกล้ตัว...')
  const { status, coords } = await requestUserLocation()

  if (status !== 'granted' || !coords) {
    state.userCoords = null
    setGeoNote(geoFallbackText(status))
    renderSortSwitch()
    return
  }

  state.userCoords = coords
  state.sortMode = 'near'
  setGeoNote('เรียงจากร้านที่ใกล้ตำแหน่งของคุณที่สุด', 'ok')
  renderSortSwitch()
  renderList()
}

async function main() {
  const client = getClient()
  renderModeBanner(client)

  searchBox = createSearchBox({
    mount: searchMountEl,
    placeholder: 'ค้นหาชื่อร้าน เช่น ก๋วยเตี๋ยว',
    onQueryChange: (query) => {
      state.query = query
      state.selectedId = null
      renderList()
    },
    onSelect: (restaurant) => {
      state.selectedId = restaurant.id
      state.query = restaurant.name ?? ''
      renderList()
    },
  })

  setStatus(statusEl, 'กำลังโหลดร้าน...')
  try {
    state.restaurants = await client.getRestaurants()
    setStatus(statusEl, '')
    renderHeroStats(state.restaurants.map(summarizeRestaurant))
    renderList()
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
    return
  }

  await applyUserLocation()
}

main()
