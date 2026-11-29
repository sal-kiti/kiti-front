import { beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/boot/axios', () => ({ api: { get } }))

import { getAllOrganizations, getAreas, getCompetitionType } from '@/services/kiti/info'

describe('info service', () => {
  beforeEach(() => get.mockReset())

  it('requests all organizations and areas', async () => {
    get.mockResolvedValue({ data: { count: 1, results: [{ id: 1 }] } })
    expect(await getAllOrganizations()).toEqual([{ id: 1 }])
    expect(get).toHaveBeenCalledWith('organizations/', { params: { limit: 500, offset: 0 } })
    await getAreas()
    expect(get).toHaveBeenLastCalledWith('areas/', { params: { limit: 500, offset: 0 } })
  })

  it('requests one competition type', async () => {
    get.mockResolvedValue({ data: { id: 3 } })
    expect(await getCompetitionType(3)).toEqual({ id: 3 })
    expect(get).toHaveBeenCalledWith('competitiontypes/3/')
  })
})
