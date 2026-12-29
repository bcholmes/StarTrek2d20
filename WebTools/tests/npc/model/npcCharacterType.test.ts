import { describe, expect, jest, test } from '@jest/globals';
import { Era } from '../../../src/helpers/erasEnum';
import { Source } from '../../../src/helpers/sources';

jest.mock('i18next', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
  t: (key: string) => key,
}));

const mockState = {
  context: {
    era: Era.NextGeneration,
    sources: [] as Source[],
  },
};

jest.mock('../../../src/state/store', () => ({
  store: {
    getState: jest.fn(() => mockState),
    dispatch: jest.fn(),
  },
}));

import {
  NpcCharacterType,
  NpcCharacterTypeModel,
  NpcCharacterTypes,
} from '../../../src/npc/model/npcCharacterType';

describe('NpcCharacterTypeModel', () => {
  test('localizedName maps known types to i18n keys', () => {
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Starfleet, 'x').localizedName,
    ).toBe('CharacterType.name.starfleet');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.KlingonDefenseForces, 'x')
        .localizedName,
    ).toBe('AlliedMilitaryType.name.klingonDefenceForce');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.RomulanEmpire, 'x')
        .localizedName,
    ).toBe('AlliedMilitaryType.name.romulanStarEmpire');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Cardassian, 'x').localizedName,
    ).toBe('AlliedMilitaryType.name.cardassianUnion');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Civilian, 'x').localizedName,
    ).toBe('CharacterType.name.civilian');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Dominion, 'x').localizedName,
    ).toBe('AlliedMilitaryType.name.dominion');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Ferengi, 'x').localizedName,
    ).toBe('Species.ferengi.name');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.MinorPolity, 'x')
        .localizedName,
    ).toBe('NpcCharacterType.minorPolity');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.RogueRuffianMercenary, 'x')
        .localizedName,
    ).toBe('NpcCharacterType.rogueRuffianMercenary');
    expect(
      new NpcCharacterTypeModel(NpcCharacterType.Borg, 'x').localizedName,
    ).toBe('Species.borg.name');
  });

  test('localizedName falls back to name for unknown type', () => {
    expect(
      new NpcCharacterTypeModel(999 as NpcCharacterType, 'Other').localizedName,
    ).toBe('Other');
  });
});

describe('NpcCharacterTypes', () => {
  test('includes always-available types', () => {
    mockState.context.era = Era.Enterprise;
    mockState.context.sources = [];
    const types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).toContain(NpcCharacterType.Starfleet);
    expect(types).toContain(NpcCharacterType.RomulanEmpire);
    expect(types).toContain(NpcCharacterType.Civilian);
    expect(types).toContain(NpcCharacterType.RogueRuffianMercenary);
  });

  test('filters source/era-gated types', () => {
    mockState.context.era = Era.Enterprise;
    mockState.context.sources = [];
    let types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).not.toContain(NpcCharacterType.KlingonDefenseForces);
    expect(types).not.toContain(NpcCharacterType.Cardassian);
    expect(types).not.toContain(NpcCharacterType.Ferengi);
    expect(types).not.toContain(NpcCharacterType.Borg);
    expect(types).not.toContain(NpcCharacterType.Dominion);
    expect(types).not.toContain(NpcCharacterType.MinorPolity);

    mockState.context.sources = [Source.KlingonCore];
    types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).toContain(NpcCharacterType.KlingonDefenseForces);

    mockState.context.era = Era.NextGeneration;
    mockState.context.sources = [Source.DS9];
    types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).toContain(NpcCharacterType.Cardassian);
    expect(types).toContain(NpcCharacterType.Ferengi);

    mockState.context.sources = [Source.AlliesAndAdversaries];
    types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).toContain(NpcCharacterType.Borg);
    expect(types).toContain(NpcCharacterType.Dominion);

    mockState.context.sources = [Source.AlphaQuadrant];
    types = NpcCharacterTypes.instance.types.map((t) => t.type);
    expect(types).toContain(NpcCharacterType.MinorPolity);
  });

  test('getType returns matching type or null when filtered out', () => {
    mockState.context.era = Era.Enterprise;
    mockState.context.sources = [];
    expect(
      NpcCharacterTypes.instance.getType(NpcCharacterType.Starfleet)?.type,
    ).toBe(NpcCharacterType.Starfleet);
    expect(
      NpcCharacterTypes.instance.getType(NpcCharacterType.Borg),
    ).toBeNull();
  });
});
