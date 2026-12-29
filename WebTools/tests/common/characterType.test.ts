import { describe, expect, jest, test } from '@jest/globals';
import { Source } from '../../src/helpers/sources';

const localizedNamesByKey: { [key: string]: string } = {
  'CharacterType.name.starfleet': 'Zeta Starfleet',
  'CharacterType.name.federation': 'Federation',
  'CharacterType.name.klingonWarrior': 'Klingon Warrior',
  'CharacterType.name.alliedMilitary': 'Beta Allied Military',
  'CharacterType.name.ambassadorDiplomat': 'Alpha Ambassador',
  'CharacterType.name.civilian': 'Gamma Civilian',
  'CharacterType.name.cadet': 'Cadet',
  'CharacterType.name.child': 'Child',
  'CharacterType.name.romulan': 'Romulan',
  'CharacterType.name.cardassian': 'Cardassian',
  'CharacterType.name.ferengi': 'Ferengi',
  'CharacterType.name.orion': 'Orion',
  'CharacterType.name.tribble': 'Tribble',
  'CharacterType.name.creature': 'Creature',
  'CharacterType.name.other': 'Other',
};

jest.mock('i18next', () => ({
  __esModule: true,
  default: { t: (key: string) => localizedNamesByKey[key] ?? key },
  t: (key: string) => localizedNamesByKey[key] ?? key,
}));

import {
  CharacterType,
  CharacterTypeModel,
} from '../../src/common/characterType';

const typesFor = (models: CharacterTypeModel[]) => models.map((m) => m.type);

describe('CharacterTypeModel', () => {
  test('localizedName maps each enum value to its translation key', () => {
    for (const model of CharacterTypeModel.getAllTypes()) {
      const enumName = CharacterType[model.type];
      const key = `CharacterType.name.${enumName.charAt(0).toLowerCase()}${enumName.substring(1)}`;
      expect(model.localizedName).toBe(localizedNamesByKey[key]);
      expect(model.localizedName).not.toBe(key);
    }
  });

  test('getAllTypes and getByType cover every defined character type', () => {
    const allTypes = CharacterTypeModel.getAllTypes();
    expect(allTypes).toHaveLength(15);
    expect(typesFor(allTypes)).toEqual([
      CharacterType.Starfleet,
      CharacterType.Federation,
      CharacterType.KlingonWarrior,
      CharacterType.AlliedMilitary,
      CharacterType.AmbassadorDiplomat,
      CharacterType.Civilian,
      CharacterType.Cadet,
      CharacterType.Child,
      CharacterType.Romulan,
      CharacterType.Cardassian,
      CharacterType.Ferengi,
      CharacterType.Orion,
      CharacterType.Tribble,
      CharacterType.Creature,
      CharacterType.Other,
    ]);
    expect(
      CharacterTypeModel.getByType(CharacterType.KlingonWarrior)?.name,
    ).toBe('Klingon Defense Force');
    expect(CharacterTypeModel.getByType(999 as CharacterType)).toBeUndefined();
  });

  test('getCharacterTypesForCharacter gates Klingon Warrior on Klingon Core', () => {
    const withoutKlingonCore = typesFor(
      CharacterTypeModel.getCharacterTypesForCharacter([]),
    );
    expect(withoutKlingonCore).not.toContain(CharacterType.KlingonWarrior);

    const withKlingonCore = typesFor(
      CharacterTypeModel.getCharacterTypesForCharacter([Source.KlingonCore]),
    );
    expect(withKlingonCore).toContain(CharacterType.KlingonWarrior);
  });

  test('getCharacterTypesForCharacter always includes Starfleet and excludes faction and creature types', () => {
    const sources = [
      Source.Core,
      Source.Core2ndEdition,
      Source.PlayersGuide,
      Source.KlingonCore,
      Source.DS9,
    ];
    const types = typesFor(
      CharacterTypeModel.getCharacterTypesForCharacter(sources),
    );
    expect(types).toContain(CharacterType.Starfleet);
    expect(types).not.toContain(CharacterType.Romulan);
    expect(types).not.toContain(CharacterType.Cardassian);
    expect(types).not.toContain(CharacterType.Ferengi);
    expect(types).not.toContain(CharacterType.Orion);
    expect(types).not.toContain(CharacterType.Creature);
    expect(types).not.toContain(CharacterType.Tribble);
    expect(types).not.toContain(CharacterType.Federation);
    expect(types).not.toContain(CharacterType.Other);
  });

  test('getCharacterTypesForCharacter gates Allied Military, Cadet, and Child on Players Guide', () => {
    const withoutPlayersGuide = typesFor(
      CharacterTypeModel.getCharacterTypesForCharacter([Source.Core]),
    );
    expect(withoutPlayersGuide).not.toContain(CharacterType.AlliedMilitary);
    expect(withoutPlayersGuide).not.toContain(CharacterType.Cadet);
    expect(withoutPlayersGuide).not.toContain(CharacterType.Child);

    const withPlayersGuide = typesFor(
      CharacterTypeModel.getCharacterTypesForCharacter([
        Source.Core,
        Source.PlayersGuide,
      ]),
    );
    expect(withPlayersGuide).toContain(CharacterType.AlliedMilitary);
    expect(withPlayersGuide).toContain(CharacterType.Cadet);
    expect(withPlayersGuide).toContain(CharacterType.Child);
  });

  test('getCharacterTypesForCharacter includes Civilian and Ambassador / Diplomat through source index checks', () => {
    const sourceLists = [
      [],
      [Source.PlayersGuide],
      [Source.Core2ndEdition],
      [Source.Core, Source.PlayersGuide],
      [Source.Core, Source.Core2ndEdition],
    ];
    for (const sources of sourceLists) {
      const types = typesFor(
        CharacterTypeModel.getCharacterTypesForCharacter(sources),
      );
      expect(types).toContain(CharacterType.Civilian);
      expect(types).toContain(CharacterType.AmbassadorDiplomat);
    }
  });

  test('getCharacterTypeByTypeName returns the matching model or undefined', () => {
    expect(
      CharacterTypeModel.getCharacterTypeByTypeName('AmbassadorDiplomat')?.type,
    ).toBe(CharacterType.AmbassadorDiplomat);
    expect(
      CharacterTypeModel.getCharacterTypeByTypeName('Starfleet')?.localizedName,
    ).toBe('Zeta Starfleet');
    expect(
      CharacterTypeModel.getCharacterTypeByTypeName('UnknownType'),
    ).toBeUndefined();
  });

  test('getSupportingCharacterTypes excludes Tribble, Federation, and Other', () => {
    const types = typesFor(CharacterTypeModel.getSupportingCharacterTypes());
    expect(types).toHaveLength(12);
    expect(types).not.toContain(CharacterType.Tribble);
    expect(types).not.toContain(CharacterType.Federation);
    expect(types).not.toContain(CharacterType.Other);
    expect(types).toContain(CharacterType.KlingonWarrior);
  });

  test('getNpcTypes ignores sources and excludes four non-NPC types', () => {
    const expected = [
      CharacterType.Starfleet,
      CharacterType.KlingonWarrior,
      CharacterType.Civilian,
      CharacterType.Cadet,
      CharacterType.Child,
      CharacterType.Romulan,
      CharacterType.Cardassian,
      CharacterType.Ferengi,
      CharacterType.Orion,
      CharacterType.Creature,
      CharacterType.Other,
    ];
    expect(typesFor(CharacterTypeModel.getNpcTypes([]))).toEqual(expected);
    expect(
      typesFor(CharacterTypeModel.getNpcTypes([Source.KlingonCore])),
    ).toEqual(expected);
  });

  test('getSoloCharacterTypes sorts four types by localized name', () => {
    const types = typesFor(CharacterTypeModel.getSoloCharacterTypes());
    expect(types).toEqual([
      CharacterType.AmbassadorDiplomat,
      CharacterType.AlliedMilitary,
      CharacterType.Civilian,
      CharacterType.Starfleet,
    ]);
  });

  test('getStarshipTypes ignores version and returns the seven starship-capable types', () => {
    const expected = [
      CharacterType.Starfleet,
      CharacterType.KlingonWarrior,
      CharacterType.Civilian,
      CharacterType.Romulan,
      CharacterType.Cardassian,
      CharacterType.Ferengi,
      CharacterType.Orion,
    ];
    expect(typesFor(CharacterTypeModel.getStarshipTypes(1))).toEqual(expected);
    expect(typesFor(CharacterTypeModel.getStarshipTypes(2))).toEqual(expected);
  });
});
