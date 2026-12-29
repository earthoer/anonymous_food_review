import { describe, expect, it, vi } from 'vitest'
import { createSupabaseDataClient } from './data.js'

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

describe('getRestaurants', () => {
  it('selects restaurants with their nested review ratings', async () => {
    const data = [{ id: '1', name: 'ร้านเอ', reviews: [{ rating: 5 }] }]
    const builder = createQueryBuilder({ data, error: null })
    const supabase = { from: vi.fn(() => builder) }

    const result = await createSupabaseDataClient(supabase).getRestaurants()

    expect(supabase.from).toHaveBeenCalledWith('restaurants')
    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('reviews(rating)'))
    expect(result).toEqual(data)
  })

  it('returns an empty array when there is no data', async () => {
    const builder = createQueryBuilder({ data: null, error: null })
    const supabase = { from: vi.fn(() => builder) }

    expect(await createSupabaseDataClient(supabase).getRestaurants()).toEqual([])
  })

  it('throws when Supabase returns an error', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'boom' } })
    const supabase = { from: vi.fn(() => builder) }

    await expect(createSupabaseDataClient(supabase).getRestaurants()).rejects.toThrow('boom')
  })
})

describe('getRestaurant', () => {
  it('filters by id and returns the single row', async () => {
    const data = { id: '1', name: 'ร้านเอ' }
    const builder = createQueryBuilder({ data, error: null })
    const supabase = { from: vi.fn(() => builder) }

    const result = await createSupabaseDataClient(supabase).getRestaurant('1')

    expect(supabase.from).toHaveBeenCalledWith('restaurants')
    expect(builder.eq).toHaveBeenCalledWith('id', '1')
    expect(builder.single).toHaveBeenCalledTimes(1)
    expect(result).toEqual(data)
  })
})

describe('getReviews', () => {
  it('filters by restaurant and orders reviews by newest first', async () => {
    const data = [{ id: 'r1', rating: 5 }]
    const builder = createQueryBuilder({ data, error: null })
    const supabase = { from: vi.fn(() => builder) }

    const result = await createSupabaseDataClient(supabase).getReviews('1')

    expect(supabase.from).toHaveBeenCalledWith('reviews')
    expect(builder.eq).toHaveBeenCalledWith('restaurant_id', '1')
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result).toEqual(data)
  })

  it('returns an empty array when there is no data', async () => {
    const builder = createQueryBuilder({ data: null, error: null })
    const supabase = { from: vi.fn(() => builder) }

    expect(await createSupabaseDataClient(supabase).getReviews('1')).toEqual([])
  })
})

describe('addReview', () => {
  it('inserts the review without recording any identity of the reviewer', async () => {
    const builder = createQueryBuilder({ data: { id: 'r1' }, error: null })
    const supabase = { from: vi.fn(() => builder) }

    const result = await createSupabaseDataClient(supabase).addReview({
      restaurantId: 'rest-1',
      rating: 5,
      comment: 'อร่อย',
      photoUrl: 'https://example.com/photo.jpg',
    })

    expect(supabase.from).toHaveBeenCalledWith('reviews')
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
    const supabase = { from: vi.fn(() => builder) }

    await createSupabaseDataClient(supabase).addReview({
      restaurantId: 'rest-1',
      rating: 4,
      comment: 'ok',
    })

    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ photo_url: null }))
  })
})

describe('addRestaurant', () => {
  it('inserts the picked coordinates and nulls out the optional fields', async () => {
    const builder = createQueryBuilder({ data: { id: 'rest-9' }, error: null })
    const supabase = { from: vi.fn(() => builder) }

    const result = await createSupabaseDataClient(supabase).addRestaurant({
      name: 'ร้านใหม่',
      area: '',
      description: '',
      lat: 13.75,
      lng: 100.5,
    })

    expect(supabase.from).toHaveBeenCalledWith('restaurants')
    expect(builder.insert).toHaveBeenCalledWith({
      name: 'ร้านใหม่',
      area: null,
      description: null,
      lat: 13.75,
      lng: 100.5,
    })
    expect(result).toEqual({ id: 'rest-9' })
  })
})

describe('reportReview', () => {
  it('calls the report_review RPC with the review id and nothing else', async () => {
    const rpc = vi.fn(() => Promise.resolve({ error: null }))
    const supabase = { rpc }

    const result = await createSupabaseDataClient(supabase).reportReview('review-123')

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('report_review', { review_id: 'review-123' })
    expect(result).toBe(true)
  })

  it('throws when the RPC call fails', async () => {
    const rpc = vi.fn(() => Promise.resolve({ error: { message: 'rpc failed' } }))
    const supabase = { rpc }

    await expect(createSupabaseDataClient(supabase).reportReview('review-123')).rejects.toThrow(
      'rpc failed',
    )
  })
})
