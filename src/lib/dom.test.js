import { describe, expect, it } from 'vitest'
import { restaurantHref } from './dom.js'

describe('restaurantHref', () => {
  it('builds a relative link to restaurant.html with the restaurant id, for restaurants with or without reviews', () => {
    const unreviewed = { id: 'rest-9', name: 'ร้านใหม่', reviewCount: 0 }
    const reviewed = { id: 'rest-1', name: 'ร้านเก่า', reviewCount: 5 }

    expect(restaurantHref(unreviewed)).toBe('./restaurant.html?id=rest-9')
    expect(restaurantHref(reviewed)).toBe('./restaurant.html?id=rest-1')
  })

  it('accepts a bare id string as well as a restaurant object', () => {
    expect(restaurantHref('rest-42')).toBe('./restaurant.html?id=rest-42')
  })

  it('url-encodes ids that contain special characters', () => {
    expect(restaurantHref({ id: 'rest/with space&id' })).toBe(
      `./restaurant.html?id=${encodeURIComponent('rest/with space&id')}`,
    )
  })

  it('falls back to an empty id when the restaurant has none', () => {
    expect(restaurantHref({})).toBe('./restaurant.html?id=')
    expect(restaurantHref(null)).toBe('./restaurant.html?id=')
  })
})
