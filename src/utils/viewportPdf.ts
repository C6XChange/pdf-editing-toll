import type { PageViewport } from 'pdfjs-dist'

/** Map a viewport-space axis-aligned rectangle to PDF user-space bounds. */
export function viewportRectToPdf(
  viewport: PageViewport,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const corners: [number, number][] = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ].map(([vx, vy]) => {
    const p = viewport.convertToPdfPoint(vx, vy)
    return [p[0], p[1]] as [number, number]
  })
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
