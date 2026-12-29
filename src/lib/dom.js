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

/** กล่องเตือนเมื่อเจ้าของเว็บยังไม่ได้ใส่ค่า Supabase */
export function configNotice() {
  return h('div', { class: 'status status--warn' }, [
    h('strong', { text: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล ' }),
    'เจ้าของเว็บต้องใส่ Project URL และ anon public key ของ Supabase ใน ',
    h('code', { text: 'src/lib/supabaseConfig.js' }),
    ' ก่อน (ดูขั้นตอนใน README)',
  ])
}
