import { describe, expect, it } from 'vitest'
import { ZOOM, fitCamera, homeCamera, panCamera, revealCamera, zoomCamera, zoomOf } from './camera'

const area = { width: 960, height: 500 }

describe('camera', () => {
  it('starts with the whole layout in view', () => {
    expect(homeCamera(area)).toEqual({ x: 0, y: 0, w: 960, h: 500 })
    expect(zoomOf(homeCamera(area), area)).toBe(1)
  })

  it('zooms around a point that stays fixed on screen, within limits', () => {
    const at = { x: 240, y: 100 }
    const zoomed = zoomCamera(homeCamera(area), area, 2, at)
    expect(zoomOf(zoomed, area)).toBe(2)
    expect(zoomed.w / zoomed.h).toBeCloseTo(960 / 500)
    // Same fraction across the view before and after.
    expect((at.x - zoomed.x) / zoomed.w).toBeCloseTo(240 / 960)
    expect((at.y - zoomed.y) / zoomed.h).toBeCloseTo(100 / 500)
    let camera = homeCamera(area)
    for (let i = 0; i < 20; i++) camera = zoomCamera(camera, area, 1.25)
    expect(zoomOf(camera, area)).toBe(ZOOM.max)
    for (let i = 0; i < 40; i++) camera = zoomCamera(camera, area, 0.8)
    expect(zoomOf(camera, area)).toBe(ZOOM.min)
  })

  it('pans by moving the view opposite to the drag', () => {
    expect(panCamera(homeCamera(area), 30, -10)).toMatchObject({ x: -30, y: 10 })
  })

  it('fits a group of events, capped at the given zoom', () => {
    const discs = [{ x: 100, y: 100, r: 30 }, { x: 300, y: 200, r: 30 }]
    const camera = fitCamera(discs, area, ZOOM.focus)
    for (const d of discs) {
      expect(d.x - d.r).toBeGreaterThanOrEqual(camera.x)
      expect(d.x + d.r).toBeLessThanOrEqual(camera.x + camera.w)
      expect(d.y - d.r).toBeGreaterThanOrEqual(camera.y)
      expect(d.y + d.r).toBeLessThanOrEqual(camera.y + camera.h)
    }
    expect(zoomOf(camera, area)).toBeLessThanOrEqual(ZOOM.focus)
    expect(zoomOf(fitCamera([{ x: 50, y: 50, r: 20 }], area, ZOOM.focus), area)).toBe(ZOOM.focus)
    expect(fitCamera([], area)).toEqual(homeCamera(area))
  })

  it('leaves room for a caption wider than its circle', () => {
    const camera = fitCamera([{ x: 300, y: 200, r: 20 }], area, ZOOM.max, 90)
    expect(camera.x).toBeLessThanOrEqual(210)
    expect(camera.x + camera.w).toBeGreaterThanOrEqual(390)
  })

  it('pans to reveal an event only when it is off screen', () => {
    const camera = { x: 0, y: 0, w: 480, h: 250 }
    expect(revealCamera(camera, { x: 200, y: 120, r: 30 })).toBe(camera)
    expect(revealCamera(camera, { x: 900, y: 400, r: 30 })).toEqual({ x: 660, y: 275, w: 480, h: 250 })
  })
})
