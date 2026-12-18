/* The camera is the SVG viewBox. It keeps the layout's aspect ratio, so the
   board never changes size, and it only ever changes what is in view:
   panning, zooming and fitting never move events or alter the web. */

export interface Camera { x: number; y: number; w: number; h: number }
export interface Area { width: number; height: number }
export interface Disc { x: number; y: number; r: number }

// Zoom relative to the whole layout filling the board.
export const ZOOM = { min: 0.25, max: 4, focus: 1.65 }

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const homeCamera = ({ width, height }: Area): Camera => ({ x: 0, y: 0, w: width, h: height })

export const zoomOf = (camera: Camera, area: Area) => area.width / camera.w

// Zoom by `factor` around a point in layout units; that point stays put on screen.
export function zoomCamera(camera: Camera, area: Area, factor: number, at = { x: camera.x + camera.w / 2, y: camera.y + camera.h / 2 }): Camera {
  const zoom = clamp(zoomOf(camera, area) * factor, ZOOM.min, ZOOM.max)
  const w = area.width / zoom
  const h = area.height / zoom
  const scale = w / camera.w
  return { x: at.x - (at.x - camera.x) * scale, y: at.y - (at.y - camera.y) * scale, w, h }
}

export const panCamera = (camera: Camera, dx: number, dy: number): Camera => ({ ...camera, x: camera.x - dx, y: camera.y - dy })

// Frame the given events (with room for captions and badges), never zooming past `maxZoom`.
// `caption` is half the width of the widest caption, which can be wider than a circle.
export function fitCamera(discs: Disc[], area: Area, maxZoom = 1, caption = 0): Camera {
  if (!discs.length) return homeCamera(area)
  const pad = 18
  const side = (d: Disc) => Math.max(d.r + pad, caption)
  const left = Math.min(...discs.map(d => d.x - side(d)))
  const right = Math.max(...discs.map(d => d.x + side(d)))
  const top = Math.min(...discs.map(d => d.y - d.r - pad))
  const bottom = Math.max(...discs.map(d => d.y + d.r + 36)) // caption below
  const zoom = clamp(Math.min(area.width / (right - left), area.height / (bottom - top)), ZOOM.min, maxZoom)
  const w = area.width / zoom
  const h = area.height / zoom
  return { x: (left + right - w) / 2, y: (top + bottom - h) / 2, w, h }
}

// Bring an event into view without changing the zoom, if it is near or past an edge.
export function revealCamera(camera: Camera, disc: Disc): Camera {
  const margin = disc.r + 30
  const inside = disc.x - margin >= camera.x && disc.x + margin <= camera.x + camera.w
    && disc.y - margin >= camera.y && disc.y + margin <= camera.y + camera.h
  return inside ? camera : { ...camera, x: disc.x - camera.w / 2, y: disc.y - camera.h / 2 }
}
