import type { StandardFonts } from 'pdf-lib'

export type Tool = 'select' | 'draw' | 'highlight' | 'text'

export type PdfPoint = [number, number]

export interface StrokeAnnotation {
  id: string
  type: 'stroke'
  pageIndex: number
  points: PdfPoint[]
  color: string
  /** Line width in PDF points */
  widthPt: number
}

export interface HighlightAnnotation {
  id: string
  type: 'highlight'
  pageIndex: number
  /** PDF-space rectangle: min x, min y, width, height (y from bottom per PDF / pdf-lib) */
  x: number
  y: number
  width: number
  height: number
  color: string
}

export interface TextAnnotation {
  id: string
  type: 'text'
  pageIndex: number
  /** Baseline left in PDF coordinates */
  x: number
  y: number
  text: string
  /** Font size in PDF points */
  sizePt: number
  color: string
}

/** Cover original text with white, then draw replacement (export order: cover first, then text). */
export interface TextReplaceAnnotation {
  id: string
  type: 'textReplace'
  pageIndex: number
  cover: { x: number; y: number; width: number; height: number }
  /** Baseline position for new text (PDF coordinates) */
  textX: number
  textY: number
  newText: string
  sizePt: number
  color: string
  /** PDF standard font (embedded on export) */
  font?: StandardFonts
}

export type Annotation =
  | StrokeAnnotation
  | HighlightAnnotation
  | TextAnnotation
  | TextReplaceAnnotation
