import { PDFDocument, type PDFPage } from '@cantoo/pdf-lib';
import { CompanionType, type StarSystem } from '../mapping/table/starSystem';
import fontkit from '@pdf-lib/fontkit';
import { FontLibrary, FontType } from './fontLibrary';
import { fontLoader2e } from './fontLoader';
import { tealColour2e } from './colourProvider2e';
import { Column } from './column';
import { PageArea } from './pageArea';
import { LandscapeSheetDecorations } from './landscapeSheetDecorations';
import { landscapeSheetTopTab2e } from './landscapeSheetTopTab2e';
import i18next from 'i18next';
import { SubTitle } from './subTitle';
import { Paragraph } from './paragraph';
import { FontOptions } from './fontOptions';
import { type World } from '../mapping/table/world';
import {
  calculateRadius,
  calculateXCoordinateForBody,
  starSystemBottomView,
  WORLD_BOTTOM_DIAGRAM_DIMENSIONS,
} from './starSystemBottomView';
import { TokenHelper } from './tokenHelper';
import { TextAlign } from './textAlign';
import { SimpleColor } from '../common/colour';

const LEFT_MARGIN = 58;

export class GeneratedStarSystemSheet {
  fonts: FontLibrary = new FontLibrary();

  async initializeFonts(pdf: PDFDocument) {
    pdf.registerFontkit(fontkit);

    await fontLoader2e(pdf, this.fonts);
  }

  async fixedTextColumns(additionalPages: PDFPage[], pdf: PDFDocument) {
    const logColumns = [];
    let startColumn = undefined;
    for (let i = additionalPages.length - 1; i >= 0; i--) {
      const page =
        i === additionalPages.length - 1 ? undefined : additionalPages[i + 1];
      const first = logColumns[0];

      const column4 = new Column(
        565.8,
        74.3,
        483.1,
        158,
        page != null && first != null
          ? () => {
              const p = pdf.addPage(page);
              return new PageArea(first, p);
            }
          : undefined,
      );
      const column3 = new Column(396.1, 74.3, 483.1, 158, column4);
      const column2 = new Column(226.5, 74.3, 483.1, 158, column3);
      const column1 = new Column(55.6, 74.3, 483.1, 158, column2);
      logColumns.unshift(column1, column2, column3, column4);
      startColumn = column1;
    }
    return startColumn;
  }

  async generatePdf(starSystem: StarSystem) {
    const pdf = await PDFDocument.create();
    await this.populate(pdf, starSystem);
    return pdf;
  }

  async populate(pdf: PDFDocument, starSystem: StarSystem) {
    await this.initializeFonts(pdf);

    const pdfBytes4 = await fetch(
      '/static/pdf/STA_2e_Landscape_Sheet_blank4.pdf',
    ).then((res) => res.arrayBuffer());
    const blankPdf4 = await PDFDocument.load(pdfBytes4);

    const pdfBytes = await fetch(
      '/static/pdf/STA_2e_Landscape_Sheet_blank.pdf',
    ).then((res) => res.arrayBuffer());
    const blankPdf = await PDFDocument.load(pdfBytes);

    const pdfBytes2 = await fetch(
      '/static/pdf/STA_2e_Landscape_Sheet_blank2.pdf',
    ).then((res) => res.arrayBuffer());
    const blankPdf2 = await PDFDocument.load(pdfBytes2);

    const extraPages = [];
    for (let i = 0; i < Math.ceil(starSystem.worlds?.length ?? 0) + 2; i++) {
      const [p] = await pdf.copyPages(i % 2 === 0 ? blankPdf2 : blankPdf, [0]);
      new LandscapeSheetDecorations().drawSheetDecorations(p, tealColour2e);
      landscapeSheetTopTab2e(
        p,
        starSystem.name,
        tealColour2e,
        this.fonts.fontByType(FontType.Heading),
      );
      extraPages.push(p);
    }

    const [page1] = await pdf.copyPages(blankPdf4, [0]);
    new LandscapeSheetDecorations().drawSheetDecorations(page1, tealColour2e);
    landscapeSheetTopTab2e(
      page1,
      starSystem.name,
      tealColour2e,
      this.fonts.fontByType(FontType.Heading),
    );

    const initialPage = pdf.addPage(page1);
    await this.populateFirstPage(initialPage, pdf, starSystem);

    const page = pdf.addPage(extraPages[0]);
    const column = await this.fixedTextColumns(extraPages, pdf);

    let pageArea = this.populateStarDetails(
      new PageArea(column, page),
      pdf,
      starSystem,
    );
    pageArea = this.populateWorldDetails(pageArea, pdf, starSystem);
  }

  async populateFirstPage(
    initialPage: PDFPage,
    pdf: PDFDocument,
    starSystem: StarSystem,
  ) {
    const worldsSvg = starSystemBottomView(starSystem);
    //console.log(worldsSvg);
    const imageBytes = await TokenHelper.toPngBytes({
      height: WORLD_BOTTOM_DIAGRAM_DIMENSIONS.height * 4,
      width: WORLD_BOTTOM_DIAGRAM_DIMENSIONS.width * 4,
      svg: worldsSvg,
    });

    const image = await pdf.embedPng(imageBytes);

    initialPage.moveTo(
      LEFT_MARGIN,
      initialPage.getHeight() - 451.4 - image.height / 4,
    );
    initialPage.drawImage(image, {
      width: WORLD_BOTTOM_DIAGRAM_DIMENSIONS.width,
      height: WORLD_BOTTOM_DIAGRAM_DIMENSIONS.height,
    });

    const starCentreX = calculateXCoordinateForBody(
      starSystem.star,
      starSystem,
    );
    let radius = calculateRadius(starSystem.star);
    if (starSystem.companionStar) {
      radius = Math.max(radius, calculateRadius(starSystem.companionStar));
    }

    const column = new Column(
      3 + LEFT_MARGIN,
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - radius - 26 + 451.4,
      25,
      (starCentreX - 3) * 2,
    );
    let paragraph = new Paragraph(initialPage, column, this.fonts);
    paragraph.textAlignment = TextAlign.Centre;
    paragraph.append(
      starSystem.star.designation.toLocaleUpperCase(),
      new FontOptions(9, FontType.Bold),
      SimpleColor.from('#ffffff'),
    );
    paragraph.write();

    paragraph = paragraph.nextParagraph(0);
    if (paragraph) {
      paragraph.textAlignment = TextAlign.Centre;
      paragraph.append(
        starSystem.star.spectralClass.colourDescription,
        new FontOptions(9),
        SimpleColor.from('#ffffff'),
      );
      paragraph.write();
    }

    if (starSystem.companionStar) {
      const companionStarCentreX = calculateXCoordinateForBody(
        starSystem.companionStar,
        starSystem,
      );
      const column = new Column(
        3 + LEFT_MARGIN,
        WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline + radius + 4 + 451.4,
        30,
        (companionStarCentreX - 3) * 2,
      );
      paragraph = new Paragraph(initialPage, column, this.fonts);
      paragraph.textAlignment = TextAlign.Centre;
      paragraph.append(
        starSystem.companionStar.designation.toLocaleUpperCase(),
        new FontOptions(9, FontType.Bold),
        SimpleColor.from('#ffffff'),
      );
      paragraph.write();

      paragraph = paragraph.nextParagraph(0);
      if (paragraph) {
        paragraph.textAlignment = TextAlign.Centre;
        paragraph.append(
          starSystem.companionStar.spectralClass.colourDescription,
          new FontOptions(9),
          SimpleColor.from('#ffffff'),
        );
        paragraph.write();
      }
    }
  }

  populateWorldDetails(
    pageArea: PageArea,
    pdf: PDFDocument,
    starSystem: StarSystem,
  ) {
    pageArea = pageArea.areaWithAtLeast(40).bottomAfter(13);
    SubTitle.create(
      pageArea,
      i18next.t('StarSystem.common.worlds'),
      this.fonts.fontByType(FontType.Heading),
    );
    pageArea = pageArea.bottomAfter(13);
    let paragraph = new Paragraph(pageArea.page, pageArea.column, this.fonts);

    if (starSystem.worlds?.length) {
      const innerWorlds: World[] = starSystem.worldsAndSatelliteWorlds.filter(
        (w) => w.orbitalRadius < starSystem.gardenZoneInnerRadius,
      );
      const ecosphereWorlds: World[] =
        starSystem.worldsAndSatelliteWorlds.filter(
          (w) =>
            w.orbitalRadius >= starSystem.gardenZoneInnerRadius &&
            w.orbitalRadius < starSystem.gardenZoneOuterRadius,
        );
      const outerWorlds: World[] = starSystem.worldsAndSatelliteWorlds.filter(
        (w) => w.orbitalRadius >= starSystem.gardenZoneOuterRadius,
      );

      const titles = [
        i18next.t('StarSystem.common.innerZone'),
        i18next.t('StarSystem.common.ecosphere'),
        i18next.t('StarSystem.common.outerZone'),
      ];
      const worldLists = [innerWorlds, ecosphereWorlds, outerWorlds];

      if (pageArea != null) {
        for (let i = 0; i < titles.length; i++) {
          const worlds = worldLists[i];
          const title = titles[i];

          if (worlds.length) {
            paragraph.append(title, new FontOptions(11, FontType.Bold));
            paragraph.write();

            pageArea = paragraph.nextArea(pageArea.page);
            paragraph = paragraph.nextParagraph(1);

            for (let j = 0; j < worlds.length; j++) {
              const attributes = worlds[j].attributeList;
              if (attributes.length) {
                attributes.forEach((a, index) => {
                  paragraph.append(
                    a.name + ': ',
                    new FontOptions(9, FontType.Bold),
                    tealColour2e,
                  );
                  if (a.key === 'World.attribute.name') {
                    paragraph.append(
                      a.value,
                      new FontOptions(10, FontType.Bold),
                    );
                  } else {
                    paragraph.append(a.value, new FontOptions(9));
                  }
                  paragraph.write();

                  pageArea = paragraph.nextArea(pageArea.page);
                  paragraph = paragraph.nextParagraph(
                    index === attributes.length - 1 ? 2 : 0.2,
                  );
                });
              }
            }
          }
        }
      }
    } else {
      paragraph.append('No worlds', new FontOptions(9));
      paragraph.write();

      pageArea = paragraph.nextArea(pageArea.page);
      paragraph = paragraph.nextParagraph(1);
    }

    return pageArea;
  }

  populateStarDetails(
    pageArea: PageArea,
    pdf: PDFDocument,
    starSystem: StarSystem,
  ) {
    SubTitle.create(
      pageArea,
      i18next.t('StarSystem.common.primaryStar'),
      this.fonts.fontByType(FontType.Heading),
    );
    pageArea = pageArea.bottomAfter(13);

    if (pageArea != null) {
      let paragraph = new Paragraph(pageArea.page, pageArea.column, this.fonts);
      paragraph.append(
        i18next.t('StarSystem.star.spectralClass') + ': ',
        new FontOptions(9, FontType.Bold),
        tealColour2e,
      );
      paragraph.append(starSystem.star.description, new FontOptions(9));
      paragraph.write();
      pageArea = paragraph.nextArea(pageArea.page);

      paragraph = paragraph.nextParagraph(0.2);
      if (paragraph) {
        paragraph.append(
          i18next.t('StarSystem.star.mass') + ': ',
          new FontOptions(9, FontType.Bold),
          tealColour2e,
        );
        paragraph.append(
          i18next.t('StarSystem.star.massInSols', {
            mass: '' + starSystem.star.mass.toFixed(2),
          }),
          new FontOptions(9),
        );

        paragraph.append(
          ' (' + starSystem.star.massInKgs.toFixed(4) + ' x 10',
          new FontOptions(9),
        );
        paragraph.append('30', new FontOptions(6, FontType.Standard, true));
        paragraph.append('kg)', new FontOptions(9));
        paragraph.write();
        pageArea = paragraph.nextArea(pageArea.page);

        paragraph = paragraph.nextParagraph(0.2);
      }

      if (paragraph) {
        paragraph.append(
          i18next.t('StarSystem.star.luminosity') + ': ',
          new FontOptions(9, FontType.Bold),
          tealColour2e,
        );
        paragraph.append(
          starSystem.star.luminosityValue.toFixed(4),
          new FontOptions(9),
        );
        paragraph.write();
        pageArea = paragraph.nextArea(pageArea.page);
      }
    }
    pageArea = pageArea.areaWithAtLeast(40);
    pageArea = pageArea.bottomAfter(13);

    if (starSystem.companionStar && pageArea != null) {
      SubTitle.create(
        pageArea,
        i18next.t('StarSystem.common.companionStar'),
        this.fonts.fontByType(FontType.Heading),
      );
      pageArea = pageArea.bottomAfter(13);

      if (pageArea) {
        let paragraph = new Paragraph(
          pageArea.page,
          pageArea.column,
          this.fonts,
        );
        paragraph.append(
          i18next.t('StarSystem.star.spectralClass') + ': ',
          new FontOptions(9, FontType.Bold),
          tealColour2e,
        );
        paragraph.append(
          starSystem.companionStar.description,
          new FontOptions(9),
        );
        paragraph.write();
        pageArea = paragraph.nextArea(pageArea.page);

        paragraph = paragraph.nextParagraph(0.2);
        if (paragraph) {
          paragraph.append(
            i18next.t('StarSystem.star.companionType') + ': ',
            new FontOptions(9, FontType.Bold),
            tealColour2e,
          );
          paragraph.append(
            starSystem.companionType === CompanionType.Close
              ? 'Close'
              : 'Distant',
            new FontOptions(9),
          );
          paragraph.write();
          pageArea = paragraph.nextArea(pageArea.page);

          paragraph = paragraph.nextParagraph(0.2);
        }

        if (paragraph) {
          paragraph.append(
            i18next.t('StarSystem.star.mass') + ': ',
            new FontOptions(9, FontType.Bold),
            tealColour2e,
          );
          paragraph.append(
            i18next.t('StarSystem.star.massInSols', {
              mass: '' + starSystem.companionStar.mass.toFixed(2),
            }),
            new FontOptions(9),
          );

          paragraph.append(
            ' (' + starSystem.companionStar.massInKgs.toFixed(4) + ' x 10',
            new FontOptions(9),
          );
          paragraph.append('30', new FontOptions(6, FontType.Standard, true));
          paragraph.append('kg)', new FontOptions(9));
          paragraph.write();
          pageArea = paragraph.nextArea(pageArea.page);

          paragraph = paragraph.nextParagraph(0.2);
        }

        if (paragraph) {
          paragraph.append(
            i18next.t('StarSystem.star.luminosity') + ': ',
            new FontOptions(9, FontType.Bold),
            tealColour2e,
          );
          paragraph.append(
            starSystem.companionStar.luminosityValue.toFixed(4),
            new FontOptions(9),
          );
          paragraph.write();
          pageArea = paragraph.nextArea(pageArea.page);
        }
      }
    }
    return pageArea;
  }
}
