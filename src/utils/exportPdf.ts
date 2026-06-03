import {
  LineCapStyle,
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
} from 'pdf-lib'
import type { Annotation } from '../types/annotations'
import { hexToRgb } from './color'

/**
 * Merge annotations into a copy of the PDF and return bytes for download.
 * Embeds standard PDF fonts as needed.
 */
export async function exportPdfWithAnnotations(
  pdfBytes: Uint8Array,
  annotations: Annotation[],
): Promise<Uint8Array> {
  const copy = pdfBytes.slice()
  const doc = await PDFDocument.load(copy, {
    ignoreEncryption: false,
    updateMetadata: false,
  })

  const fontCache = new Map<StandardFonts, PDFFont>()
  const embed = async (name: StandardFonts) => {
    if (fontCache.has(name)) return fontCache.get(name)!
    const f = await doc.embedFont(name)
    fontCache.set(name, f)
    return f
  }

  let defaultFont: PDFFont
  try {
    defaultFont = await embed(StandardFonts.Helvetica)
  } catch (e) {
    throw new Error(
      `Could not embed a font for export: ${e instanceof Error ? e.message : String(e)}`,
    )
  }

  const pages = doc.getPages()

  for (const ann of annotations) {
    const page = pages[ann.pageIndex]
    if (!page) continue

    if (ann.type === 'stroke') {
      const color = hexToRgb(ann.color)
      const thickness = Math.max(0.5, ann.widthPt)
      for (let i = 0; i < ann.points.length - 1; i++) {
        const [x0, y0] = ann.points[i]
        const [x1, y1] = ann.points[i + 1]
        page.drawLine({
          start: { x: x0, y: y0 },
          end: { x: x1, y: y1 },
          thickness,
          color,
          lineCap: LineCapStyle.Round,
        })
      }
    } else if (ann.type === 'highlight') {
      page.drawRectangle({
        x: ann.x,
        y: ann.y,
        width: ann.width,
        height: ann.height,
        color: hexToRgb(ann.color),
        opacity: 0.35,
        borderWidth: 0,
      })
    } else if (ann.type === 'text') {
      const t = sanitizeTextForStandardFont(ann.text)
      if (!t.trim()) continue
      try {
        page.drawText(t, {
          x: ann.x,
          y: ann.y,
          size: Math.max(4, ann.sizePt),
          color: hexToRgb(ann.color),
          font: defaultFont,
        })
      } catch {
        /* skip glyphs this font cannot encode */
      }
    } else if (ann.type === 'textReplace') {
      const { cover } = ann
      page.drawRectangle({
        x: cover.x,
        y: cover.y,
        width: cover.width,
        height: cover.height,
        color: rgb(1, 1, 1),
        opacity: 1,
        borderWidth: 0,
      })
      const t = sanitizeTextForStandardFont(ann.newText)
      if (!t.trim()) continue
      const fontName = ann.font ?? StandardFonts.Helvetica
      let f: PDFFont
      try {
        f = await embed(fontName)
      } catch {
        f = defaultFont
      }
      try {
        page.drawText(t, {
          x: ann.textX,
          y: ann.textY,
          size: Math.max(4, ann.sizePt),
          color: hexToRgb(ann.color),
          font: f,
        })
      } catch {
        /* skip */
      }
    }
  }

  return doc.save({ useObjectStreams: false })
}

/** Keep characters Helvetica WinAnsi can encode; replace others with space. */
function sanitizeTextForStandardFont(text: string): string {
  const out: string[] = []
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (code >= 0x20 && code <= 0xff && code !== 0x7f) {
      out.push(ch)
    } else if (ch === '\n' || ch === '\r') {
      out.push(' ')
    } else {
      out.push(' ')
    }
  }
  return out.join('').trim() || ' '
}
