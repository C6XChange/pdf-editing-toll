import type { PageViewport } from 'pdfjs-dist'

/** Active text selection inside a rendered PDF page (from selectionchange). */
export type PdfTextSelection = {
  pageIndex: number
  text: string
  coverViewport: { x: number; y: number; w: number; h: number }
  viewport: PageViewport
}
