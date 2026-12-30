import { h, render } from './dom.js'

// ค้นหาร้าน "จากชื่อร้านอย่างเดียว" — ไม่ค้นจากย่าน/คำอธิบายโดยตั้งใจ
// ส่วนบนเป็นฟังก์ชันล้วนๆ (เทสต์ได้ตรง) ส่วนล่างเป็น widget กล่องค้นหา

/** ปรับข้อความให้เทียบกันได้: รวมรูปอักขระไทยให้เป็นแบบเดียว + ตัดช่องว่าง + ตัวพิมพ์เล็ก */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase('th')
}

/** ชื่อร้านมีคำค้นอยู่ข้างในหรือไม่ (บางส่วนก็นับ, ไม่สนตัวพิมพ์เล็ก/ใหญ่) */
export function matchesName(name, query) {
  const needle = normalizeText(query)
  if (!needle) return false
  return normalizeText(name).includes(needle)
}

/**
 * รายชื่อร้านที่ตรงกับคำค้น เรียงตามความเกี่ยวข้อง:
 * คำค้นอยู่ต้นชื่อมาก่อน → ร้านที่นิยมกว่ามาก่อน → ชื่อตามตัวอักษร
 */
export function searchRestaurantsByName(restaurants, query, { limit = 8 } = {}) {
  const needle = normalizeText(query)
  if (!needle || !Array.isArray(restaurants)) return []

  return restaurants
    .map((restaurant) => ({ restaurant, at: normalizeText(restaurant?.name).indexOf(needle) }))
    .filter((entry) => entry.at !== -1)
    .sort(
      (a, b) =>
        a.at - b.at ||
        (Number(b.restaurant?.popularityScore) || 0) - (Number(a.restaurant?.popularityScore) || 0) ||
        String(a.restaurant?.name ?? '').localeCompare(String(b.restaurant?.name ?? ''), 'th'),
    )
    .slice(0, limit)
    .map((entry) => entry.restaurant)
}

let boxCount = 0

/**
 * กล่องค้นหาพร้อม dropdown suggestion (combobox ตามแบบ WAI-ARIA)
 *
 * @param {object} options
 * @param {HTMLElement} options.mount ที่ที่จะเอา widget ไปวาง
 * @param {(restaurant: object) => void} options.onSelect เมื่อเลือกร้านจาก dropdown
 * @param {(query: string) => void} [options.onQueryChange] ทุกครั้งที่คำค้นเปลี่ยน
 * @returns {{ setRestaurants: (list: object[]) => void, clear: () => void }}
 */
export function createSearchBox({
  mount,
  onSelect,
  onQueryChange,
  placeholder = 'ค้นหาชื่อร้าน...',
  label = 'ค้นหาร้านจากชื่อ',
  emptyText = 'ไม่พบร้านที่ชื่อตรงกับคำค้นนี้',
}) {
  const id = `searchbox-${++boxCount}`
  let restaurants = []
  let suggestions = []
  let activeIndex = -1

  const input = h('input', {
    class: 'searchbox-input',
    type: 'search',
    id: `${id}-input`,
    role: 'combobox',
    placeholder,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    'aria-expanded': 'false',
    'aria-controls': `${id}-list`,
    'aria-autocomplete': 'list',
    'aria-label': label,
  })

  const listEl = h('ul', { class: 'suggestions', id: `${id}-list`, role: 'listbox', hidden: 'hidden' })
  const emptyEl = h('p', { class: 'suggestions-empty', text: emptyText, hidden: 'hidden', role: 'status' })

  const clearButton = h('button', {
    type: 'button',
    class: 'searchbox-clear',
    'aria-label': 'ล้างคำค้น',
    text: 'ล้าง',
    hidden: 'hidden',
  })

  const widget = h('div', { class: 'searchbox' }, [
    h('div', { class: 'searchbox-field' }, [
      h('span', { class: 'searchbox-icon', 'aria-hidden': 'true' }),
      input,
      clearButton,
    ]),
    listEl,
    emptyEl,
  ])

  function closeList() {
    activeIndex = -1
    suggestions = []
    listEl.hidden = true
    emptyEl.hidden = true
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
    render(listEl, [])
  }

  function highlight(index) {
    activeIndex = index
    for (const [position, option] of [...listEl.children].entries()) {
      const active = position === index
      option.classList.toggle('suggestion--active', active)
      option.setAttribute('aria-selected', active ? 'true' : 'false')
    }
    if (index >= 0 && listEl.children[index]) {
      input.setAttribute('aria-activedescendant', listEl.children[index].id)
      listEl.children[index].scrollIntoView({ block: 'nearest' })
    } else {
      input.removeAttribute('aria-activedescendant')
    }
  }

  function choose(restaurant) {
    if (!restaurant) return
    input.value = restaurant.name ?? ''
    clearButton.hidden = input.value === ''
    closeList()
    onSelect?.(restaurant)
  }

  function suggestionItem(restaurant, index) {
    const option = h(
      'li',
      {
        class: 'suggestion',
        id: `${id}-option-${index}`,
        role: 'option',
        'aria-selected': 'false',
      },
      [
        h('span', { class: 'suggestion-name', text: restaurant.name ?? 'ไม่มีชื่อร้าน' }),
        restaurant.area ? h('span', { class: 'suggestion-meta', text: restaurant.area }) : null,
      ],
    )
    // mousedown ไม่ใช่ click: ต้องเลือกให้ทันก่อน input จะ blur แล้วปิด dropdown
    option.addEventListener('mousedown', (event) => {
      event.preventDefault()
      choose(restaurant)
    })
    option.addEventListener('mouseenter', () => highlight(index))
    return option
  }

  function openList(query) {
    suggestions = searchRestaurantsByName(restaurants, query)
    if (suggestions.length === 0) {
      listEl.hidden = true
      render(listEl, [])
      emptyEl.hidden = false
      input.setAttribute('aria-expanded', 'false')
      input.removeAttribute('aria-activedescendant')
      return
    }
    emptyEl.hidden = true
    render(listEl, suggestions.map(suggestionItem))
    listEl.hidden = false
    input.setAttribute('aria-expanded', 'true')
    highlight(-1)
  }

  input.addEventListener('input', () => {
    const query = input.value
    clearButton.hidden = query === ''
    if (normalizeText(query) === '') closeList()
    else openList(query)
    onQueryChange?.(query)
  })

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (suggestions.length === 0) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (activeIndex + step + suggestions.length + 1) % (suggestions.length + 1)
      highlight(next === suggestions.length ? -1 : next)
      return
    }
    if (event.key === 'Enter') {
      if (activeIndex >= 0) {
        event.preventDefault()
        choose(suggestions[activeIndex])
      } else if (suggestions.length === 1) {
        event.preventDefault()
        choose(suggestions[0])
      }
      return
    }
    if (event.key === 'Escape') {
      closeList()
    }
  })

  input.addEventListener('focus', () => {
    if (normalizeText(input.value) !== '') openList(input.value)
  })

  input.addEventListener('blur', () => closeList())

  clearButton.addEventListener('click', () => {
    input.value = ''
    clearButton.hidden = true
    closeList()
    onQueryChange?.('')
    input.focus()
  })

  render(mount, [widget])

  return {
    setRestaurants(list) {
      restaurants = Array.isArray(list) ? list : []
    },
    clear() {
      input.value = ''
      clearButton.hidden = true
      closeList()
    },
  }
}
