import '../lib/theme.js'
import { formatNumber, h, renderModeBanner, setStatus } from '../lib/dom.js'
import { createMap, L } from '../lib/mapView.js'
import { formatRating, starBar, summarizeRestaurant } from '../lib/popularity.js'
import { getClient } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const mapEl = document.getElementById('map')

const COLOR_REVIEWED = '#43845a'
const COLOR_NEW = '#dba52a'

function popupContent(restaurant) {
  const reviewed = restaurant.reviewCount > 0
  return h('div', { class: 'map-popup' }, [
    h('strong', { class: 'map-popup-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
    restaurant.area ? h('span', { class: 'map-popup-area', text: restaurant.area }) : null,
    h('span', {
      class: 'map-popup-rating',
      text: reviewed
        ? `${starBar(restaurant.averageRating)} ${formatRating(restaurant.averageRating)} · ${formatNumber(restaurant.reviewCount)} รีวิว`
        : 'ยังไม่มีรีวิว',
    }),
    h('a', {
      class: 'map-popup-link',
      href: `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`,
      text: reviewed ? 'ดูรีวิวทั้งหมด' : 'รีวิวร้านนี้เป็นคนแรก',
    }),
  ])
}

function addMarker(map, restaurant) {
  const lat = Number(restaurant.lat)
  const lng = Number(restaurant.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

  const reviewed = restaurant.reviewCount > 0
  const marker = L.circleMarker([lat, lng], {
    radius: reviewed ? 10 : 8,
    weight: 2.5,
    color: '#fffcf7',
    fillColor: reviewed ? COLOR_REVIEWED : COLOR_NEW,
    fillOpacity: 1,
  })
  marker.bindPopup(popupContent(restaurant))
  marker.addTo(map)
  return marker
}

async function main() {
  const client = getClient()
  renderModeBanner(client)

  const map = createMap(mapEl)
  setStatus(statusEl, 'กำลังโหลดร้าน...')
  try {
    const restaurants = (await client.getRestaurants()).map(summarizeRestaurant)
    const markers = restaurants.map((restaurant) => addMarker(map, restaurant)).filter(Boolean)

    if (markers.length === 1) {
      map.setView(markers[0].getLatLng(), 16)
      setStatus(statusEl, '')
    } else if (markers.length > 1) {
      map.fitBounds(L.featureGroup(markers).getBounds().pad(0.2))
      setStatus(statusEl, '')
    } else {
      setStatus(statusEl, 'ยังไม่มีร้านในระบบ — เพิ่มร้านแรกได้ที่หน้า "เพิ่มร้าน"')
    }
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }
}

main()
