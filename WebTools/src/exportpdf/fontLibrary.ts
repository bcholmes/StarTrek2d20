import type { PDFFont } from '@cantoo/pdf-lib';

export enum FontType {
  Standard,
  Bold,
  Italic,
  Symbol,
  BoldItalic,
  Heading,
}

export class FontLibrary {
  fonts: { [id: number]: PDFFont } = {};

  constructor(fonts: { [id: number]: PDFFont } = {}) {
    this.fonts = { ...fonts };
  }

  fontByType(type: FontType) {
    const result = this.fonts[type];
    if (result == null) {
      console.log('Cannot find ' + FontType[type]);
    }
    return result;
  }

  addFont(type: FontType, font: PDFFont) {
    this.fonts[type] = font;
  }
}
