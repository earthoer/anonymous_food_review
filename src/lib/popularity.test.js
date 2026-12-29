import { describe, expect, it } from 'vitest'
import {
  MIN_REVIEWS_FOR_LIST,
  averageRating,
  formatRating,
  popularityScore,
  rankRestaurants,
  starBar,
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
