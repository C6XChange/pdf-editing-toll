import { useCallback, useEffect, useRef, useState } from 'react'
import { TextLayer } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist'
import { StandardFonts } from 'pdf-lib'
import type { Annotation, Tool } from '../types/annotations'
import { standardFontToCssStack } from '../utils/pdfFonts'
import { viewportRectToPdf } from '../utils/viewportPdf'

type Props = {
  pdfDocument: PDFDocumentProxy
  pageIndex: number
  scale: number
  tool: Tool
  color: string
  annotations: Annotation[]
  onAnnotationAdd: (a: Annotation) => void
  onTextPlacement: (payload: {
    pageIndex: number
    viewportX: number
    viewportY: number
    viewport: PageViewport
  }) => void
}

function newId() {
  return crypto.randomUUID()
}

export function PageCanvas({
  pdfDocument,
  pageIndex,
  scale,
  tool,
  color,
  annotations,
  onAnnotationAdd,
  onTextPlacement,
}: Props) {
  const pageWrapRef = useRef<HTMLDivElement>(null)
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const textLayerTaskRef = useRef<TextLayer | null>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const [viewport, setViewport] = useState<PageViewport | null>(null)
  const [pageReady, setPageReady] = useState(false)
  const viewportRef = useRef<PageViewport | null>(null)

  const strokeRef = useRef<{ x: number; y: number }[]>([])
  const highlightRef = useRef<{ x: number; y: number; w: number; h: number } | null>(
    null,
  )
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex)

  useEffect(() => {
    let cancelled = false
    const pdfCanvas = pdfCanvasRef.current
    const textLayerDiv = textLayerRef.current
    if (!pdfCanvas || !textLayerDiv) return

    textLayerTaskRef.current?.cancel()
    textLayerTaskRef.current = null
    textLayerDiv.innerHTML = ''

    ;(async () => {
      const page = await pdfDocument.getPage(pageIndex + 1)
      const vp = page.getViewport({ scale })
      if (cancelled) return
      viewportRef.current = vp
      setViewport(vp)

      pdfCanvas.width = vp.width
      pdfCanvas.height = vp.height
      const ctx = pdfCanvas.getContext('2d')
      if (!ctx) return

      const renderTask = page.render({
        canvasContext: ctx,
        viewport: vp,
        canvas: pdfCanvas,
      })
      try {
        await renderTask.promise
      } catch (e) {
        if (e instanceof Error && e.name === 'RenderingCancelledException') return
        throw e
      }
      if (cancelled) return

      const textContent = await page.getTextContent()
      if (cancelled) return

      const tl = new TextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport: vp,
      })
      textLayerTaskRef.current = tl
      try {
        await tl.render()
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortException') return
        throw e
      }
      if (cancelled) return
      setPageReady(true)
    })()

    return () => {
      cancelled = true
      textLayerTaskRef.current?.cancel()
      textLayerTaskRef.current = null
      textLayerDiv.innerHTML = ''
    }
  }, [pdfDocument, pageIndex, scale])

  const redrawOverlay = useCallback(() => {
    const overlay = overlayRef.current
    const vp = viewportRef.current
    if (!overlay || !vp) return
    overlay.width = vp.width
    overlay.height = vp.height
    const ctx = overlay.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, overlay.width, overlay.height)

    for (const ann of pageAnnotations) {
      if (ann.type === 'stroke') {
        ctx.strokeStyle = ann.color
        ctx.lineWidth = Math.max(1, ann.widthPt * scale)
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        for (let i = 0; i < ann.points.length; i++) {
          const [px, py] = ann.points[i]
          const [vx, vy] = vp.convertToViewportPoint(px, py)
          if (i === 0) ctx.moveTo(vx, vy)
          else ctx.lineTo(vx, vy)
        }
        ctx.stroke()
      } else if (ann.type === 'highlight') {
        const corners: [number, number][] = [
          [ann.x, ann.y],
          [ann.x + ann.width, ann.y],
          [ann.x + ann.width, ann.y + ann.height],
          [ann.x, ann.y + ann.height],
        ]
        const vCorners = corners.map(([px, py]) =>
          vp.convertToViewportPoint(px, py),
        )
        const xs = vCorners.map((c) => c[0])
        const ys = vCorners.map((c) => c[1])
        const minX = Math.min(...xs)
        const maxX = Math.max(...xs)
        const minY = Math.min(...ys)
        const maxY = Math.max(...ys)
        ctx.fillStyle = ann.color
        ctx.globalAlpha = 0.35
        ctx.fillRect(minX, minY, maxX - minX, maxY - minY)
        ctx.globalAlpha = 1
      } else if (ann.type === 'text') {
        const [vx, vy] = vp.convertToViewportPoint(ann.x, ann.y)
        ctx.font = `${ann.sizePt * scale}px system-ui, sans-serif`
        ctx.fillStyle = ann.color
        ctx.fillText(ann.text, vx, vy)
      } else if (ann.type === 'textReplace') {
        const { cover } = ann
        const corners: [number, number][] = [
          [cover.x, cover.y],
          [cover.x + cover.width, cover.y],
          [cover.x + cover.width, cover.y + cover.height],
          [cover.x, cover.y + cover.height],
        ]
        const vCorners = corners.map(([px, py]) =>
          vp.convertToViewportPoint(px, py),
        )
        const xs = vCorners.map((c) => c[0])
        const ys = vCorners.map((c) => c[1])
        const minX = Math.min(...xs)
        const maxX = Math.max(...xs)
        const minY = Math.min(...ys)
        const maxY = Math.max(...ys)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(minX, minY, maxX - minX, maxY - minY)
        const [tx, ty] = vp.convertToViewportPoint(ann.textX, ann.textY)
        const stack = standardFontToCssStack(ann.font ?? StandardFonts.Helvetica)
        ctx.font = `${ann.sizePt * scale}px ${stack}`
        ctx.fillStyle = ann.color
        ctx.fillText(ann.newText, tx, ty)
      }
    }

    const hl = highlightRef.current
    if (hl && hl.w !== 0 && hl.h !== 0) {
      ctx.fillStyle = color
      ctx.globalAlpha = 0.35
      const x = hl.w < 0 ? hl.x + hl.w : hl.x
      const y = hl.h < 0 ? hl.y + hl.h : hl.y
      ctx.fillRect(x, y, Math.abs(hl.w), Math.abs(hl.h))
      ctx.globalAlpha = 1
    }

    const cur = strokeRef.current
    if (cur.length > 1 && tool === 'draw') {
      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cur[0].x, cur[0].y)
      for (let i = 1; i < cur.length; i++) ctx.lineTo(cur[i].x, cur[i].y)
      ctx.stroke()
    }
  }, [pageAnnotations, color, scale, tool])

  useEffect(() => {
    redrawOverlay()
  }, [redrawOverlay, viewport])

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const overlay = overlayRef.current
    if (!overlay) return { x: 0, y: 0 }
    const r = overlay.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return
    if (!pageReady) return
    const vp = viewportRef.current
    if (!vp) return
    const { x, y } = getLocalCoords(e)

    if (tool === 'text') {
      onTextPlacement({
        pageIndex,
        viewportX: x,
        viewportY: y,
        viewport: vp,
      })
      return
    }

    if (tool === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId)
      strokeRef.current = [{ x, y }]
      redrawOverlay()
      return
    }

    if (tool === 'highlight') {
      e.currentTarget.setPointerCapture(e.pointerId)
      dragStartRef.current = { x, y }
      highlightRef.current = { x, y, w: 0, h: 0 }
      redrawOverlay()
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'draw' && strokeRef.current.length) {
      const { x, y } = getLocalCoords(e)
      strokeRef.current.push({ x, y })
      redrawOverlay()
      return
    }
    if (tool === 'highlight' && dragStartRef.current && highlightRef.current) {
      const { x, y } = getLocalCoords(e)
      const s = dragStartRef.current
      highlightRef.current = {
        x: s.x,
        y: s.y,
        w: x - s.x,
        h: y - s.y,
      }
      redrawOverlay()
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const vp = viewportRef.current
    if (!vp) return

    if (tool === 'draw' && strokeRef.current.length > 1) {
      const pts = strokeRef.current.map((p) => {
        const pdf = vp.convertToPdfPoint(p.x, p.y)
        return [pdf[0], pdf[1]] as [number, number]
      })
      const widthPt = 2.5 / scale
      onAnnotationAdd({
        id: newId(),
        type: 'stroke',
        pageIndex,
        points: pts,
        color,
        widthPt,
      })
      strokeRef.current = []
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      redrawOverlay()
      return
    }

    if (tool === 'highlight' && highlightRef.current) {
      const hl = highlightRef.current
      const w = Math.abs(hl.w)
      const h = Math.abs(hl.h)
      if (w > 4 && h > 4) {
        const x = hl.w < 0 ? hl.x + hl.w : hl.x
        const y = hl.h < 0 ? hl.y + hl.h : hl.y
        const pdf = viewportRectToPdf(vp, x, y, w, h)
        onAnnotationAdd({
          id: newId(),
          type: 'highlight',
          pageIndex,
          ...pdf,
          color,
        })
      }
      highlightRef.current = null
      dragStartRef.current = null
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      redrawOverlay()
    }
  }

  const cursor =
    tool === 'draw'
      ? 'crosshair'
      : tool === 'highlight'
        ? 'crosshair'
        : tool === 'text'
          ? 'text'
          : 'default'

  const overlayPointerThrough = tool === 'select' || !pageReady

  return (
    <div
      ref={pageWrapRef}
      id={`pdf-page-${pageIndex}`}
      className="page-canvas"
      data-page-index={pageIndex}
      style={
        {
          ['--scale-factor' as string]: String(scale),
        } as React.CSSProperties
      }
    >
      <canvas ref={pdfCanvasRef} className="page-canvas__pdf" />
      <div ref={textLayerRef} className="textLayer" />
      <canvas
        ref={overlayRef}
        className="page-canvas__overlay"
        style={{
          cursor: pageReady ? cursor : 'wait',
          pointerEvents: overlayPointerThrough ? 'none' : 'auto',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={(ev) => {
          if (tool === 'draw' && strokeRef.current.length) onPointerUp(ev)
        }}
      />
    </div>
  )
}
