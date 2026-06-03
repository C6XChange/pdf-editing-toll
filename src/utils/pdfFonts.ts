import { StandardFonts } from 'pdf-lib'

/** Fonts exposed in the edit UI (subset of pdf-lib StandardFonts). */
export const EDIT_FONT_OPTIONS: { value: StandardFonts; label: string }[] = [
  { value: StandardFonts.Helvetica, label: 'Helvetica' },
  { value: StandardFonts.HelveticaBold, label: 'Helvetica Bold' },
  { value: StandardFonts.HelveticaOblique, label: 'Helvetica Oblique' },
  { value: StandardFonts.TimesRoman, label: 'Times Roman' },
  { value: StandardFonts.TimesRomanBold, label: 'Times Bold' },
  { value: StandardFonts.TimesRomanItalic, label: 'Times Italic' },
  { value: StandardFonts.Courier, label: 'Courier' },
  { value: StandardFonts.CourierBold, label: 'Courier Bold' },
]

/** Approximate canvas/CSS preview for overlay (export uses embedded Standard font). */
export function standardFontToCssStack(font: StandardFonts): string {
  switch (font) {
    case StandardFonts.Helvetica:
    case StandardFonts.HelveticaBold:
    case StandardFonts.HelveticaOblique:
    case StandardFonts.HelveticaBoldOblique:
      return 'Helvetica Neue, Helvetica, Arial, sans-serif'
    case StandardFonts.TimesRoman:
    case StandardFonts.TimesRomanBold:
    case StandardFonts.TimesRomanItalic:
    case StandardFonts.TimesRomanBoldItalic:
      return 'Times New Roman, Times, serif'
    case StandardFonts.Courier:
    case StandardFonts.CourierBold:
    case StandardFonts.CourierOblique:
    case StandardFonts.CourierBoldOblique:
      return 'Courier New, Courier, monospace'
    default:
      return 'Helvetica Neue, Helvetica, Arial, sans-serif'
  }
}
