import { describe, expect, it } from 'vitest'
import {
  MAX_AREA_LENGTH,
  MAX_COMMENT_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PHOTO_BYTES,
  validatePhoto,
  validateRestaurant,
  validateReview,
} from './validation.js'

describe('validateReview', () => {
  it('accepts a valid rating and comment', () => {
    const result = validateReview({ rating: '4', comment: '  อร่อยมาก  ' })
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual({})
    expect(result.value).toEqual({ rating: 4, comment: 'อร่อยมาก' })
  })

  it('rejects ratings outside the 1-5 range', () => {
    expect(validateReview({ rating: 0, comment: 'ok' }).valid).toBe(false)
    expect(validateReview({ rating: 6, comment: 'ok' }).valid).toBe(false)
  })

  it('rejects non-integer ratings', () => {
    const result = validateReview({ rating: 3.5, comment: 'ok' })
    expect(result.valid).toBe(false)
    expect(result.errors.rating).toBeTruthy()
  })

  it('rejects a missing rating', () => {
    const result = validateReview({ comment: 'ok' })
    expect(result.valid).toBe(false)
    expect(result.errors.rating).toBeTruthy()
  })

  it('rejects an empty or whitespace-only comment', () => {
    expect(validateReview({ rating: 5, comment: '' }).valid).toBe(false)
    expect(validateReview({ rating: 5, comment: '   ' }).valid).toBe(false)
  })

  it('rejects a comment longer than the maximum length', () => {
    const result = validateReview({ rating: 5, comment: 'a'.repeat(MAX_COMMENT_LENGTH + 1) })
    expect(result.valid).toBe(false)
    expect(result.errors.comment).toBeTruthy()
  })

  it('accepts a comment at exactly the maximum length', () => {
    const result = validateReview({ rating: 5, comment: 'a'.repeat(MAX_COMMENT_LENGTH) })
    expect(result.valid).toBe(true)
  })
})

describe('validateRestaurant', () => {
  const validInput = { name: 'ร้านทดสอบ', area: 'อารีย์', description: 'คำอธิบาย', lat: 13.75, lng: 100.5 }

  it('accepts a fully valid restaurant form', () => {
    const result = validateRestaurant(validInput)
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual({})
  })

  it('requires a non-empty name', () => {
    const result = validateRestaurant({ ...validInput, name: '  ' })
    expect(result.valid).toBe(false)
    expect(result.errors.name).toBeTruthy()
  })

  it('rejects a name longer than the maximum length', () => {
    const result = validateRestaurant({ ...validInput, name: 'a'.repeat(MAX_NAME_LENGTH + 1) })
    expect(result.valid).toBe(false)
    expect(result.errors.name).toBeTruthy()
  })

  it('rejects an area longer than the maximum length', () => {
    const result = validateRestaurant({ ...validInput, area: 'a'.repeat(MAX_AREA_LENGTH + 1) })
    expect(result.valid).toBe(false)
    expect(result.errors.area).toBeTruthy()
  })

  it('rejects a description longer than the maximum length', () => {
    const result = validateRestaurant({ ...validInput, description: 'a'.repeat(MAX_DESCRIPTION_LENGTH + 1) })
    expect(result.valid).toBe(false)
    expect(result.errors.description).toBeTruthy()
  })

  it('requires a location picked from the map (valid lat/lng)', () => {
    const result = validateRestaurant({ ...validInput, lat: undefined, lng: undefined })
    expect(result.valid).toBe(false)
    expect(result.errors.location).toBeTruthy()
  })

  it('rejects out-of-range coordinates', () => {
    expect(validateRestaurant({ ...validInput, lat: 91, lng: 0 }).valid).toBe(false)
    expect(validateRestaurant({ ...validInput, lat: 0, lng: 181 }).valid).toBe(false)
  })
})

describe('validatePhoto', () => {
  it('is valid when no file is attached (photos are optional)', () => {
    expect(validatePhoto(null)).toEqual({ valid: true, errors: {} })
  })

  it('accepts an allowed image type within the size limit', () => {
    const result = validatePhoto({ type: 'image/png', size: 1024 })
    expect(result.valid).toBe(true)
  })

  it('rejects a disallowed file type', () => {
    const result = validatePhoto({ type: 'image/gif', size: 1024 })
    expect(result.valid).toBe(false)
    expect(result.errors.photo).toBeTruthy()
  })

  it('rejects a file larger than the maximum size', () => {
    const result = validatePhoto({ type: 'image/jpeg', size: MAX_PHOTO_BYTES + 1 })
    expect(result.valid).toBe(false)
    expect(result.errors.photo).toBeTruthy()
  })
})
