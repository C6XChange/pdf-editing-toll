/**
 * Read current window selection if it falls inside a `.page-canvas[data-page-index]`.
 */
export function getPdfDomSelectionPayload(): null | {
  pageIndex: number
  text: string
  coverViewport: { x: number; y: number; w: number; h: number }
} {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null
  const text = sel.toString()
  if (!text.trim()) return null

  const anchor = sel.anchorNode
  const el =
    anchor?.nodeType === Node.TEXT_NODE
      ? anchor.parentElement
      : (anchor as Element | null)
  const pageCanvas = el?.closest?.('.page-canvas') as HTMLElement | null
  if (!pageCanvas) return null

  const raw = pageCanvas.getAttribute('data-page-index')
  const pageIndex = raw == null ? NaN : Number.parseInt(raw, 10)
  if (Number.isNaN(pageIndex)) return null

  const range = sel.getRangeAt(0)
  const wr = pageCanvas.getBoundingClientRect()
  const rects = range.getClientRects()
  if (rects.length === 0) return null

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i]
    if (r.width === 0 && r.height === 0) continue
    minX = Math.min(minX, r.left - wr.left)
    minY = Math.min(minY, r.top - wr.top)
    maxX = Math.max(maxX, r.right - wr.left)
    maxY = Math.max(maxY, r.bottom - wr.top)
  }
  if (!Number.isFinite(minX)) return null

  const pad = 2
  return {
    pageIndex,
    text,
    coverViewport: {
      x: minX - pad,
      y: minY - pad,
      w: maxX - minX + pad * 2,
      h: maxY - minY + pad * 2,
    },
  }
}
