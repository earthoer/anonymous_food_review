import { describe, expect, it } from 'vitest'
import { createDataClient, getClient, isSupabaseConfigured } from './supabaseClient.js'
import { isSupabaseConfigured as configIsConfigured } from './supabaseConfig.js'

describe('isSupabaseConfigured (re-exported from supabaseClient)', () => {
  it('matches the underlying supabaseConfig check', () => {
    expect(isSupabaseConfigured()).toBe(configIsConfigured())
  })
})

describe('createDataClient', () => {
  it('returns the mock client when Supabase is not configured', () => {
    const client = createDataClient({ configured: false })
    expect(client.mode).toBe('mock')
    expect(client.isMock).toBe(true)
  })

  it('returns a Supabase-backed client when Supabase is configured', () => {
    const client = createDataClient({
      configured: true,
      url: 'https://example-project.supabase.co',
      key: 'test-anon-key',
    })
    expect(client.mode).toBe('supabase')
    expect(client.isMock).toBe(false)
  })

  it('defaults to the real supabaseConfig.js placeholder check when no override is given', () => {
    // supabaseConfig.js ships with placeholder values until the site owner fills in real
    // credentials, so the default (no explicit `configured`) must resolve to the mock client.
    expect(isSupabaseConfigured()).toBe(false)
    const client = createDataClient()
    expect(client.mode).toBe('mock')
    expect(client.isMock).toBe(true)
  })
})

describe('getClient', () => {
  it('returns the same client instance on repeated calls', () => {
    expect(getClient()).toBe(getClient())
  })
})
