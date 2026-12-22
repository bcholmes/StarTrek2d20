import { FontType } from './fontLibrary';

export class FontOptions {
  readonly fontType: FontType;
  readonly size: number;
  readonly superscript: boolean;

  constructor(
    size: number,
    type: FontType = FontType.Standard,
    superscript: boolean = false,
  ) {
    this.fontType = type;
    this.size = size;
    this.superscript = superscript;
  }
}
