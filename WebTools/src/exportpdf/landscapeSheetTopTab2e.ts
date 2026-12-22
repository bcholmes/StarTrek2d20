import { type PDFFont, type PDFPage } from '@cantoo/pdf-lib';
import { SimpleColor } from '../common/colour';
import { Column } from './column';
import { determineIdealFontWidth } from './fontWidthDeterminer';

const defaultHeadingColumn = new Column(73.8, 45, 8.8, 200);

export const landscapeSheetTopTab2e = (
  page: PDFPage,
  title: string,
  colour: SimpleColor,
  headingFont: PDFFont,
  column: Column = defaultHeadingColumn,
) => {
  if (title?.length) {
    let text = title.toLocaleUpperCase();
    const originalText = text;

    const fontSize = determineIdealFontWidth(
      [text],
      column.width,
      10,
      7.5,
      headingFont,
    );
    const block = column;
    let width = headingFont.widthOfTextAtSize(text, fontSize);
    while (width > block.width) {
      text = text.substring(0, text.length - 1);
      width = headingFont.widthOfTextAtSize(text + '...', fontSize);
    }

    if (text !== originalText) {
      text += '...';
    }

    const triangle =
      'M 60.232529,54.856579 V 44.842907 l 8.671875,5.009766 z m 0.580078,-1.001953 6.9375,-4.001953 -6.9375,-4.007813 z';

    const widthOfTab = Math.max(146.205, width + 35);
    const startOffset = 54.966797;

    const farthestEdge = widthOfTab + startOffset;
    const circle1 = farthestEdge - (189.83203 - 184.75613);
    const circle2 = farthestEdge - (189.83203 - 178.49414);

    const tab =
      'M 54.966797 40.257812 ' +
      'C 48.704803 40.257812 43.626953 45.333709 43.626953 51.595703 ' +
      'L 43.626953 79.257812 ' +
      'L 44.046875 79.257812 ' +
      'L 44.048828 70.263672 ' +
      'C 44.048828 64.286678 48.911678 59.425781 54.888672 59.425781 ' +
      'L ' +
      farthestEdge +
      ' 59.425781 ' +
      'L ' +
      farthestEdge +
      ' 51.595703 ' +
      'C ' +
      farthestEdge +
      ' 45.333709 ' +
      circle1 +
      ' 40.257812 ' +
      circle2 +
      ' 40.257812 ' +
      'L 54.966797 40.257812 ' +
      'z';

    page.moveTo(0, page.getHeight());

    page.drawSvgPath(tab, {
      borderColor: SimpleColor.from('#000000').asPdfRbg(),
      color: colour.asPdfRbg(),
      borderWidth: 0,
    });

    page.drawSvgPath(triangle, {
      borderColor: SimpleColor.from('#000000').asPdfRbg(),
      color: SimpleColor.from('#ffffff').asPdfRbg(),
      borderWidth: 0,
    });

    page.drawText(text, {
      x: block.start.x,
      y: page.getHeight() - block.end.y,
      color: SimpleColor.from('#ffffff').asPdfRbg(),
      font: headingFont,
      size: fontSize,
    });
  }
};
