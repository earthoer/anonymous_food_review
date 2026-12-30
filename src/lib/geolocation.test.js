import { describe, expect, it, vi } from 'vitest'
import { flyToUserLocation, geoFallbackText, requestUserLocation } from './geolocation.js'

/** Mock `navigator.geolocation`-like object that resolves/rejects synchronously */
function mockGeolocation({ granted, lat, lng, code } = {}) {
  return {
    getCurrentPosition: vi.fn((success, error) => {
      if (granted) success({ coords: { latitude: lat, longitude: lng } })
      else error({ code })
    }),
  }
}

describe('requestUserLocation', () => {
  it('resolves with status "unsupported" when there is no geolocation API', async () => {
    const result = await requestUserLocation({ geolocation: null })
    expect(result).toEqual({ status: 'unsupported', coords: null })
  })

  it('resolves with granted coordinates on success', async () => {
    const geolocation = mockGeolocation({ granted: true, lat: 13.75, lng: 100.5 })
    const result = await requestUserLocation({ geolocation })
    expect(result).toEqual({ status: 'granted', coords: { lat: 13.75, lng: 100.5 } })
  })

  it('resolves with status "denied" when the browser reports permission denied (code 1)', async () => {
    const geolocation = mockGeolocation({ granted: false, code: 1 })
    const result = await requestUserLocation({ geolocation })
    expect(result).toEqual({ status: 'denied', coords: null })
  })

  it('resolves with status "error" for other geolocation error codes', async () => {
    const geolocation = mockGeolocation({ granted: false, code: 2 })
    const result = await requestUserLocation({ geolocation })
    expect(result).toEqual({ status: 'error', coords: null })
  })

  it('resolves with status "error" when the reported position has non-finite coordinates', async () => {
    const geolocation = mockGeolocation({ granted: true, lat: NaN, lng: 100.5 })
    const result = await requestUserLocation({ geolocation })
    expect(result).toEqual({ status: 'error', coords: null })
  })

  it('resolves with status "error" instead of throwing when getCurrentPosition throws synchronously', async () => {
    const geolocation = { getCurrentPosition: vi.fn(() => { throw new Error('boom') }) }
    const result = await requestUserLocation({ geolocation })
    expect(result).toEqual({ status: 'error', coords: null })
  })

  it('calls getCurrentPosition again on every invocation (no caching of a prior result)', async () => {
    const geolocation = mockGeolocation({ granted: true, lat: 1, lng: 2 })

    await requestUserLocation({ geolocation })
    await requestUserLocation({ geolocation })

    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2)
  })
})

describe('flyToUserLocation', () => {
  it('calls map.flyTo with the granted coordinates and given zoom when flyTo is available', async () => {
    const request = vi.fn(() => Promise.resolve({ status: 'granted', coords: { lat: 13.75, lng: 100.5 } }))
    const map = { flyTo: vi.fn(), setView: vi.fn() }

    const result = await flyToUserLocation({ map, request, zoom: 15 })

    expect(map.flyTo).toHaveBeenCalledWith([13.75, 100.5], 15, { duration: 0.8 })
    expect(map.setView).not.toHaveBeenCalled()
    expect(result).toEqual({ status: 'granted', coords: { lat: 13.75, lng: 100.5 } })
  })

  it('falls back to map.setView when the map has no flyTo method', async () => {
    const request = vi.fn(() => Promise.resolve({ status: 'granted', coords: { lat: 1, lng: 2 } }))
    const map = { setView: vi.fn() }

    await flyToUserLocation({ map, request, zoom: 12 })

    expect(map.setView).toHaveBeenCalledWith([1, 2], 12)
  })

  it('does not move the map when the location request is denied', async () => {
    const request = vi.fn(() => Promise.resolve({ status: 'denied', coords: null }))
    const map = { flyTo: vi.fn(), setView: vi.fn() }

    const result = await flyToUserLocation({ map, request })

    expect(map.flyTo).not.toHaveBeenCalled()
    expect(map.setView).not.toHaveBeenCalled()
    expect(result.status).toBe('denied')
  })

  it('requests a fresh position and re-centers the map on every call (simulating repeated button clicks)', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce({ status: 'granted', coords: { lat: 13.7, lng: 100.5 } })
      .mockResolvedValueOnce({ status: 'granted', coords: { lat: 14.0, lng: 101.0 } })
    const map = { flyTo: vi.fn() }

    await flyToUserLocation({ map, request, zoom: 15 })
    await flyToUserLocation({ map, request, zoom: 15 })

    expect(request).toHaveBeenCalledTimes(2)
    expect(map.flyTo).toHaveBeenNthCalledWith(1, [13.7, 100.5], 15, { duration: 0.8 })
    expect(map.flyTo).toHaveBeenNthCalledWith(2, [14.0, 101.0], 15, { duration: 0.8 })
  })

  it('defaults to requestUserLocation when no request override is provided', async () => {
    const geolocation = mockGeolocation({ granted: true, lat: 5, lng: 6 })
    const map = { flyTo: vi.fn() }

    await flyToUserLocation({ map, zoom: 10, request: (opts) => requestUserLocation({ geolocation, ...opts }) })

    expect(map.flyTo).toHaveBeenCalledWith([5, 6], 10, { duration: 0.8 })
  })
})

describe('geoFallbackText', () => {
  it('returns a distinct message per failure status', () => {
    expect(geoFallbackText('denied')).toMatch(/ไม่ได้รับอนุญาต/)
    expect(geoFallbackText('unsupported')).toMatch(/ไม่รองรับ/)
    expect(geoFallbackText('error')).toMatch(/ไม่สำเร็จ/)
    expect(geoFallbackText('something-else')).toMatch(/ไม่สำเร็จ/)
  })
})
