import type { PDFPage } from '@cantoo/pdf-lib';
import type { FontLibrary } from './fontLibrary';
import { FontType } from './fontLibrary';
import { SimpleColor } from '../common/colour';
import {
  TALENT_NAME_ADDITIONAL_PROPULSION_SYSTEM,
  TALENT_NAME_AUGMENTED_ABILITY,
  TALENT_NAME_BOLD,
  TALENT_NAME_BORG_IMPLANTS,
  TALENT_NAME_CAUTIOUS,
  TALENT_NAME_COLLABORATION,
  TALENT_NAME_CUSTOM_TALENT,
  TALENT_NAME_DEDICATED_PERSONNEL,
  TALENT_NAME_DEFENSIVE_TRAINING,
  TALENT_NAME_EXTRAORDINARY_ATTRIBUTE_X,
  TALENT_NAME_MISSION_POD,
  TALENT_NAME_REDUNDANT_SYSTEMS,
  TALENT_NAME_UNTAPPED_POTENTIAL,
  TALENT_NAME_WARRIORS_SPIRIT,
} from '../helpers/talents';
import { RoleModel } from '../helpers/roles';
import type { Column } from './column';
import type { CharacterType } from '../common/characterType';
import type { Implant } from '../helpers/borgImplant';
import { BorgImplants } from '../helpers/borgImplant';
import { Attribute } from '../helpers/attributes';
import type { MissionPodModel } from '../helpers/missionPods';
import { FontOptions } from './fontOptions';
import { Paragraph } from './paragraph';
import i18next from 'i18next';
import { makeKey } from '../common/translationKey';
import { SpecialWeapon } from '../common/specialWeapon';
import { AttackType } from '../common/attackType';
import { Department } from '../helpers/department';
import type { PropulsionSystemType } from '../helpers/propulsionSystem';
import { PropulsionSystemModel } from '../helpers/propulsionSystem';
import type { OtherSelection } from '../common/selectedTalent';
import { System } from '../helpers/systems';
import { SpeciesAbilityAndOptions } from './generatedsheet';
import type { TalentModel } from '../helpers/talentModel';
import { PageArea } from './pageArea';
import type { HeldAwardSummary } from '../helpers/awards';

export class ReadableTalentModel {
  characterType: CharacterType;
  rank: number;
  talent: TalentModel;
  implants: Implant[];
  attributes: Attribute[];
  departments: Department[];
  missionPod: MissionPodModel;
  x?: number;
  selection?:
    string | SpecialWeapon | AttackType | PropulsionSystemType | OtherSelection;
  additionalInformation?: string;
  system?: System;
  customTalentName?: string;
  customTalentDescription?: string;

  constructor(characterType: CharacterType, talent: TalentModel) {
    this.characterType = characterType;
    this.talent = talent;
  }
}

// A bold sub-heading inside the talents list, such as "Awards:".
export class WritableHeading {
  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }
}

// An award written like a talent: its name, then what it does.
export class WritableAward {
  readonly award: HeldAwardSummary;

  constructor(award: HeldAwardSummary) {
    this.award = award;
  }
}

export type WritableItem =
  | ReadableTalentModel
  | RoleModel
  | SpeciesAbilityAndOptions
  | WritableHeading
  | WritableAward;

export class TalentWriter {
  page: PDFPage;
  fonts: FontLibrary;
  headingColour: SimpleColor;
  version: number;
  capitalizeName: boolean;

  constructor(
    page: PDFPage,
    fonts: FontLibrary,
    version: number = 1,
    headingColour: SimpleColor = SimpleColor.from('#000000'),
    capitalizeName: boolean = false,
  ) {
    this.page = page;
    this.fonts = fonts;
    this.version = version;
    this.headingColour = headingColour;
    this.capitalizeName = capitalizeName;
  }

  async writeTalents(
    talents: WritableItem[],
    column: Column,
    fontSize: number = 9,
    nameFontSize?: number,
    indent: number = 0,
    bulletWriter: (paragraph?: Paragraph) => void = (p) => {},
  ) {
    const paragraphs = await this.writeTalentsInternal(
      talents,
      column,
      fontSize,
      nameFontSize,
      indent,
      bulletWriter,
    );
    paragraphs.forEach((p) => p.write());

    if (paragraphs.length) {
      const last = paragraphs.filter((p) => p.lines?.length).slice(-1)[0];
      if (last) {
        const bottom = last.bottom;
        return last.endColumn.bottomAfter(bottom.y - last.endColumn.start.y);
      } else {
        return column;
      }
    } else {
      return column;
    }
  }

  async writeTalentsPageArea(
    talents: WritableItem[],
    column: Column,
    fontSize: number = 9,
    nameFontSize?: number,
    indent: number = 0,
    bulletWriter: (paragraph?: Paragraph) => void = (p) => {},
  ) {
    const paragraphs = await this.writeTalentsInternal(
      talents,
      column,
      fontSize,
      nameFontSize,
      indent,
      bulletWriter,
    );
    paragraphs.forEach((p) => p.write());

    if (paragraphs.length) {
      const last = paragraphs.filter((p) => p.lines?.length).slice(-1)[0];
      if (last) {
        return last.nextArea(this.page);
      } else {
        return new PageArea(column, this.page);
      }
    } else {
      return new PageArea(column, this.page);
    }
  }

  private async writeTalentsInternal(
    talents: WritableItem[],
    column: Column,
    fontSize: number = 9,
    nameFontSize?: number,
    indent: number = 0,
    bulletWriter: (paragraph?: Paragraph) => void = (p) => {},
  ) {
    const paragraphs: Paragraph[] = [];
    let paragraph = new Paragraph(this.page, column, this.fonts);
    paragraph.indent(indent);
    paragraphs.push(paragraph);
    if (nameFontSize == null) {
      nameFontSize = fontSize;
    }

    talents.forEach((talent) => {
      if (paragraph) {
        if (talent instanceof RoleModel) {
          paragraph.append(
            talent.localizedName + ': ',
            new FontOptions(nameFontSize, FontType.Bold),
            this.headingColour,
          );
          paragraph.append(
            this.version === 1
              ? talent.localizedAbility
              : talent.localizedAbility2e,
            new FontOptions(fontSize),
          );
          bulletWriter(paragraph);

          paragraph = paragraph.nextParagraph();
          if (paragraph) {
            paragraphs.push(paragraph);
          }
        } else if (talent instanceof SpeciesAbilityAndOptions) {
          paragraph.append(
            talent.ability.name +
              ' (' +
              i18next.t('Construct.other.speciesAbility') +
              '): ',
            new FontOptions(nameFontSize, FontType.Bold),
            this.headingColour,
          );
          paragraph.append(
            talent.ability.description,
            new FontOptions(fontSize),
          );
          bulletWriter(paragraph);

          talent.options?.implants?.forEach((type) => {
            const implant = BorgImplants.instance.getImplantByType(type);
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                (this.version === 1
                  ? implant.localizedName
                  : implant.localizedName2e) + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                this.version === 1
                  ? implant.localizedDescription
                  : implant.localizedDescription2e,
                new FontOptions(fontSize),
              );
            }
          });

          if (talent.options?.choice != null) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                talent.ability.getChoiceName(talent.options?.choice) + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.ability.getChoiceDescription(talent.options?.choice),
                new FontOptions(fontSize),
              );
            }
          }

          paragraph = paragraph.nextParagraph();
          paragraph.indent(indent);
          if (paragraph) {
            paragraphs.push(paragraph);
          }
        } else if (talent instanceof WritableHeading) {
          paragraph.append(
            talent.text,
            new FontOptions(nameFontSize, FontType.Bold),
            this.headingColour,
          );

          paragraph = paragraph.nextParagraph();
          if (paragraph) {
            paragraph.indent(indent);
            paragraphs.push(paragraph);
          }
        } else if (talent instanceof WritableAward) {
          paragraph.append(
            talent.award.displayName + ': ',
            new FontOptions(nameFontSize, FontType.Bold),
            this.headingColour,
          );
          bulletWriter(paragraph);
          paragraph.append(
            talent.award.model.localizedBenefit +
              ' ' +
              talent.award.pageReference,
            new FontOptions(fontSize),
          );

          paragraph = paragraph.nextParagraph();
          if (paragraph) {
            paragraph.indent(indent);
            paragraphs.push(paragraph);
          }
        } else {
          let talentName = talent.talent.localizedName;
          let description =
            this.version === 1
              ? talent.talent.localizedDescription
              : talent.talent.localizedDescription2e;
          if (talentName === TALENT_NAME_CUSTOM_TALENT) {
            talentName = talent.customTalentName;
            description = talent.customTalentDescription ?? '';
          }
          if (this.capitalizeName) {
            talentName = talentName.toLocaleUpperCase();
          }
          if (talent && talent.talent.maxRank > 1) {
            const rank = talent.rank;
            talentName = i18next.t('Talent.text.rank', {
              talentName: talentName,
              rank: rank,
            });
          }
          if (talent.talent.isXQualified) {
            if (talent.x != null) {
              const xLocation = talentName.lastIndexOf(' X');
              talentName =
                talentName.substring(0, xLocation + 1) +
                talent.x +
                talentName.substring(xLocation + 2);
              description = description.replace(/ X /g, ' ' + talent.x + ' ');
              description = description.replace(/ X\./g, ' ' + talent.x + '.');
            }
          }
          if (talent.additionalInformation?.length) {
            talentName += ' [' + talent.additionalInformation + ']';
          }
          paragraph?.append(
            talentName + ': ',
            new FontOptions(nameFontSize, FontType.Bold),
            this.headingColour,
          );

          const descriptionParagraphs = description.split('\n');
          descriptionParagraphs.forEach((p, i) => {
            if (i > 0) {
              paragraph = paragraph?.nextParagraph();
              if (paragraph) {
                paragraphs.push(paragraph);
              }
            } else {
              bulletWriter(paragraph);
            }
            paragraph?.append(p, new FontOptions(fontSize));
          });

          if (
            talent.talent.name === TALENT_NAME_BORG_IMPLANTS &&
            talent.implants?.length
          ) {
            talent.implants?.forEach((implant) => {
              paragraph = paragraph?.nextParagraph(0);
              if (paragraph) {
                paragraphs.push(paragraph);
                paragraph.indent(indent + 10);
                paragraph.append(
                  (this.version === 1
                    ? implant.localizedName
                    : implant.localizedName2e) + ': ',
                  new FontOptions(fontSize, FontType.Bold),
                );
                paragraph.append(
                  this.version === 1
                    ? implant.localizedDescription
                    : implant.localizedDescription2e,
                  new FontOptions(fontSize),
                );
              }
            });
          } else if (
            talent.talent.name === TALENT_NAME_UNTAPPED_POTENTIAL &&
            talent.attributes?.length
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.attribute') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.attributes
                  .filter((a) => a != null)
                  .map((a) =>
                    i18next.t(makeKey('Construct.attribute.', Attribute[a])),
                  )
                  .join(', '),
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_MISSION_POD &&
            talent.missionPod != null
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.missionPod') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.missionPod.localizedName,
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_ADDITIONAL_PROPULSION_SYSTEM &&
            talent.selection != null
          ) {
            const propulsion = PropulsionSystemModel.getByType(
              talent.selection as PropulsionSystemType,
            );
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                propulsion?.localizedName,
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_WARRIORS_SPIRIT &&
            talent.selection != null
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.weapon') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                i18next.t(
                  makeKey(
                    'SpecialWeapon.',
                    SpecialWeapon[talent.selection as SpecialWeapon],
                  ),
                ),
                new FontOptions(fontSize),
              );
            }
          } else if (
            [
              TALENT_NAME_AUGMENTED_ABILITY,
              TALENT_NAME_EXTRAORDINARY_ATTRIBUTE_X,
            ].includes(talent.talent.name) &&
            talent.attributes?.length
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.attribute') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.attributes
                  .map((a) =>
                    i18next.t(makeKey('Construct.attribute.', Attribute[a])),
                  )
                  .join(', '),
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_DEFENSIVE_TRAINING &&
            talent.selection != null
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.attackType') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                i18next.t(
                  makeKey(
                    'Weapon.common.',
                    AttackType[talent.selection as AttackType],
                  ),
                ),
                new FontOptions(fontSize),
              );
            }
          } else if (
            [
              TALENT_NAME_COLLABORATION,
              TALENT_NAME_BOLD,
              TALENT_NAME_CAUTIOUS,
            ].includes(talent.talent.name) &&
            talent.departments?.length
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.department') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.departments
                  .map((d) =>
                    i18next.t(makeKey('Construct.discipline.', Department[d])),
                  )
                  .join(', '),
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_DEDICATED_PERSONNEL &&
            talent.departments?.length
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                i18next.t('Construct.other.department') + ': ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.departments
                  .map((d) =>
                    i18next.t(makeKey('Construct.department.', Department[d])),
                  )
                  .join(', '),
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_REDUNDANT_SYSTEMS &&
            talent.selection != null
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                'Selection: ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                talent.selection as string,
                new FontOptions(fontSize),
              );
            }
          } else if (
            talent.talent.name === TALENT_NAME_REDUNDANT_SYSTEMS &&
            talent.system != null
          ) {
            paragraph = paragraph?.nextParagraph(0);
            if (paragraph) {
              paragraphs.push(paragraph);
              paragraph.indent(indent + 10);
              paragraph.append(
                'Selection: ',
                new FontOptions(fontSize, FontType.Bold),
              );
              paragraph.append(
                i18next.t(makeKey('Construct.system.', System[talent.system])),
                new FontOptions(fontSize),
              );
            }
          } else if (
            [
              'Peak Performance (Service Record)',
              'The Last Generation (Service Record)',
              'Upgraded Systems (Service Record)',
            ].includes(talent.talent.name)
          ) {
            if (talent.system != null) {
              paragraph = paragraph?.nextParagraph(0);
              if (paragraph) {
                paragraphs.push(paragraph);
                paragraph.indent(indent + 10);
                paragraph.append(
                  i18next.t('Construct.other.systems') + ': ',
                  new FontOptions(fontSize, FontType.Bold),
                );
                paragraph.append(
                  i18next.t(
                    makeKey('Construct.system.', System[talent.system]),
                  ),
                  new FontOptions(fontSize),
                );
              }
            }
          }

          paragraph = paragraph?.nextParagraph();
          if (paragraph) {
            paragraph.indent(indent);
            paragraphs.push(paragraph);
          }
        }
      }
    });

    return paragraphs;
  }
}
