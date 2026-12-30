// ขอตำแหน่งผู้ใช้แบบ "ถามใหม่ทุกครั้งที่เข้าหน้า"
//
// เว็บนี้ไม่เก็บพิกัดไว้ที่ไหนเลย ไม่ลง localStorage ไม่ส่งขึ้นฐานข้อมูล
// ใช้แค่ในหน่วยความจำของหน้าที่เปิดอยู่เพื่อเรียงลิสต์/เลื่อนแผนที่เท่านั้น
// (maximumAge: 0 = ไม่เอาพิกัดที่เบราว์เซอร์แคชไว้ด้วย)
//
// ป๊อปอัปขออนุญาตจะโผล่ซ้ำทุกครั้งหรือไม่ เป็นการตัดสินใจของเบราว์เซอร์เอง
// เว็บสั่งไม่ได้ ถ้าผู้ใช้เคยกด "บล็อก" ไว้ เบราว์เซอร์จะตอบปฏิเสธทันทีโดยไม่ถามอีก

export const GEO_OPTIONS = {
  enableHighAccuracy: false,
  timeout: 8000,
  maximumAge: 0,
}

/** รหัสของ GeolocationPositionError.PERMISSION_DENIED */
const PERMISSION_DENIED = 1

/**
 * ขอพิกัดผู้ใช้ — สัญญานี้ไม่มีวัน reject เพื่อไม่ให้ error ค้างบล็อกหน้าเว็บ
 * @returns {Promise<{status: 'granted'|'denied'|'unsupported'|'error', coords: {lat:number,lng:number}|null}>}
 */
export function requestUserLocation({ geolocation, options = GEO_OPTIONS } = {}) {
  const api = geolocation === undefined ? globalThis.navigator?.geolocation : geolocation

  return new Promise((resolve) => {
    if (!api || typeof api.getCurrentPosition !== 'function') {
      resolve({ status: 'unsupported', coords: null })
      return
    }

    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    try {
      api.getCurrentPosition(
        (position) => {
          const lat = Number(position?.coords?.latitude)
          const lng = Number(position?.coords?.longitude)
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            finish({ status: 'error', coords: null })
            return
          }
          finish({ status: 'granted', coords: { lat, lng } })
        },
        (error) => {
          finish({
            status: error?.code === PERMISSION_DENIED ? 'denied' : 'error',
            coords: null,
          })
        },
        options,
      )
    } catch {
      finish({ status: 'error', coords: null })
    }
  })
}

/**
 * ขอพิกัดแล้วเลื่อนแผนที่ไปที่ตำแหน่งนั้น
 *
 * ขอใหม่ทุกครั้งที่ถูกเรียก (ไม่มีการแคชพิกัดไว้ใช้ซ้ำ) จึงใช้ได้ทั้งตอนโหลดหน้า
 * และตอนผู้ใช้กดปุ่ม "ตำแหน่งของฉัน" เอง — การกดเองเป็นทางที่เชื่อถือได้กว่า
 * เพราะหลายเบราว์เซอร์จะเมิน/บล็อกคำขอที่ยิงเองตอนโหลดหน้าโดยไม่มี user gesture
 *
 * @returns {Promise<{status: string, coords: {lat:number,lng:number}|null}>} ผลเดียวกับ requestUserLocation
 */
export async function flyToUserLocation({ map, request = requestUserLocation, zoom = 15 } = {}) {
  const result = await request()
  const coords = result?.coords

  if (result?.status !== 'granted' || !coords) return result

  const target = [coords.lat, coords.lng]
  if (typeof map?.flyTo === 'function') map.flyTo(target, zoom, { duration: 0.8 })
  else if (typeof map?.setView === 'function') map.setView(target, zoom)

  return result
}

/** ข้อความอธิบายตอนที่ขอตำแหน่งไม่สำเร็จ (ใช้เป็นหมายเหตุ ไม่ใช่ error) */
export function geoFallbackText(status) {
  switch (status) {
    case 'denied':
      return 'ไม่ได้รับอนุญาตให้ใช้ตำแหน่ง — ใช้การเรียงตามความนิยมแทน'
    case 'unsupported':
      return 'เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง — ใช้การเรียงตามความนิยมแทน'
    default:
      return 'หาตำแหน่งของคุณไม่สำเร็จ — ใช้การเรียงตามความนิยมแทน'
  }
}
