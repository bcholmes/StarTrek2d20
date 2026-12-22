import { describe, expect, test, jest } from '@jest/globals';

jest.mock('i18next', () => {
  const mockI18n: any = (key: string) => key;
  mockI18n.t = (key: string) => key;
  mockI18n.use = function () {
    return this;
  };
  mockI18n.init = function () {
    return this;
  };
  mockI18n.on = function () {
    return this;
  };
  mockI18n.changeLanguage = function () {
    return Promise.resolve();
  };
  return mockI18n;
});

jest.mock('../../src/helpers/talents', () => ({
  TalentsHelper: {
    getTalent: (name: string) => ({ name }),
  },
}));

import { CareersHelper } from '../../src/helpers/careers';
import { Career } from '../../src/helpers/careerEnum';
import { CharacterType } from '../../src/common/characterType';
import { Stereotype } from '../../src/common/construct';

const makeCharacter = (overrides: any = {}) =>
  ({
    type: CharacterType.Starfleet,
    stereotype: Stereotype.MainCharacter,
    version: 1,
    ...overrides,
  }) as any;

describe('CareersHelper', () => {
  test('singleton returns same instance', () => {
    expect(CareersHelper.instance).toBe(CareersHelper.instance);
  });

  test('getCareers returns Starfleet careers for 1e main character', () => {
    const careers = CareersHelper.instance.getCareers(makeCharacter());
    expect(careers.map((c) => c.id)).toEqual([
      Career.Young,
      Career.Experienced,
      Career.Veteran,
    ]);
    expect(careers[0].localizedName).toBe('CareerType.core.young.name');
    expect(careers[0].localizedDescription).toBe(
      'CareerType.core.young.description',
    );
    expect(careers[0].localizedValueDescription).toBe(
      'CareerType.core.young.valueInstruction',
    );
    expect(careers[0].talent?.name).toBe('Untapped Potential');
    expect(careers[1].talent).toBeUndefined();
    expect(careers[2].talent?.name).toBe('Veteran');
  });

  test('getCareers returns Klingon careers for Klingon warrior type', () => {
    const careers = CareersHelper.instance.getCareers(
      makeCharacter({ type: CharacterType.KlingonWarrior }),
    );
    expect(careers[0].localizedName).toBe('CareerType.klingon.young.name');
    expect(careers[2].localizedName).toBe('CareerType.klingon.veteran.name');
  });

  test('getCareers returns civilian careers for civilian/allied types', () => {
    const civilian = CareersHelper.instance.getCareers(
      makeCharacter({ type: CharacterType.Civilian }),
    );
    const allied = CareersHelper.instance.getCareers(
      makeCharacter({ type: CharacterType.AlliedMilitary }),
    );
    expect(civilian[0].localizedName).toBe('CareerType.civilian.young.name');
    expect(allied[0].localizedName).toBe('CareerType.civilian.young.name');
  });

  test('getCareers returns solo career lengths for solo or version > 1', () => {
    const solo = CareersHelper.instance.getCareers(
      makeCharacter({ stereotype: Stereotype.SoloCharacter }),
    );
    const v2 = CareersHelper.instance.getCareers(makeCharacter({ version: 2 }));
    expect(solo.map((c) => c.id)).toEqual([
      Career.Young,
      Career.Experienced,
      Career.Veteran,
    ]);
    expect(solo[0].localizedName).toBe('CareerType.solo.young.name');
    expect(v2[1].localizedName).toBe('CareerType.solo.experienced.name');
  });

  test('getCareer/getSoloCareerLength resolve by id', () => {
    expect(
      CareersHelper.instance.getCareer(Career.Veteran, makeCharacter())
        ?.localizedName,
    ).toBe('CareerType.core.veteran.name');
    expect(
      CareersHelper.instance.getCareer(
        Career.Young,
        makeCharacter({ stereotype: Stereotype.SoloCharacter }),
      )?.localizedName,
    ).toBe('CareerType.solo.young.name');
    expect(
      CareersHelper.instance.getSoloCareerLength(Career.Experienced)
        ?.localizedName,
    ).toBe('CareerType.solo.experienced.name');
    expect(CareersHelper.instance.getSoloCareerLengths().length).toBe(3);
  });

  test('getCareerByType uses solo for solo/version>1 and civilian base otherwise', () => {
    expect(
      CareersHelper.instance.getCareerByType(
        Career.Young,
        Stereotype.SoloCharacter,
        1,
      )?.localizedName,
    ).toBe('CareerType.solo.young.name');
    expect(
      CareersHelper.instance.getCareerByType(
        Career.Young,
        Stereotype.MainCharacter,
        2,
      )?.localizedName,
    ).toBe('CareerType.solo.young.name');
    expect(
      CareersHelper.instance.getCareerByType(
        Career.Young,
        Stereotype.MainCharacter,
        1,
      )?.localizedName,
    ).toBe('CareerType.civilian.young.name');
  });

  test('getCareerByTypeName resolves names and returns undefined for unknown', () => {
    expect(
      CareersHelper.instance.getCareerByTypeName(
        'Young',
        CharacterType.Starfleet,
        1,
      )?.localizedName,
    ).toBe('CareerType.core.young.name');
    expect(
      CareersHelper.instance.getCareerByTypeName(
        'Veteran',
        CharacterType.Civilian,
        2,
      )?.localizedName,
    ).toBe('CareerType.solo.veteran.name');
    expect(
      CareersHelper.instance.getCareerByTypeName(
        'Nope',
        CharacterType.Starfleet,
        1,
      ),
    ).toBeUndefined();
  });
});
