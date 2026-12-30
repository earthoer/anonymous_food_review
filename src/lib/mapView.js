import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM } from './supabaseConfig.js'

// Leaflet หา path รูป marker เองไม่ได้เมื่อผ่าน bundler จึงต้องชี้ให้ตรงๆ
// (Vite จะแปลง import เหล่านี้เป็น URL แบบ relative ตาม base './')
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

/** สร้างแผนที่ OpenStreetMap (ไม่ต้องใช้ API key) */
export function createMap(element, { center = DEFAULT_MAP_CENTER, zoom = DEFAULT_MAP_ZOOM } = {}) {
  const map = L.map(element).setView(center, zoom)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; ผู้ร่วมสร้าง <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)

  // Leaflet จำขนาดคอนเทนเนอร์ไว้ตอนสร้าง ถ้าขนาดเปลี่ยนทีหลัง (ฟอนต์โหลดเสร็จ,
  // แถบโหมดทดลองโผล่, scrollbar ปรากฏ, สลับ layout ตาม breakpoint)
  // มันจะวาดไทล์/หมุดด้วยขนาดเก่า ทำให้หมุดหลุดออกนอกกรอบที่มองเห็น
  const refreshSize = () => map.invalidateSize({ animate: false })
  requestAnimationFrame(refreshSize)
  if (document.fonts?.ready) document.fonts.ready.then(refreshSize).catch(() => {})
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(refreshSize).observe(element)
  }

  return map
}

export { L }
