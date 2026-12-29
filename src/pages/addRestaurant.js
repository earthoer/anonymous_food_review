import { insertRestaurant } from '../lib/data.js'
import { configNotice, setStatus } from '../lib/dom.js'
import { createMap, L } from '../lib/mapView.js'
import { getClient, isSupabaseConfigured } from '../lib/supabaseClient.js'
import { validateRestaurant } from '../lib/validation.js'

const statusEl = document.getElementById('status')
const mapEl = document.getElementById('map')
const form = document.getElementById('restaurant-form')
const formStatusEl = document.getElementById('form-status')
const submitButton = document.getElementById('submit-restaurant')
const pickedEl = document.getElementById('picked-location')

/** พิกัดที่ผู้ใช้คลิกเลือกบนแผนที่ — ไม่มีช่องกรอกที่อยู่ */
let picked = null
let marker = null

function showFieldErrors(errors) {
  for (const field of ['location', 'name', 'area', 'description']) {
    const el = document.getElementById(`error-${field}`)
    if (!el) continue
    el.textContent = errors[field] ?? ''
    el.hidden = !errors[field]
  }
}

function pickLocation(map, latlng) {
  picked = { lat: latlng.lat, lng: latlng.lng }
  if (marker) {
    marker.setLatLng(latlng)
  } else {
    marker = L.marker(latlng, { draggable: true }).addTo(map)
    marker.on('dragend', () => pickLocation(map, marker.getLatLng()))
  }
  pickedEl.textContent = `เลือกตำแหน่งแล้ว: ${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)} (ลากหมุดเพื่อปรับได้)`
}

async function handleSubmit(event) {
  event.preventDefault()

  const result = validateRestaurant({
    name: form.elements.name.value,
    area: form.elements.area.value,
    description: form.elements.description.value,
    lat: picked?.lat,
    lng: picked?.lng,
  })

  showFieldErrors(result.errors)
  if (!result.valid) {
    setStatus(formStatusEl, 'กรุณาตรวจสอบข้อมูลในฟอร์มอีกครั้ง', 'error')
    return
  }

  submitButton.disabled = true
  setStatus(formStatusEl, 'กำลังเพิ่มร้าน...')
  try {
    const restaurant = await insertRestaurant(getClient(), result.value)
    setStatus(formStatusEl, 'เพิ่มร้านแล้ว กำลังพาไปหน้ารีวิว...', 'success')
    window.location.href = `./restaurant.html?id=${encodeURIComponent(restaurant.id)}`
  } catch (error) {
    setStatus(formStatusEl, `เพิ่มร้านไม่สำเร็จ: ${error.message}`, 'error')
    submitButton.disabled = false
  }
}

function main() {
  if (!isSupabaseConfigured()) {
    statusEl.replaceWith(configNotice())
    form.hidden = true
    return
  }

  const map = createMap(mapEl)
  map.on('click', (event) => pickLocation(map, event.latlng))
  form.addEventListener('submit', handleSubmit)
}

main()
