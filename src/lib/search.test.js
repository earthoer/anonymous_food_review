import { describe, expect, it } from 'vitest'
import { matchesName, normalizeText, searchRestaurantsByName } from './search.js'

describe('matchesName', () => {
  it('matches when the query is a partial, case-insensitive substring of the name', () => {
    expect(matchesName('ก๋วยเตี๋ยวเรือป้าหวาน', 'เรือ')).toBe(true)
    expect(matchesName('Khao Man Kai', 'man')).toBe(true)
    expect(matchesName('Khao Man Kai', 'MAN')).toBe(true)
  })

  it('matches Thai text regardless of leading/trailing whitespace in the query', () => {
    expect(matchesName('ข้าวมันไก่เจ๊เล็ก', '  มันไก่  ')).toBe(true)
  })

  it('does not match when the name does not contain the query', () => {
    expect(matchesName('ส้มตำครกไม้', 'เป็ด')).toBe(false)
  })

  it('does not match against unrelated fields such as area/description', () => {
    // 'area' is not a parameter matchesName accepts at all — it only ever looks at name.
    expect(matchesName('ร้านอร่อย', 'ตลาดพลู')).toBe(false)
  })

  it('returns false for an empty or blank query', () => {
    expect(matchesName('ร้านอร่อย', '')).toBe(false)
    expect(matchesName('ร้านอร่อย', '   ')).toBe(false)
  })
})

describe('normalizeText', () => {
  it('lowercases and trims text', () => {
    expect(normalizeText('  HELLO  ')).toBe('hello')
  })

  it('returns an empty string for null/undefined', () => {
    expect(normalizeText(null)).toBe('')
    expect(normalizeText(undefined)).toBe('')
  })
})

describe('searchRestaurantsByName', () => {
  const restaurants = [
    { id: 'r1', name: 'ก๋วยเตี๋ยวเรือป้าหวาน', area: 'ตลาดพลู', popularityScore: 10 },
    { id: 'r2', name: 'ข้าวมันไก่เจ๊เล็ก', area: 'อารีย์', popularityScore: 30 },
    { id: 'r3', name: 'บะหมี่เป็ดตุ๋น', area: 'เยาวราช', popularityScore: 5 },
    { id: 'r4', name: 'ก๋วยเตี๋ยวเจ๊แดง', area: 'บางรัก', popularityScore: 20 },
  ]

  it('returns restaurants whose name partially matches the query, case-insensitively', () => {
    const results = searchRestaurantsByName(restaurants, 'ก๋วยเตี๋ยว')
    expect(results.map((r) => r.id).sort()).toEqual(['r1', 'r4'])
  })

  it('does not match on area even when the query matches an area name exactly', () => {
    const results = searchRestaurantsByName(restaurants, 'ตลาดพลู')
    expect(results).toEqual([])
  })

  it('returns an empty array for an empty query', () => {
    expect(searchRestaurantsByName(restaurants, '')).toEqual([])
    expect(searchRestaurantsByName(restaurants, '   ')).toEqual([])
  })

  it('returns an empty array when restaurants is not an array', () => {
    expect(searchRestaurantsByName(null, 'ก๋วยเตี๋ยว')).toEqual([])
    expect(searchRestaurantsByName(undefined, 'ก๋วยเตี๋ยว')).toEqual([])
  })

  it('ranks matches where the query appears earlier in the name first', () => {
    const list = [
      { id: 'a', name: 'ร้านส้มตำเจ๊หน่อย', popularityScore: 0 },
      { id: 'b', name: 'ตำซั่วป้าแดง', popularityScore: 0 },
    ]
    const results = searchRestaurantsByName(list, 'ตำ')
    expect(results.map((r) => r.id)).toEqual(['b', 'a'])
  })

  it('breaks ties in match position by popularity score, most popular first', () => {
    const results = searchRestaurantsByName(restaurants, 'เจ๊')
    // both 'ข้าวมันไก่เจ๊เล็ก' (score 30) and 'ก๋วยเตี๋ยวเจ๊แดง' (score 20) match at the same position
    expect(results.map((r) => r.id)).toEqual(['r2', 'r4'])
  })

  it('respects the limit option', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      id: `m${i}`,
      name: `ร้านก๋วยเตี๋ยว ${i}`,
      popularityScore: i,
    }))
    expect(searchRestaurantsByName(many, 'ก๋วยเตี๋ยว')).toHaveLength(8)
    expect(searchRestaurantsByName(many, 'ก๋วยเตี๋ยว', { limit: 3 })).toHaveLength(3)
  })
})
