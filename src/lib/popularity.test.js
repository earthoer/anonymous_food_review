import { describe, expect, it } from 'vitest'
import {
  MIN_REVIEWS_FOR_LIST,
  averageRating,
  distanceKm,
  formatDistance,
  formatRating,
  isCoords,
  popularityScore,
  rankRestaurants,
  starBar,
  summarizeAll,
  summarizeRestaurant,
} from './popularity.js'

describe('averageRating', () => {
  it('returns 0 when there are no reviews', () => {
    expect(averageRating([])).toBe(0)
    expect(averageRating(undefined)).toBe(0)
  })

  it('averages the rating values of review objects', () => {
    expect(averageRating([{ rating: 5 }, { rating: 3 }, { rating: 4 }])).toBeCloseTo(4)
  })

  it('ignores out-of-range or non-numeric ratings', () => {
    expect(averageRating([{ rating: 5 }, { rating: 0 }, { rating: 6 }, { rating: 'x' }])).toBe(5)
  })
})

describe('popularityScore', () => {
  it('multiplies average rating by review count', () => {
    expect(popularityScore(4, 10)).toBe(40)
  })

  it('returns 0 when there are no reviews', () => {
    expect(popularityScore(5, 0)).toBe(0)
  })

  it('returns 0 for invalid inputs', () => {
    expect(popularityScore(NaN, 10)).toBe(0)
    expect(popularityScore(4, -1)).toBe(0)
  })
})

describe('summarizeRestaurant', () => {
  it('derives stats from an attached reviews list', () => {
    const summary = summarizeRestaurant({ name: 'A', reviews: [{ rating: 5 }, { rating: 3 }] })
    expect(summary.reviewCount).toBe(2)
    expect(summary.averageRating).toBe(4)
    expect(summary.popularityScore).toBe(8)
  })

  it('treats a restaurant with no reviews as having zero popularity', () => {
    const summary = summarizeRestaurant({ name: 'B', reviews: [] })
    expect(summary.reviewCount).toBe(0)
    expect(summary.averageRating).toBe(0)
    expect(summary.popularityScore).toBe(0)
  })

  it('falls back to pre-aggregated review_count/average_rating fields', () => {
    const summary = summarizeRestaurant({ name: 'C', review_count: 3, average_rating: 4.5 })
    expect(summary.reviewCount).toBe(3)
    expect(summary.averageRating).toBe(4.5)
    expect(summary.popularityScore).toBe(13.5)
  })
})

describe('summarizeAll', () => {
  it('keeps restaurants that have zero reviews, unlike rankRestaurants', () => {
    const restaurants = [
      { id: 'r1', name: 'ยังไม่มีรีวิว', reviews: [] },
      { id: 'r2', name: 'มีรีวิวแล้ว', reviews: [{ rating: 5 }] },
    ]

    const all = summarizeAll(restaurants)
    expect(all.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(all.find((r) => r.id === 'r1').reviewCount).toBe(0)

    // rankRestaurants is what the list page uses to decide which cards to show,
    // and it drops zero-review restaurants — summarizeAll must not do the same,
    // otherwise the search box loses restaurants that are not reviewed yet.
    const ranked = rankRestaurants(restaurants)
    expect(ranked.map((r) => r.id)).toEqual(['r2'])
  })

  it('returns an empty array for non-array input', () => {
    expect(summarizeAll(null)).toEqual([])
    expect(summarizeAll(undefined)).toEqual([])
  })

  it('preserves input order and attaches popularity stats to every restaurant', () => {
    const restaurants = [
      { id: 'a', name: 'A', reviews: [{ rating: 3 }] },
      { id: 'b', name: 'B', reviews: [] },
      { id: 'c', name: 'C', reviews: [{ rating: 5 }, { rating: 5 }] },
    ]
    const all = summarizeAll(restaurants)
    expect(all.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(all.map((r) => r.reviewCount)).toEqual([1, 0, 2])
  })
})

describe('rankRestaurants', () => {
  it('excludes restaurants with zero reviews from the list', () => {
    const restaurants = [
      { name: 'ไม่มีรีวิว', reviews: [] },
      { name: 'มีรีวิว', reviews: [{ rating: 5 }] },
    ]
    const ranked = rankRestaurants(restaurants)
    expect(ranked).toHaveLength(1)
    expect(ranked[0].name).toBe('มีรีวิว')
  })

  it('respects a custom minReviews threshold', () => {
    const restaurants = [
      { name: 'หนึ่งรีวิว', reviews: [{ rating: 5 }] },
      { name: 'สองรีวิว', reviews: [{ rating: 4 }, { rating: 4 }] },
    ]
    const ranked = rankRestaurants(restaurants, { minReviews: 2 })
    expect(ranked).toHaveLength(1)
    expect(ranked[0].name).toBe('สองรีวิว')
  })

  it('defaults to the exported MIN_REVIEWS_FOR_LIST threshold', () => {
    expect(MIN_REVIEWS_FOR_LIST).toBe(1)
  })

  it('sorts by popularity score (average rating x review count) descending', () => {
    const restaurants = [
      { name: 'ดาวสูงรีวิวน้อย', reviews: [{ rating: 5 }] }, // score 5
      { name: 'ดาวกลางรีวิวเยอะ', reviews: [{ rating: 4 }, { rating: 4 }, { rating: 4 }] }, // score 12
      { name: 'ดาวต่ำรีวิวน้อย', reviews: [{ rating: 2 }] }, // score 2
    ]
    const ranked = rankRestaurants(restaurants)
    expect(ranked.map((r) => r.name)).toEqual(['ดาวกลางรีวิวเยอะ', 'ดาวสูงรีวิวน้อย', 'ดาวต่ำรีวิวน้อย'])
  })

  it('breaks ties by review count, then average rating, then name', () => {
    const restaurants = [
      { name: 'Bravo', reviews: [{ rating: 4 }, { rating: 4 }] }, // score 8
      { name: 'Alpha', reviews: [{ rating: 4 }, { rating: 4 }] }, // score 8, same count/avg -> name order
      { name: 'Charlie', reviews: [{ rating: 2 }, { rating: 2 }, { rating: 2 }, { rating: 2 }] }, // score 8, more reviews wins
    ]
    const ranked = rankRestaurants(restaurants)
    expect(ranked.map((r) => r.name)).toEqual(['Charlie', 'Alpha', 'Bravo'])
  })

  it('returns an empty array for non-array input', () => {
    expect(rankRestaurants(null)).toEqual([])
    expect(rankRestaurants(undefined)).toEqual([])
  })
})

describe('isCoords', () => {
  it('accepts an object with finite, in-range lat/lng', () => {
    expect(isCoords({ lat: 13.75, lng: 100.5 })).toBe(true)
  })

  it('rejects missing, non-numeric, or out-of-range coordinates', () => {
    expect(isCoords(null)).toBe(false)
    expect(isCoords(undefined)).toBe(false)
    expect(isCoords({ lat: 'x', lng: 100.5 })).toBe(false)
    expect(isCoords({ lat: 91, lng: 100.5 })).toBe(false)
    expect(isCoords({ lat: 13.75, lng: 181 })).toBe(false)
  })
})

describe('distanceKm', () => {
  it('returns 0 for identical coordinates', () => {
    const point = { lat: 13.75, lng: 100.5 }
    expect(distanceKm(point, point)).toBeCloseTo(0, 5)
  })

  it('computes a plausible great-circle distance between two known points', () => {
    // Bangkok (13.7563, 100.5018) to Chiang Mai (18.7883, 98.9853) is roughly 580-590 km.
    const bangkok = { lat: 13.7563, lng: 100.5018 }
    const chiangMai = { lat: 18.7883, lng: 98.9853 }
    const km = distanceKm(bangkok, chiangMai)
    expect(km).toBeGreaterThan(560)
    expect(km).toBeLessThan(600)
  })

  it('is symmetric regardless of argument order', () => {
    const a = { lat: 13.72, lng: 100.47 }
    const b = { lat: 13.78, lng: 100.54 }
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 10)
  })

  it('returns null when either point has invalid coordinates', () => {
    const valid = { lat: 13.75, lng: 100.5 }
    expect(distanceKm(valid, { lat: null, lng: 100.5 })).toBeNull()
    expect(distanceKm(null, valid)).toBeNull()
  })
})

describe('formatDistance', () => {
  it('formats sub-kilometre distances in metres', () => {
    expect(formatDistance(0.45)).toBe('450 ม.')
  })

  it('formats distances under 10km with one decimal place', () => {
    expect(formatDistance(1.2)).toBe('1.2 กม.')
  })

  it('formats distances of 10km or more as a rounded whole number', () => {
    expect(formatDistance(12.6)).toBe('13 กม.')
  })

  it('returns an empty string for invalid or negative distances', () => {
    expect(formatDistance(NaN)).toBe('')
    expect(formatDistance(-1)).toBe('')
  })
})

describe('rankRestaurants with a user origin (near-me sorting)', () => {
  const origin = { lat: 13.75, lng: 100.5 }

  it('sorts reviewed restaurants by ascending distance from the origin', () => {
    const restaurants = [
      { name: 'ไกล', lat: 14.5, lng: 101.5, reviews: [{ rating: 5 }] },
      { name: 'ใกล้', lat: 13.751, lng: 100.501, reviews: [{ rating: 3 }] },
      { name: 'กลาง', lat: 14.0, lng: 100.8, reviews: [{ rating: 4 }] },
    ]
    const ranked = rankRestaurants(restaurants, { origin })
    expect(ranked.map((r) => r.name)).toEqual(['ใกล้', 'กลาง', 'ไกล'])
  })

  it('attaches a distanceKm field to each ranked restaurant', () => {
    const restaurants = [{ name: 'ใกล้', lat: 13.751, lng: 100.501, reviews: [{ rating: 5 }] }]
    const [ranked] = rankRestaurants(restaurants, { origin })
    expect(ranked.distanceKm).toBeGreaterThanOrEqual(0)
    expect(ranked.distanceKm).toBeLessThan(1)
  })

  it('still excludes restaurants with zero reviews when an origin is given', () => {
    const restaurants = [
      { name: 'ไม่มีรีวิว', lat: 13.751, lng: 100.501, reviews: [] },
      { name: 'มีรีวิว', lat: 14.5, lng: 101.5, reviews: [{ rating: 5 }] },
    ]
    const ranked = rankRestaurants(restaurants, { origin })
    expect(ranked.map((r) => r.name)).toEqual(['มีรีวิว'])
  })

  it('places restaurants without usable coordinates after all restaurants with a distance', () => {
    const restaurants = [
      { name: 'ไม่มีพิกัด', reviews: [{ rating: 5 }] }, // no lat/lng at all
      { name: 'มีพิกัด', lat: 14.5, lng: 101.5, reviews: [{ rating: 1 }] },
    ]
    const ranked = rankRestaurants(restaurants, { origin })
    expect(ranked.map((r) => r.name)).toEqual(['มีพิกัด', 'ไม่มีพิกัด'])
  })

  it('falls back to popularity-based sorting when no origin is provided (default behaviour)', () => {
    const restaurants = [
      { name: 'ไกลแต่นิยม', lat: 14.5, lng: 101.5, reviews: [{ rating: 5 }, { rating: 5 }] },
      { name: 'ใกล้แต่ไม่ดัง', lat: 13.751, lng: 100.501, reviews: [{ rating: 2 }] },
    ]
    const ranked = rankRestaurants(restaurants)
    expect(ranked.map((r) => r.name)).toEqual(['ไกลแต่นิยม', 'ใกล้แต่ไม่ดัง'])
    expect(ranked[0].distanceKm).toBeUndefined()
  })

  it('falls back to popularity-based sorting when the origin coordinates are invalid', () => {
    const restaurants = [
      { name: 'ไกลแต่นิยม', lat: 14.5, lng: 101.5, reviews: [{ rating: 5 }, { rating: 5 }] },
      { name: 'ใกล้แต่ไม่ดัง', lat: 13.751, lng: 100.501, reviews: [{ rating: 2 }] },
    ]
    const ranked = rankRestaurants(restaurants, { origin: { lat: 'not-a-number', lng: 100.5 } })
    expect(ranked.map((r) => r.name)).toEqual(['ไกลแต่นิยม', 'ใกล้แต่ไม่ดัง'])
  })
})

describe('formatRating', () => {
  it('formats a positive average to one decimal place', () => {
    expect(formatRating(4.256)).toBe('4.3')
  })

  it('returns a placeholder when there is no rating', () => {
    expect(formatRating(0)).toBe('-')
    expect(formatRating(NaN)).toBe('-')
    expect(formatRating(undefined)).toBe('-')
  })
})

describe('starBar', () => {
  it('renders the correct number of filled and empty stars', () => {
    expect(starBar(4)).toBe('★★★★☆')
    expect(starBar(0)).toBe('☆☆☆☆☆')
    expect(starBar(5)).toBe('★★★★★')
  })

  it('rounds to the nearest whole star', () => {
    expect(starBar(3.6)).toBe('★★★★☆')
  })
})
