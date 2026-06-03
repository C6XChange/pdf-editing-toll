/**
 * Use the legacy build so Map/WeakMap helpers (e.g. getOrInsertComputed) are
 * polyfilled — the default build expects newer JS runtimes and throws in many browsers.
 */
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export { pdfjsLib }
