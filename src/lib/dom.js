// ตัวช่วยสร้าง DOM เล็กๆ — ใช้ textContent ตลอด ไม่ใช้ innerHTML กับข้อความจากผู้ใช้
// เพราะรีวิวทั้งหมดมาจากคนนิรนาม จึงต้องกัน HTML/script ที่แทรกมา

/**
 * h('div', { class: 'card' }, ['ข้อความ', h('b', {}, ['ตัวหนา'])])
 */
export function h(tag, props = {}, children = []) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue
    if (key === 'class') node.className = value
    else if (key === 'text') node.textContent = value
    else if (key === 'style') node.setAttribute('style', value)
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value)
    } else node.setAttribute(key, value)
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue
    node.append(typeof child === 'string' || typeof child === 'number' ? String(child) : child)
  }
  return node
}

/** ล้างลูกทั้งหมดแล้วใส่เนื้อหาใหม่ */
export function render(container, children) {
  if (!container) return
  container.replaceChildren(...[].concat(children).filter(Boolean))
}

/** แสดงข้อความสถานะ/ข้อผิดพลาดในกล่องเดียวกัน */
export function setStatus(container, message, kind = 'info') {
  if (!container) return
  container.textContent = message ?? ''
  container.className = message ? `status status--${kind}` : 'status'
  container.hidden = !message
}

/** วันที่แบบอ่านง่าย (ไม่แสดงเวลาเพื่อลดการระบุตัวตนของผู้รีวิว) */
export function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
}

/** อ่าน query string เช่น ?id=... */
export function queryParam(name) {
  return new URLSearchParams(window.location.search).get(name)
}

/** ลิงก์ไปหน้ารายละเอียดร้าน (relative เสมอ เพราะเว็บอยู่ใต้ subpath ของ GitHub Pages) */
export function restaurantHref(restaurant) {
  const id = typeof restaurant === 'object' && restaurant !== null ? restaurant.id : restaurant
  return `./restaurant.html?id=${encodeURIComponent(id ?? '')}`
}

/** ตัวเลขแบบมีคอมมา เช่น 1,204 */
export function formatNumber(value) {
  return Number(value ?? 0).toLocaleString('th-TH')
}

/**
 * แถบแจ้งว่ากำลังอยู่ในโหมดทดลอง พร้อมปุ่มล้างข้อมูลทดลอง
 * ไม่ทำอะไรเลยเมื่อต่อ Supabase จริงแล้ว
 */
export function renderModeBanner(client) {
  const host = document.getElementById('mode-banner')
  if (!host || !client?.isMock) return

  const resetButton = h('button', {
    type: 'button',
    class: 'btn btn--ghost btn--sm',
    text: 'ล้างข้อมูลทดลอง',
  })
  resetButton.addEventListener('click', () => {
    client.reset()
    window.location.reload()
  })

  host.hidden = false
  render(host, [
    h('div', { class: 'mode-banner-inner' }, [
      h('p', { class: 'mode-banner-text' }, [
        h('strong', { text: 'โหมดทดลอง' }),
        'ข้อมูลร้านและรีวิวเป็นตัวอย่างสมมติ สิ่งที่คุณเพิ่มจะถูกเก็บไว้ในเบราว์เซอร์ของคุณเองเท่านั้น',
      ]),
      resetButton,
    ]),
  ])
}
