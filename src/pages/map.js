import '../lib/theme.js'
import { formatNumber, h, render, renderModeBanner, restaurantHref, setStatus } from '../lib/dom.js'
import { flyToUserLocation, geoFallbackText } from '../lib/geolocation.js'
import { createMap, L } from '../lib/mapView.js'
import { formatRating, starBar, summarizeAll } from '../lib/popularity.js'
import { createSearchBox } from '../lib/search.js'
import { getClient } from '../lib/supabaseClient.js'

const statusEl = document.getElementById('status')
const mapEl = document.getElementById('map')
const searchMountEl = document.getElementById('search-mount')
const locateMountEl = document.getElementById('locate-mount')
const geoNoteEl = document.getElementById('geo-note')

const COLOR_REVIEWED = '#43845a'
const COLOR_NEW = '#dba52a'
const COLOR_USER = '#c04a35'

const FOCUS_ZOOM = 17
const USER_ZOOM = 15

/** หมุดของแต่ละร้าน ใช้ตอนค้นหาแล้วบินไปเปิด popup */
const markersById = new Map()
let centeredOnUser = false
let userMarker = null

function setGeoNote(message, kind = 'info') {
  geoNoteEl.textContent = message ?? ''
  geoNoteEl.className = message ? `locate-note locate-note--${kind}` : 'locate-note'
  geoNoteEl.hidden = !message
}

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
      href: restaurantHref(restaurant),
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
  markersById.set(restaurant.id, marker)
  return marker
}

/** หมุดตำแหน่งผู้ใช้มีได้ตัวเดียว กดซ้ำก็แค่ย้ายที่ ไม่สร้างซ้อน */
function setUserMarker(map, coords) {
  const position = [coords.lat, coords.lng]
  if (userMarker) {
    userMarker.setLatLng(position)
    return
  }
  userMarker = L.circleMarker(position, {
    radius: 8,
    weight: 3,
    color: COLOR_USER,
    fillColor: '#fffcf7',
    fillOpacity: 1,
  })
    .addTo(map)
    .bindPopup('ตำแหน่งของคุณ')
}

/** บินไปที่ร้านที่เลือกจากช่องค้นหา แล้วเปิด popup ให้เลย */
function focusRestaurant(map, restaurant) {
  const marker = markersById.get(restaurant.id)
  if (!marker) return
  map.flyTo(marker.getLatLng(), FOCUS_ZOOM, { duration: 0.8 })
  marker.openPopup()
}

/** ขอพิกัดใหม่แล้วบินไปที่ตำแหน่งผู้ใช้ — ใช้ทั้งตอนโหลดหน้าและตอนกดปุ่ม */
async function locateUser(map) {
  setGeoNote('กำลังขอตำแหน่งของคุณ...')
  const { status, coords } = await flyToUserLocation({ map, zoom: USER_ZOOM })

  if (status !== 'granted' || !coords) {
    setGeoNote(`${geoFallbackText(status)} แผนที่จะอยู่ที่กรุงเทพฯ ตามเดิม`)
    return false
  }

  centeredOnUser = true
  setUserMarker(map, coords)
  setGeoNote('เลื่อนแผนที่มาที่ตำแหน่งของคุณแล้ว — หมุดสีอิฐคือจุดที่คุณอยู่', 'ok')
  return true
}

/** ปุ่มที่ผู้ใช้กดเอง — เป็นทางที่เบราว์เซอร์ยอมถามสิทธิ์ให้แน่นอนกว่าการยิงตอนโหลดหน้า */
function renderLocateButton(map) {
  const button = h('button', {
    type: 'button',
    class: 'btn btn--ghost btn--sm locate-btn',
    text: 'ตำแหน่งของฉัน',
  })

  button.addEventListener('click', async () => {
    button.disabled = true
    try {
      await locateUser(map)
    } finally {
      button.disabled = false
    }
  })

  render(locateMountEl, [button])
}

async function main() {
  const client = getClient()
  renderModeBanner(client)

  const map = createMap(mapEl)
  renderLocateButton(map)

  const searchBox = createSearchBox({
    mount: searchMountEl,
    placeholder: 'ค้นหาชื่อร้านแล้วกดเพื่อบินไปที่หมุด',
    onSelect: (restaurant) => focusRestaurant(map, restaurant),
  })

  setStatus(statusEl, 'กำลังโหลดร้าน...')
  const locating = locateUser(map)

  try {
    const restaurants = summarizeAll(await client.getRestaurants())
    const markers = restaurants.map((restaurant) => addMarker(map, restaurant)).filter(Boolean)
    searchBox.setRestaurants(restaurants)

    if (markers.length === 0) {
      setStatus(statusEl, 'ยังไม่มีร้านในระบบ — เพิ่มร้านแรกได้ที่หน้า "เพิ่มร้าน"')
    } else {
      setStatus(statusEl, '')
      // ถ้าเลื่อนไปที่ตำแหน่งผู้ใช้แล้ว อย่าดึงกลับมาครอบหมุดทั้งหมด
      if (!centeredOnUser) {
        if (markers.length === 1) map.setView(markers[0].getLatLng(), 16)
        else map.fitBounds(L.featureGroup(markers).getBounds().pad(0.2))
      }
    }
  } catch (error) {
    setStatus(statusEl, `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, 'error')
  }

  await locating
}

main()
