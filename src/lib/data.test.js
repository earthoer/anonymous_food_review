import { describe, expect, it, vi } from 'vitest'
import {
  fetchRestaurant,
  fetchRestaurantsWithRatings,
  insertReview,
  reportReview,
} from './data.js'

/** Builds a chainable query-builder mock whose terminal method resolves to `result`. */
function createQueryBuilder(result) {
  const builder = {
    select: vi.fn(() => builder),
    insert: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    single: vi.fn(() => Promise.resolve(result)),
    then: (resolve) => Promise.resolve(result).then(resolve),
  }
  return builder
}

describe('fetchRestaurantsWithRatings', () => {
  it('selects restaurants with their nested review ratings', async () => {
    const data = [{ id: '1', name: 'ร้านเอ', reviews: [{ rating: 5 }] }]
    const builder = createQueryBuilder({ data, error: null })
    const client = { from: vi.fn(() => builder) }

    const result = await fetchRestaurantsWithRatings(client)

    expect(client.from).toHaveBeenCalledWith('restaurants')
    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('reviews(rating)'))
    expect(result).toEqual(data)
  })

  it('returns an empty array when there is no data', async () => {
    const builder = createQueryBuilder({ data: null, error: null })
    const client = { from: vi.fn(() => builder) }

    expect(await fetchRestaurantsWithRatings(client)).toEqual([])
  })

  it('throws when Supabase returns an error', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'boom' } })
    const client = { from: vi.fn(() => builder) }

    await expect(fetchRestaurantsWithRatings(client)).rejects.toThrow('boom')
  })
})

describe('fetchRestaurant', () => {
  it('filters by id and orders reviews by newest first', async () => {
    const data = { id: '1', name: 'ร้านเอ', reviews: [] }
    const builder = createQueryBuilder({ data, error: null })
    const client = { from: vi.fn(() => builder) }

    const result = await fetchRestaurant(client, '1')

    expect(builder.eq).toHaveBeenCalledWith('id', '1')
    expect(builder.order).toHaveBeenCalledWith('created_at', {
      referencedTable: 'reviews',
      ascending: false,
    })
    expect(result).toEqual(data)
  })
})

describe('insertReview', () => {
  it('inserts the review without recording any identity of the reviewer', async () => {
    const builder = createQueryBuilder({ data: { id: 'r1' }, error: null })
    const client = { from: vi.fn(() => builder) }

    const result = await insertReview(client, {
      restaurantId: 'rest-1',
      rating: 5,
      comment: 'อร่อย',
      photoUrl: 'https://example.com/photo.jpg',
    })

    expect(client.from).toHaveBeenCalledWith('reviews')
    expect(builder.insert).toHaveBeenCalledWith({
      restaurant_id: 'rest-1',
      rating: 5,
      comment: 'อร่อย',
      photo_url: 'https://example.com/photo.jpg',
    })
    expect(result).toEqual({ id: 'r1' })
  })

  it('defaults photoUrl to null when no photo is attached', async () => {
    const builder = createQueryBuilder({ data: { id: 'r2' }, error: null })
    const client = { from: vi.fn(() => builder) }

    await insertReview(client, { restaurantId: 'rest-1', rating: 4, comment: 'ok' })

    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ photo_url: null }),
    )
  })
})

describe('reportReview', () => {
  it('calls the report_review RPC with the review id and nothing else', async () => {
    const rpc = vi.fn(() => Promise.resolve({ error: null }))
    const client = { rpc }

    const result = await reportReview(client, 'review-123')

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('report_review', { review_id: 'review-123' })
    expect(result).toBe(true)
  })

  it('throws when the RPC call fails', async () => {
    const rpc = vi.fn(() => Promise.resolve({ error: { message: 'rpc failed' } }))
    const client = { rpc }

    await expect(reportReview(client, 'review-123')).rejects.toThrow('rpc failed')
  })
})
