import { beforeEach, describe, expect, it } from 'vitest'
import { MOCK_STORAGE_KEY, createMockClient } from './mockClient.js'

/** Small, deterministic seed so assertions don't depend on the sample dataset in mockData.js */
function testSeed() {
  return {
    restaurants: [
      {
        id: 'r1',
        name: 'ร้านทดสอบ',
        area: 'ย่านทดสอบ',
        description: null,
        lat: 13.75,
        lng: 100.5,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    reviews: [
      {
        id: 'v1',
        restaurant_id: 'r1',
        rating: 4,
        comment: 'รีวิวเริ่มต้น',
        photo_url: null,
        report_count: 0,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ],
  }
}

/** In-memory Storage stand-in so state can be shared/inspected across client instances */
function fakeStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  }
}

describe('createMockClient', () => {
  it('reports itself as the mock client', () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })
    expect(client.mode).toBe('mock')
    expect(client.isMock).toBe(true)
  })

  it('getRestaurants exposes each review as a bare rating, matching the Supabase nested-select shape', async () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })
    const restaurants = await client.getRestaurants()

    expect(restaurants).toHaveLength(1)
    expect(restaurants[0].id).toBe('r1')
    expect(restaurants[0].reviews).toEqual([{ rating: 4 }])
  })

  it('addReview makes the new review visible through getReviews', async () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

    const created = await client.addReview({ restaurantId: 'r1', rating: 5, comment: 'อร่อยมาก' })
    const reviews = await client.getReviews('r1')

    expect(reviews.some((review) => review.id === created.id)).toBe(true)
    expect(reviews[0]).toMatchObject({ rating: 5, comment: 'อร่อยมาก', report_count: 0 })
  })

  it('addReview also makes the rating show up through getRestaurants', async () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

    await client.addReview({ restaurantId: 'r1', rating: 2, comment: 'พอใช้' })
    const [restaurant] = await client.getRestaurants()

    expect(restaurant.reviews).toHaveLength(2)
    expect(restaurant.reviews.map((review) => review.rating)).toEqual(expect.arrayContaining([4, 2]))
  })

  it('addReview rejects reviews for a restaurant that does not exist', async () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

    await expect(
      client.addReview({ restaurantId: 'missing', rating: 5, comment: 'ไม่มีร้านนี้' }),
    ).rejects.toThrow()
  })

  it('addRestaurant adds a restaurant with no reviews yet', async () => {
    const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

    const restaurant = await client.addRestaurant({ name: 'ร้านใหม่', lat: 13.8, lng: 100.6 })
    const restaurants = await client.getRestaurants()
    const found = restaurants.find((item) => item.id === restaurant.id)

    expect(found).toBeTruthy()
    expect(found.reviews).toEqual([])
  })

  describe('reportReview', () => {
    it('increments report_count by one per call', async () => {
      const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

      await client.reportReview('v1')
      const [afterFirst] = await client.getReviews('r1')
      expect(afterFirst.report_count).toBe(1)

      await client.reportReview('v1')
      const [afterSecond] = await client.getReviews('r1')
      expect(afterSecond.report_count).toBe(2)
    })

    it('rejects reporting a review that does not exist', async () => {
      const client = createMockClient({ storage: fakeStorage(), seed: testSeed() })

      await expect(client.reportReview('missing-review')).rejects.toThrow()
    })
  })

  it('persists added data to storage so a later client instance sees it (simulated reload)', async () => {
    const storage = fakeStorage()

    const first = createMockClient({ storage, seed: testSeed() })
    await first.addReview({ restaurantId: 'r1', rating: 1, comment: 'เขียนไว้ก่อนรีโหลด' })

    const second = createMockClient({ storage, seed: testSeed() })
    const reviews = await second.getReviews('r1')

    expect(reviews.some((review) => review.comment === 'เขียนไว้ก่อนรีโหลด')).toBe(true)
    expect(storage.getItem(MOCK_STORAGE_KEY)).toBeTruthy()
  })

  it('reset() restores the original seed data and clears the stored state', async () => {
    const storage = fakeStorage()
    const client = createMockClient({ storage, seed: testSeed() })

    await client.addReview({ restaurantId: 'r1', rating: 1, comment: 'จะถูกล้าง' })
    client.reset()

    const reviews = await client.getReviews('r1')
    expect(reviews).toHaveLength(1)
    expect(reviews[0].id).toBe('v1')
    expect(storage.getItem(MOCK_STORAGE_KEY)).toBeNull()
  })
})
