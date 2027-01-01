import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import '../../../src/helpers/species';
import { store } from '../../../src/state/store';
import { NpcGenerator } from '../../../src/npc/model/npcGenerator';
import {
  SpecializationModel,
  Specializations,
  Specialty,
} from '../../../src/npc/model/specializations';
import { NpcType, NpcTypes } from '../../../src/npc/model/npcType';
import { NpcCharacterType } from '../../../src/npc/model/npcCharacterType';
import {
  AlliedMilitaryDetails,
  Character,
  CharacterRank,
  GovernmentDetails,
  NpcGenerationStep,
  SpeciesStep,
} from '../../../src/common/character';
import { CharacterType } from '../../../src/common/characterType';
import { Specialization } from '../../../src/common/specializationEnum';
import { SelectedTalent } from '../../../src/common/selectedTalent';
import { SpecialWeapon } from '../../../src/common/specialWeapon';
import { Value } from '../../../src/common/value';
import { D20 } from '../../../src/common/die';
import { SpeciesHelper } from '../../../src/helpers/species';
import type { SpeciesModel } from '../../../src/helpers/speciesModel';
import { Species } from '../../../src/helpers/speciesEnum';
import { Source } from '../../../src/helpers/sources';
import { Era } from '../../../src/helpers/erasEnum';
import { Career } from '../../../src/helpers/careerEnum';
import { Track } from '../../../src/helpers/trackEnum';
import { Rank, RanksHelper } from '../../../src/helpers/ranks';
import { Attribute, AttributesHelper } from '../../../src/helpers/attributes';
import { Department, DepartmentsHelper } from '../../../src/helpers/department';
import { AgeHelper } from '../../../src/helpers/age';
import {
  TALENT_NAME_AUGMENTED_ABILITY,
  TALENT_NAME_BOLD,
  TALENT_NAME_CAUTIOUS,
  TALENT_NAME_COLLABORATION,
  TALENT_NAME_WARRIORS_SPIRIT,
  TalentsHelper,
} from '../../../src/helpers/talents';
import { TalentModel } from '../../../src/helpers/talentModel';
import {
  TalentCategorization,
  TalentCategory,
} from '../../../src/helpers/talentCategory';
import { borgSpeciesDesignations } from '../../../src/npc/model/borgSpeciesDesignations';
import { NameGenerator } from '../../../src/npc/nameGenerator';

jest.setTimeout(30000);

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

jest.mock('../../../src/state/store', () => {
  const context = {
    sources: [1],
    era: 2,
    allowCrossSpeciesTalents: false,
    allowEsotericTalents: false,
  };
  return {
    store: {
      getState: () => ({ context, table: { collections: [] } }),
      dispatch: () => undefined,
    },
  };
});

const mockContext = (store.getState() as any).context;
const originalFetch = globalThis.fetch;

function useSeededRandom(seed = 12345, queue: number[] = []) {
  let a = seed >>> 0;
  const rng = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return jest.spyOn(Math, 'random').mockImplementation(() => {
    if (queue.length > 0) {
      return queue.shift();
    }
    return rng();
  });
}

function getSpeciesModel(id: Species): SpeciesModel {
  const model = SpeciesHelper.getSpeciesByType(id);
  if (model == null) {
    throw new Error('Missing species model for ' + id);
  }
  return model;
}

function getSpec(id: Specialization): SpecializationModel {
  const spec = Specializations.instance.specializations.filter(
    (s) => s.id === id,
  )[0];
  if (spec == null) {
    throw new Error('Missing specialization model for ' + id);
  }
  return spec;
}

function makeSpec(
  overrides: Partial<SpecializationModel> = {},
): SpecializationModel {
  return Object.assign(
    new SpecializationModel(
      Specialization.Captain,
      NpcCharacterType.Starfleet,
      'Test Captain',
      [Attribute.Presence, Attribute.Control],
      Department.Command,
      ['Starship Command', 'Tactics'],
      ['Diplomacy', 'Negotiation'],
      ['Duty to crew', new Value('Explore strange worlds', 'Curiosity')],
      0.5,
    ),
    overrides,
  );
}

function makeTalent(
  name: string,
  category: TalentCategorization = new TalentCategorization(
    TalentCategory.General,
  ),
  maxRank = 1,
  specialRule: boolean | ((version: number) => boolean) = false,
): TalentModel {
  return new TalentModel(name, '', [], maxRank, category, specialRule);
}

function newNpc(
  speciesId: Species = Species.Human,
  npcType: NpcType = NpcType.Notable,
  version: 1 | 2 = 2,
): Character {
  const character = Character.createNpcCharacter(
    mockContext.era,
    version,
    npcType,
  );
  character.speciesStep = new SpeciesStep(speciesId);
  const step = character.npcGenerationStep;
  step.talents = [];
  step.focuses = [];
  step.values = [];
  step.attributes = [0, 0, 0, 0, 0, 0];
  return character;
}

function speciesWithTalents(
  names: string[],
  id: Species = Species.Human,
): SpeciesModel {
  return {
    id,
    talents: names.map((name) => ({ name })),
  } as unknown as SpeciesModel;
}

function isolateCreateNpcSubroutines(valuesResult: string[] = []) {
  jest.spyOn(NpcGenerator, 'assignTalents').mockImplementation(() => undefined);
  jest.spyOn(NpcGenerator, 'assignFocuses').mockImplementation(() => undefined);
  jest.spyOn(NpcGenerator, 'assignValues').mockReturnValue(valuesResult);
  jest.spyOn(NpcGenerator, 'assignRank').mockImplementation(() => undefined);
}

function mockDescriptionSuccess(description = 'Generated bio') {
  return jest
    .spyOn(NpcGenerator as any, 'generateCharacterDescription')
    .mockResolvedValue(description);
}

function mockFetchResponse(status: number, jsonBody?: any) {
  const json = jest.fn<() => Promise<any>>().mockResolvedValue(jsonBody);
  const fetchMock = jest
    .fn<(...args: any[]) => Promise<Response>>()
    .mockResolvedValue({ status, json } as unknown as Response);
  globalThis.fetch = fetchMock as any;
  return { fetchMock, json };
}

function lastFetchBody(fetchMock: any): any {
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  return JSON.parse(new TextDecoder().decode(init.body as Uint8Array));
}

afterEach(() => {
  jest.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

beforeEach(() => {
  mockContext.sources = [Source.Core2ndEdition];
  mockContext.era = Era.NextGeneration;
  mockContext.allowCrossSpeciesTalents = false;
  mockContext.allowEsotericTalents = false;
  globalThis.fetch = originalFetch;
  useSeededRandom(12345);
});

describe('NpcGenerator.createNpc', () => {
  test('generates a 2e Starfleet NPC end to end with a fetched description', async () => {
    const { fetchMock } = mockFetchResponse(200, {
      description: 'Generated captain bio',
    });
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue([
        makeTalent('General Pool Talent'),
        makeTalent(
          'Department Pool Talent',
          new TalentCategorization(
            TalentCategory.Department,
            Department.Command,
          ),
        ),
      ]);

    const spec = getSpec(Specialization.Captain);
    const character = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      spec,
      Era.NextGeneration,
      true,
    );

    expect(character.version).toBe(2);
    expect(character.type).toBe(CharacterType.Starfleet);
    expect(character.name).toEqual(expect.any(String));
    expect(character.name.length).toBeGreaterThan(0);
    expect(character.pronouns).toEqual(expect.any(String));
    expect(character.description).toBe('Generated captain bio');
    expect(character.rank).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = lastFetchBody(fetchMock);
    expect(body.name).toBe(character.name);
    expect(body.rank).toBe(character.rank.name);
    expect(body.npcType).toBe('Notable');
    expect(body.specialization).toBe('Captain');
    expect(Array.isArray(body.aspects)).toBe(true);
    expect(body.aspects.length).toBeGreaterThan(0);
  });

  test('uses version 1 when Core2ndEdition source is absent and skips species ability assignment', async () => {
    mockContext.sources = [Source.Core];
    isolateCreateNpcSubroutines();
    const character = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec(),
      Era.NextGeneration,
      false,
    );

    expect(character.version).toBe(1);
    expect(character.speciesStep.ability).toBeUndefined();
  });

  test('falls back to random specialization when specialization is null', async () => {
    isolateCreateNpcSubroutines();
    const specA = makeSpec({
      id: Specialization.MedicalDoctor,
      name: 'First Picked Spec',
    });
    const specB = makeSpec({
      id: Specialization.Engineer,
      name: 'Second Spec',
    });
    const getSpecsSpy = jest
      .spyOn(Specializations.instance, 'getSpecializations')
      .mockReturnValue([specA, specB]);
    useSeededRandom(99, [0]);

    const character = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      null,
      Era.NextGeneration,
      false,
    );

    expect(getSpecsSpy).toHaveBeenCalledWith(NpcCharacterType.Starfleet);
    expect(character.jobAssignment).toBe('First Picked Spec');
    expect(character.npcGenerationStep.specialization).toBe(
      Specialization.MedicalDoctor,
    );
  });

  test('CyberneticallyEnhanced uses a generated original species for name lookup and stores it', async () => {
    isolateCreateNpcSubroutines();
    jest
      .spyOn(SpeciesHelper, 'generateSpecies')
      .mockReturnValue(Species.Vulcan);
    const createNameSpy = jest
      .spyOn(NameGenerator.instance, 'createName')
      .mockReturnValue({
        name: 'Cyber Name',
        pronouns: 'they/them',
        nameOrigin: 'Borg Homeworld',
      });

    const character = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.CyberneticallyEnhanced),
      makeSpec({ type: NpcCharacterType.Civilian }),
      Era.NextGeneration,
      false,
    );

    expect(character.speciesStep.originalSpecies).toBe(Species.Vulcan);
    expect(character.speciesStep.species).toBe(Species.CyberneticallyEnhanced);
    expect(character.name).toBe('Cyber Name');
    expect(createNameSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: Species.Vulcan }),
      undefined,
    );
  });

  describe('Borg species original species and naming', () => {
    test('delta quadrant branch rejects LiberatedBorg and accepts next candidate', async () => {
      isolateCreateNpcSubroutines();
      const createNameSpy = jest.spyOn(NameGenerator.instance, 'createName');
      jest
        .spyOn(D20, 'roll')
        .mockReturnValueOnce(5)
        .mockReturnValueOnce(5)
        .mockReturnValue(20);
      const deltaSpy = jest
        .spyOn(SpeciesHelper, 'generateFromDeltaQuadrantTable')
        .mockReturnValueOnce(Species.LiberatedBorg)
        .mockReturnValueOnce(Species.Talaxian);

      const character = await NpcGenerator.createNpc(
        NpcType.Minor,
        NpcCharacterType.Borg,
        getSpeciesModel(Species.Borg),
        getSpec(Specialization.BorgAdjunctDrone),
        Era.NextGeneration,
        false,
      );

      expect(deltaSpy).toHaveBeenCalledTimes(2);
      expect(character.speciesStep.originalSpecies).toBe(Species.Talaxian);
      expect(character.speciesStep.species).toBe(Species.Borg);
      expect(character.name).toMatch(/^\d+ of \d+$/);
      expect(character.pronouns).toBe('They/Them');
      expect(createNameSpy).not.toHaveBeenCalled();
      expect(character.rank).toBeUndefined();
      expect(character.npcGenerationStep.talents.length).toBe(9);
      expect(character.npcGenerationStep.talents[8].talent).toBe(
        'Interlink Node (Special Rule)',
      );
    });

    test('11-15 roll branch rejects Borg and LiberatedBorg then accepts another species', async () => {
      isolateCreateNpcSubroutines();
      jest.spyOn(D20, 'roll').mockReturnValue(12);
      const speciesSpy = jest
        .spyOn(SpeciesHelper, 'generateSpecies')
        .mockReturnValueOnce(Species.Borg)
        .mockReturnValueOnce(Species.LiberatedBorg)
        .mockReturnValue(Species.Vulcan);

      const character = await NpcGenerator.createNpc(
        NpcType.Minor,
        NpcCharacterType.Borg,
        getSpeciesModel(Species.Borg),
        getSpec(Specialization.BorgAdjunctDrone),
        Era.NextGeneration,
        false,
      );

      expect(speciesSpy).toHaveBeenCalledTimes(3);
      expect(character.speciesStep.originalSpecies).toBe(Species.Vulcan);
      expect(character.name).toMatch(/^\d+ of \d+$/);
      expect(character.pronouns).toBe('They/Them');
    });

    test('custom species branch ignores designated species numbers and picks an unknown designation', async () => {
      isolateCreateNpcSubroutines();
      jest.spyOn(D20, 'roll').mockReturnValue(20);
      const designations = borgSpeciesDesignations as Record<number, unknown>;
      const knownKey = Number(Object.keys(designations)[0]);
      let unknownKey = 1;
      while (designations[unknownKey] != null) {
        unknownKey++;
      }
      useSeededRandom(77, [
        (knownKey - 0.5) / 10000,
        (unknownKey - 0.5) / 10000,
      ]);

      const character = await NpcGenerator.createNpc(
        NpcType.Minor,
        NpcCharacterType.Borg,
        getSpeciesModel(Species.Borg),
        getSpec(Specialization.BorgAdjunctDrone),
        Era.NextGeneration,
        false,
      );

      expect(character.speciesStep.originalSpecies).toBe(Species.Custom);
      expect(character.speciesStep.customSpeciesName).toBe(
        'Species ' + unknownKey,
      );
      expect(character.name).toMatch(/^\d+ of \d+$/);
      expect(character.pronouns).toBe('They/Them');
    });
  });

  test('picks 3 distinct species attributes when species has more than 3 attributes and retries duplicates', async () => {
    isolateCreateNpcSubroutines();
    useSeededRandom(42, [0, 0]);
    const allAttributes = AttributesHelper.getAllAttributes();

    const character = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec(),
      Era.NextGeneration,
      false,
    );

    const attributes = character.speciesStep.attributes;
    expect(attributes.length).toBe(3);
    expect(new Set(attributes).size).toBe(3);
    expect(attributes[0]).toBe(allAttributes[0]);
  });

  for (const klingonSpecies of [
    Species.KlingonQuchHa,
    Species.KlingonQuchHa_2E,
  ]) {
    test(
      'QuchHa species uses Klingon name species and keeps 3+ species attributes (id ' +
        klingonSpecies +
        ')',
      async () => {
        isolateCreateNpcSubroutines();
        const createNameSpy = jest
          .spyOn(NameGenerator.instance, 'createName')
          .mockReturnValue({
            name: 'QuchHa Name',
            pronouns: 'he/him',
            nameOrigin: 'Qo’noS',
          });
        const model = getSpeciesModel(klingonSpecies);

        const character = await NpcGenerator.createNpc(
          NpcType.Minor,
          NpcCharacterType.KlingonDefenseForces,
          model,
          makeSpec({ type: NpcCharacterType.KlingonDefenseForces }),
          Era.NextGeneration,
          false,
        );

        expect(character.speciesStep.attributes.length).toBeGreaterThanOrEqual(
          3,
        );
        expect(createNameSpy).toHaveBeenCalledWith(
          expect.objectContaining({ id: Species.Klingon }),
          undefined,
        );
      },
    );
  }

  const genderCases: [
    Specialization,
    'Male' | 'Female' | 'Unisex' | undefined,
    NpcCharacterType,
  ][] = [
    [Specialization.TalarianOfficer, 'Male', NpcCharacterType.MinorPolity],
    [Specialization.TalarianWarrior, 'Male', NpcCharacterType.MinorPolity],
    [Specialization.QowatMilat, 'Female', NpcCharacterType.RomulanEmpire],
    [Specialization.Captain, undefined, NpcCharacterType.Starfleet],
  ];
  for (const [specId, expectedGender, charType] of genderCases) {
    test(
      'passes gender ' +
        expectedGender +
        ' to name generator for specialization ' +
        Specialization[specId],
      async () => {
        isolateCreateNpcSubroutines();
        const createNameSpy = jest
          .spyOn(NameGenerator.instance, 'createName')
          .mockReturnValue({
            name: 'Gender Name',
            pronouns: 'he/him',
            nameOrigin: 'Origin',
          });

        const character = await NpcGenerator.createNpc(
          NpcType.Minor,
          charType,
          getSpeciesModel(Species.Human),
          makeSpec({ id: specId, type: charType }),
          Era.NextGeneration,
          false,
        );

        expect(createNameSpy).toHaveBeenCalledWith(
          expect.anything(),
          expectedGender,
        );
        expect(character.pronouns).toBe('he/him');
        expect(character.rank).toBeUndefined();
      },
    );
  }

  const jemHadarCases: [Specialization, string][] = [
    [Specialization.JemHadarGuard, 'He/Him'],
    [Specialization.JemHadarWarrior, 'He/Him'],
    [Specialization.JemHadarFirst, 'He/Him'],
    [Specialization.Captain, 'they/them'],
  ];
  for (const [specId, expectedPronouns] of jemHadarCases) {
    test(
      'pronouns override for specialization ' +
        Specialization[specId] +
        ' is ' +
        expectedPronouns,
      async () => {
        isolateCreateNpcSubroutines();
        jest.spyOn(NameGenerator.instance, 'createName').mockReturnValue({
          name: 'Pronoun Name',
          pronouns: 'they/them',
          nameOrigin: 'Origin',
        });

        const character = await NpcGenerator.createNpc(
          NpcType.Minor,
          NpcCharacterType.Dominion,
          getSpeciesModel(Species.Human),
          makeSpec({ id: specId, type: NpcCharacterType.Dominion }),
          Era.NextGeneration,
          false,
        );

        expect(character.pronouns).toBe(expectedPronouns);
      },
    );
  }

  test('Admiral specialization always selects Veteran career and adds long-serving aspect', async () => {
    jest
      .spyOn(NpcGenerator, 'assignTalents')
      .mockImplementation(() => undefined);
    jest
      .spyOn(NpcGenerator, 'assignFocuses')
      .mockImplementation(() => undefined);
    jest.spyOn(NpcGenerator, 'assignValues').mockReturnValue([]);
    jest.spyOn(NpcGenerator, 'assignRank').mockImplementation(() => undefined);
    const descSpy = mockDescriptionSuccess('Admiral bio');

    const character = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec({ id: Specialization.Admiral, officerProbability: 1 }),
      Era.NextGeneration,
      true,
    );

    expect(character.careerStep.career).toBe(Career.Veteran);
    expect(character.npcGenerationStep.enlisted).toBe(false);
    expect(character.description).toBe('Admiral bio');
    expect(descSpy).toHaveBeenCalledTimes(1);
    const aspects = descSpy.mock.calls[0][3] as string[];
    expect(aspects).toContain('long-serving and older');
    expect(aspects.length).toBeGreaterThan(1);
  });

  test('officerProbability of 0 marks NPC as enlisted and adds personality aspect when values add none', async () => {
    jest
      .spyOn(NpcGenerator, 'assignTalents')
      .mockImplementation(() => undefined);
    jest
      .spyOn(NpcGenerator, 'assignFocuses')
      .mockImplementation(() => undefined);
    jest.spyOn(NpcGenerator, 'assignValues').mockReturnValue([]);
    jest.spyOn(NpcGenerator, 'assignRank').mockImplementation(() => undefined);
    mockDescriptionSuccess('Enlisted bio');

    const records: {
      career: Career;
      enlisted: boolean;
      aspects: string[];
    }[] = [];
    jest
      .spyOn(NpcGenerator as any, 'generateCharacterDescription')
      .mockImplementation((...args: any[]) => {
        const character = args[0] as Character;
        records.push({
          career: character.careerStep.career,
          enlisted: character.npcGenerationStep.enlisted,
          aspects: args[3] as string[],
        });
        return Promise.resolve('bio');
      });

    for (let seed = 1; seed <= 40; seed++) {
      useSeededRandom(seed);
      await NpcGenerator.createNpc(
        NpcType.Notable,
        NpcCharacterType.Starfleet,
        getSpeciesModel(Species.Human),
        makeSpec({ officerProbability: 0 }),
        Era.NextGeneration,
        true,
      );
    }

    expect(records.every((r) => r.enlisted)).toBe(true);
    const veteran = records.find((r) => r.career === Career.Veteran);
    const experienced = records.find((r) => r.career === Career.Experienced);
    expect(veteran).toBeDefined();
    expect(experienced).toBeDefined();
    expect(veteran.aspects.length).toBe(2);
    expect(veteran.aspects[0]).toBe('long-serving and older');
    expect(typeof veteran.aspects[1]).toBe('string');
    expect(veteran.aspects[1].length).toBeGreaterThan(0);
    expect(experienced.aspects.length).toBe(1);
    expect(typeof experienced.aspects[0]).toBe('string');
    expect(experienced.aspects[0].length).toBeGreaterThan(0);
  });

  test('adds youthful aspect for a Young career NPC and skips career aspects for Child', async () => {
    jest
      .spyOn(NpcGenerator, 'assignTalents')
      .mockImplementation(() => undefined);
    jest
      .spyOn(NpcGenerator, 'assignFocuses')
      .mockImplementation(() => undefined);
    jest.spyOn(NpcGenerator, 'assignRank').mockImplementation(() => undefined);
    jest.spyOn(NpcGenerator, 'assignValues').mockReturnValue(['value aspect']);

    const records: { career: Career; aspects: string[] }[] = [];
    jest
      .spyOn(NpcGenerator as any, 'generateCharacterDescription')
      .mockImplementation((...args: any[]) => {
        const character = args[0] as Character;
        records.push({ career: character.careerStep.career, aspects: args[3] });
        return Promise.resolve('bio');
      });

    for (let seed = 1; seed <= 40; seed++) {
      useSeededRandom(seed);
      await NpcGenerator.createNpc(
        NpcType.Notable,
        NpcCharacterType.Starfleet,
        getSpeciesModel(Species.Human),
        makeSpec({ id: Specialization.MedicalDoctor }),
        Era.NextGeneration,
        true,
      );
    }

    const youngRecord = records.find((r) => r.career === Career.Young);
    const experiencedRecord = records.find(
      (r) => r.career === Career.Experienced,
    );
    expect(youngRecord).toBeDefined();
    expect(experiencedRecord).toBeDefined();
    expect(youngRecord.aspects).toEqual(['youthful', 'value aspect']);
    expect(experiencedRecord.aspects).toEqual(['value aspect']);

    const descSpy = mockDescriptionSuccess('Child bio');
    const child = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Civilian,
      getSpeciesModel(Species.Human),
      makeSpec({ id: Specialization.Child, type: NpcCharacterType.Civilian }),
      Era.NextGeneration,
      true,
    );

    expect(child.type).toBe(CharacterType.Child);
    expect(child.age?.isChild).toBe(true);
    expect(child.description).toBe('Child bio');
    expect(descSpy.mock.calls[0][3]).toEqual(['value aspect']);
  });

  const seniorCareerSpecs: Specialization[] = [
    Specialization.FerengiDaiMon,
    Specialization.KlingonShipCaptain,
    Specialization.CardassianGul,
    Specialization.SonaCommandOfficer,
    Specialization.Captain,
    Specialization.StationCommander,
  ];
  for (const specId of seniorCareerSpecs) {
    test(
      'senior specialization ' +
        Specialization[specId] +
        ' gets Experienced or Veteran career',
      async () => {
        isolateCreateNpcSubroutines();
        const character = await NpcGenerator.createNpc(
          NpcType.Minor,
          NpcCharacterType.Starfleet,
          getSpeciesModel(Species.Human),
          makeSpec({ id: specId }),
          Era.NextGeneration,
          false,
        );

        expect([Career.Experienced, Career.Veteran]).toContain(
          character.careerStep.career,
        );
      },
    );
  }

  test('skips rank assignment for non-military civilian types', async () => {
    isolateCreateNpcSubroutines();
    const rankSpy = jest.spyOn(NpcGenerator, 'assignRank');
    await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Civilian,
      getSpeciesModel(Species.Human),
      makeSpec({ id: Specialization.FederationAmbassador }),
      Era.NextGeneration,
      false,
    );
    expect(rankSpy).not.toHaveBeenCalled();
  });

  test('skips rank assignment for VortaAdministrator even when character type is not civilian', async () => {
    isolateCreateNpcSubroutines();
    const rankSpy = jest.spyOn(NpcGenerator, 'assignRank');
    const character = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Dominion,
      getSpeciesModel(Species.Human),
      makeSpec({
        id: Specialization.VortaAdministrator,
        type: NpcCharacterType.Dominion,
      }),
      Era.NextGeneration,
      false,
    );
    expect(character.isCivilian()).toBe(false);
    expect(rankSpy).not.toHaveBeenCalled();
  });

  test('skips description generation for Minor NPCs and when includeDescription is false', async () => {
    isolateCreateNpcSubroutines();
    const descSpy = mockDescriptionSuccess();

    const minorCharacter = await NpcGenerator.createNpc(
      NpcType.Minor,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec(),
      Era.NextGeneration,
      true,
    );
    expect(descSpy).not.toHaveBeenCalled();
    expect(minorCharacter.description).toBeFalsy();

    const notableWithoutDescription = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec(),
      Era.NextGeneration,
      false,
    );
    expect(descSpy).not.toHaveBeenCalled();
    expect(notableWithoutDescription.description).toBeFalsy();
  });

  test('passes non-empty nameOrigin from createName through to description payload', async () => {
    isolateCreateNpcSubroutines();
    jest.spyOn(NameGenerator.instance, 'createName').mockReturnValue({
      name: 'Named NPC',
      pronouns: 'he/him',
      nameOrigin: 'Andorian Clan Name',
    });
    const { fetchMock } = mockFetchResponse(200, { description: 'Named bio' });

    const character = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Starfleet,
      getSpeciesModel(Species.Human),
      makeSpec(),
      Era.NextGeneration,
      true,
    );

    expect(character.description).toBe('Named bio');
    expect(lastFetchBody(fetchMock).nameOrigin).toBe('Andorian Clan Name');
  });

  test('Child NPC description includes child age extraDetail end to end', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'Child bio' });
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue([makeTalent('Child General Talent')]);

    const character = await NpcGenerator.createNpc(
      NpcType.Notable,
      NpcCharacterType.Civilian,
      getSpeciesModel(Species.Human),
      makeSpec({
        id: Specialization.Child,
        type: NpcCharacterType.Civilian,
        values: [
          'Value One',
          'Value Two',
          'Value Three',
          'Value Four',
          'Value Five',
        ],
        primaryFocuses: ['Play', 'Games', 'Learning'],
      }),
      Era.NextGeneration,
      true,
    );

    expect(character.description).toBe('Child bio');
    const body = lastFetchBody(fetchMock);
    expect(body.extraDetail).toBe(character.age.name);
  });
});

describe('NpcGenerator.generateCharacterDescription', () => {
  async function callDescription(
    character: Character,
    spec: SpecializationModel,
    nameOrigin: string = '',
    aspects: string[] = ['dutiful'],
  ) {
    return (NpcGenerator as any).generateCharacterDescription(
      character,
      spec,
      nameOrigin,
      aspects,
    );
  }

  test('posts expected JSON payload and returns description on status 200', async () => {
    const { fetchMock } = mockFetchResponse(200, {
      description: 'Server description',
    });
    const character = newNpc(Species.Human, NpcType.Notable);
    character.name = 'Jean-Luc Test';
    character.pronouns = 'he/him';
    character.rankValue = new CharacterRank('Captain', Rank.Captain);
    character.npcGenerationStep.focuses = ['Starship Command', 'Klingon Opera'];
    const spec = makeSpec({
      id: Specialization.Captain,
      type: NpcCharacterType.Starfleet,
      primaryFocuses: ['Starship Command', 'Tactics'],
    });

    const result = await callDescription(character, spec, 'European', [
      'dutiful',
      'inspiring',
    ]);

    expect(result).toBe('Server description');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/character_description',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.any(Uint8Array),
      }),
    );
    const body = lastFetchBody(fetchMock);
    expect(body).toEqual({
      name: 'Jean-Luc Test',
      species: getSpeciesModel(Species.Human).name,
      specialization: 'Captain',
      pronouns: 'he/him',
      npcCharacterType: 'Starfleet',
      rank: 'Captain',
      npcType: 'Notable',
      nameOrigin: 'European',
      aspects: ['dutiful', 'inspiring'],
      focuses: ['Starship Command'],
    });
  });

  test('handles missing rank, empty rank focus list, and undefined nameOrigin', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'No extras' });
    const character = newNpc(Species.Human, NpcType.Minor);
    character.npcGenerationStep.focuses = [];

    const result = await callDescription(character, makeSpec(), undefined, []);

    expect(result).toBe('No extras');
    const body = lastFetchBody(fetchMock);
    expect(body.rank).toBeUndefined();
    expect(body.npcType).toBe('Minor');
    expect(body.nameOrigin).toBeUndefined();
    expect(body.specialty).toBeUndefined();
    expect(body.focuses).toEqual([]);
  });

  test('CyberneticallyEnhanced includes originalSpecies when original species resolves', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'cyber bio' });
    const character = newNpc(Species.CyberneticallyEnhanced);
    character.speciesStep.originalSpecies = Species.Vulcan;

    await callDescription(character, makeSpec({ type: NpcCharacterType.Borg }));

    expect(lastFetchBody(fetchMock).originalSpecies).toBe(
      getSpeciesModel(Species.Vulcan).name,
    );
  });

  test('CyberneticallyEnhanced omits originalSpecies when original species is undefined', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'cyber bio' });
    const character = newNpc(Species.CyberneticallyEnhanced);
    character.speciesStep.originalSpecies = undefined;

    await callDescription(character, makeSpec());

    expect(lastFetchBody(fetchMock).originalSpecies).toBeUndefined();
  });

  for (const joined of [true, false]) {
    test(
      'Trill speciesDetails is ' +
        (joined ? 'Joined' : 'Unjoined') +
        ' based on Joined talent',
      async () => {
        const { fetchMock } = mockFetchResponse(200, {
          description: 'trill bio',
        });
        const character = newNpc(Species.Trill);
        if (joined) {
          character.npcGenerationStep.talents.push(
            new SelectedTalent('Joined'),
          );
        }

        await callDescription(character, makeSpec());

        expect(lastFetchBody(fetchMock).speciesDetails).toBe(
          joined ? 'Joined' : 'Unjoined',
        );
      },
    );
  }

  test('Child specialization with non-child age omits extraDetail', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'adult bio' });
    const character = newNpc(Species.Human);
    character.age = AgeHelper.getAdultAge();

    await callDescription(character, makeSpec({ id: Specialization.Child }));

    expect(lastFetchBody(fetchMock).extraDetail).toBeUndefined();
  });

  test('non-Child specialization on child age omits extraDetail', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'bio' });
    const character = newNpc(Species.Human);
    character.age = AgeHelper.getAllChildAges()[0];

    await callDescription(character, makeSpec({ id: Specialization.Captain }));

    expect(lastFetchBody(fetchMock).extraDetail).toBeUndefined();
  });

  test('Child specialization with missing age omits extraDetail', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'bio' });
    const character = newNpc(Species.Human);
    character.age = undefined;

    await callDescription(character, makeSpec({ id: Specialization.Child }));

    expect(lastFetchBody(fetchMock).extraDetail).toBeUndefined();
  });

  test('Specialty primaryFocuses sets specialty from first focus and filters focuses via Specialty.includes', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'sci bio' });
    const character = newNpc(Species.Human);
    character.npcGenerationStep.focuses = ['Mycology'];
    const spec = makeSpec({
      primaryFocuses: new Specialty({
        Botany: ['Botany', 'Mycology'],
        Physics: ['Quantum Physics'],
      }),
    });

    await callDescription(character, spec);

    const body = lastFetchBody(fetchMock);
    expect(body.specialty).toBe('Mycology');
    expect(body.focuses).toEqual(['Mycology']);
  });

  test('Specialty primaryFocuses without npcGenerationStep focuses omits specialty', async () => {
    const { fetchMock } = mockFetchResponse(200, { description: 'sci bio' });
    const character = newNpc(Species.Human);
    character.npcGenerationStep.focuses = [];
    const spec = makeSpec({
      primaryFocuses: new Specialty({ Botany: ['Botany'] }),
    });

    await callDescription(character, spec);

    expect(lastFetchBody(fetchMock).specialty).toBeUndefined();
  });

  test('returns undefined without parsing json when status is not 200', async () => {
    const { fetchMock, json } = mockFetchResponse(500, {
      description: 'should not be read',
    });
    const result = await callDescription(newNpc(), makeSpec());

    expect(result).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(json).not.toHaveBeenCalled();
  });

  test('returns undefined when json body has no description', async () => {
    mockFetchResponse(200, {});
    const result = await callDescription(newNpc(), makeSpec());
    expect(result).toBeUndefined();
  });

  test('returns undefined when response json is null', async () => {
    mockFetchResponse(200, null);
    const result = await callDescription(newNpc(), makeSpec());
    expect(result).toBeUndefined();
  });

  test('returns undefined when fetch rejects', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<Response>>()
      .mockRejectedValue(new Error('network offline')) as any;
    const result = await callDescription(newNpc(), makeSpec());
    expect(result).toBeUndefined();
  });

  test('returns undefined when response.json rejects', async () => {
    const json = jest
      .fn<() => Promise<any>>()
      .mockRejectedValue(new Error('bad json'));
    globalThis.fetch = jest
      .fn<() => Promise<Response>>()
      .mockResolvedValue({ status: 200, json } as unknown as Response) as any;
    const result = await callDescription(newNpc(), makeSpec());
    expect(result).toBeUndefined();
    expect(json).toHaveBeenCalled();
  });
});

describe('NpcGenerator.assignCharacterType', () => {
  function assignType(
    characterType: NpcCharacterType,
    specialization: SpecializationModel,
    sources: Source[] = [Source.Core2ndEdition],
  ): Character {
    mockContext.sources = sources;
    const character = newNpc(Species.Human, NpcType.Notable);
    (NpcGenerator as any).assignCharacterType(
      character,
      characterType,
      specialization,
    );
    return character;
  }

  test('Starfleet sets CharacterType.Starfleet', () => {
    const character = assignType(NpcCharacterType.Starfleet, makeSpec());
    expect(character.type).toBe(CharacterType.Starfleet);
  });

  for (const specId of [
    Specialization.CardassianBureaucrat,
    Specialization.CardassianExarch,
  ]) {
    test(
      'Cardassian specialization ' +
        Specialization[specId] +
        ' becomes Civilian',
      () => {
        const character = assignType(
          NpcCharacterType.Cardassian,
          makeSpec({ id: specId }),
        );
        expect(character.type).toBe(CharacterType.Civilian);
        expect(character.typeDetails).toBeUndefined();
      },
    );
  }

  test('Cardassian military specialization becomes AlliedMilitary with Cardassian Union details', () => {
    const character = assignType(
      NpcCharacterType.Cardassian,
      makeSpec({ id: Specialization.CardassianGul }),
    );
    expect(character.type).toBe(CharacterType.AlliedMilitary);
    expect(character.typeDetails).toBeInstanceOf(AlliedMilitaryDetails);
  });

  test('Cardassian with null specialization falls into military branch safely', () => {
    const character = assignType(NpcCharacterType.Cardassian, null);
    expect(character.type).toBe(CharacterType.AlliedMilitary);
    expect(character.typeDetails).toBeInstanceOf(AlliedMilitaryDetails);
  });

  test('KlingonDiplomat becomes AmbassadorDiplomat with GovernmentDetails', () => {
    const character = assignType(
      NpcCharacterType.KlingonDefenseForces,
      makeSpec({ id: Specialization.KlingonDiplomat }),
    );
    expect(character.type).toBe(CharacterType.AmbassadorDiplomat);
    expect(character.typeDetails).toBeInstanceOf(GovernmentDetails);
  });

  test('other Klingon specialization becomes KlingonWarrior', () => {
    const character = assignType(
      NpcCharacterType.KlingonDefenseForces,
      makeSpec({ id: Specialization.Captain }),
    );
    expect(character.type).toBe(CharacterType.KlingonWarrior);
  });

  test('RomulanSenator becomes Romulan with PoliticianOrBureaucrat education track', () => {
    const character = assignType(
      NpcCharacterType.RomulanEmpire,
      makeSpec({ id: Specialization.RomulanSenator }),
    );
    expect(character.type).toBe(CharacterType.Romulan);
    expect(character.educationStep?.track).toBe(Track.PoliticianOrBureaucrat);
  });

  test('QowatMilat becomes Civilian', () => {
    const character = assignType(
      NpcCharacterType.RomulanEmpire,
      makeSpec({ id: Specialization.QowatMilat }),
    );
    expect(character.type).toBe(CharacterType.Civilian);
  });

  test('other Romulan specialization becomes Romulan without educationStep', () => {
    const character = assignType(
      NpcCharacterType.RomulanEmpire,
      makeSpec({ id: Specialization.Captain }),
    );
    expect(character.type).toBe(CharacterType.Romulan);
    expect(character.educationStep).toBeUndefined();
  });

  test('RogueRuffianMercenary becomes Civilian', () => {
    const character = assignType(
      NpcCharacterType.RogueRuffianMercenary,
      makeSpec(),
    );
    expect(character.type).toBe(CharacterType.Civilian);
  });

  test('Borg becomes AlliedMilitary with Borg Collective details', () => {
    const character = assignType(NpcCharacterType.Borg, makeSpec());
    expect(character.type).toBe(CharacterType.AlliedMilitary);
    expect(character.typeDetails).toBeInstanceOf(AlliedMilitaryDetails);
  });

  const minorPolityCases: [Specialization, CharacterType][] = [
    [Specialization.SonaCommandOfficer, CharacterType.AlliedMilitary],
    [Specialization.TalarianOfficer, CharacterType.AlliedMilitary],
    [Specialization.TalarianWarrior, CharacterType.AlliedMilitary],
    [Specialization.TzenkethiSoldier, CharacterType.AlliedMilitary],
    [Specialization.TholianWarrior, CharacterType.AlliedMilitary],
    [Specialization.BreenThot, CharacterType.AlliedMilitary],
    [Specialization.BreenWarrior, CharacterType.AlliedMilitary],
    [Specialization.HirogenHunter, CharacterType.Civilian],
  ];
  for (const [specId, expectedType] of minorPolityCases) {
    test(
      'MinorPolity ' +
        Specialization[specId] +
        ' gets expected type and details',
      () => {
        const character = assignType(
          NpcCharacterType.MinorPolity,
          makeSpec({ id: specId }),
        );
        expect(character.type).toBe(expectedType);
        if (expectedType === CharacterType.AlliedMilitary) {
          expect(character.typeDetails).toBeInstanceOf(AlliedMilitaryDetails);
        }
      },
    );
  }

  test('MinorPolity unmatched specialization stays AlliedMilitary without typeDetails', () => {
    const character = assignType(
      NpcCharacterType.MinorPolity,
      makeSpec({ id: Specialization.Captain }),
    );
    expect(character.type).toBe(CharacterType.AlliedMilitary);
    expect(character.typeDetails).toBeUndefined();
  });

  test('FederationAmbassador Civilian becomes AmbassadorDiplomat with GovernmentDetails', () => {
    const character = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.FederationAmbassador }),
    );
    expect(character.type).toBe(CharacterType.AmbassadorDiplomat);
    expect(character.typeDetails).toBeInstanceOf(GovernmentDetails);
  });

  test('Child specialization picks one of the child ages deterministically', () => {
    useSeededRandom(5, [0.05]);
    const youngChild = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.Child }),
    );
    expect(youngChild.type).toBe(CharacterType.Child);
    expect(youngChild.age?.isChild).toBe(true);

    useSeededRandom(5, [0.95]);
    const olderChild = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.Child }),
    );
    expect(olderChild.type).toBe(CharacterType.Child);
    expect(olderChild.age?.isChild).toBe(true);
    expect(olderChild.age.name).not.toBe(youngChild.age.name);
  });

  test('IndependentTraderCaptain gets FreeTrader track with Century23 source and TraderOrMerchant without', () => {
    const withCentury = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.IndependentTraderCaptain }),
      [Source.Core2ndEdition, Source.Century23],
    );
    expect(withCentury.type).toBe(CharacterType.Civilian);
    expect(withCentury.educationStep?.track).toBe(Track.FreeTrader);

    const withoutCentury = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.IndependentTraderCaptain }),
      [Source.Core2ndEdition],
    );
    expect(withoutCentury.educationStep?.track).toBe(Track.TraderOrMerchant);
  });

  test('SketchyTraderCaptain gets TraderOrMerchant track without Century23', () => {
    const character = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.SketchyTraderCaptain }),
      [Source.Core],
    );
    expect(character.type).toBe(CharacterType.Civilian);
    expect(character.educationStep?.track).toBe(Track.TraderOrMerchant);
  });

  test('non-trader Civilian specialization gets no educationStep', () => {
    const character = assignType(
      NpcCharacterType.Civilian,
      makeSpec({ id: Specialization.Captain }),
      [Source.Core2ndEdition, Source.Century23],
    );
    expect(character.type).toBe(CharacterType.Civilian);
    expect(character.educationStep).toBeUndefined();
  });

  for (const specId of [
    Specialization.FerengiDaiMon,
    Specialization.FerengiPrivateer,
  ]) {
    test(
      'Ferengi ' +
        Specialization[specId] +
        ' becomes AlliedMilitary with Ferengi details',
      () => {
        const character = assignType(
          NpcCharacterType.Ferengi,
          makeSpec({ id: specId }),
        );
        expect(character.type).toBe(CharacterType.AlliedMilitary);
        expect(character.typeDetails).toBeInstanceOf(AlliedMilitaryDetails);
      },
    );
  }

  test('other Ferengi specialization becomes Civilian', () => {
    const character = assignType(
      NpcCharacterType.Ferengi,
      makeSpec({ id: Specialization.Captain }),
    );
    expect(character.type).toBe(CharacterType.Civilian);
  });

  test('Dominion characterType hits default switch branch leaving initial type unchanged', () => {
    const character = newNpc(Species.Human);
    character.type = CharacterType.Romulan;
    (NpcGenerator as any).assignCharacterType(
      character,
      NpcCharacterType.Dominion,
      makeSpec({ type: NpcCharacterType.Dominion }),
    );
    expect(character.type).toBe(CharacterType.Romulan);
  });
});

describe('NpcGenerator.assignBorgTalents', () => {
  const baseBorgTalents = [
    'Adaptive Shielding (Special Rule)',
    'Assimilation (Special Rule)',
    'Exoplating (Special Rule)',
    'Immune to Fear',
    'Immune to Pain',
    'Machine',
    'Night Vision',
    'Threat Protocols (Special Rule)',
  ];

  test('standard Borg drone gets the 8 base Borg talents', () => {
    const character = newNpc(Species.Borg);
    NpcGenerator.assignBorgTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Borg),
      makeSpec({ id: Specialization.Captain }),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual(
      baseBorgTalents,
    );
  });

  test('BorgMedicalDrone adds Reclamation talent', () => {
    const character = newNpc(Species.Borg);
    NpcGenerator.assignBorgTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Borg),
      makeSpec({ id: Specialization.BorgMedicalDrone }),
    );

    expect(character.npcGenerationStep.talents.length).toBe(9);
    expect(character.hasTalent('Reclamation (Special Rule)')).toBe(true);
    expect(character.hasTalent('Interlink Node (Special Rule)')).toBe(false);
  });

  test('BorgAdjunctDrone adds Interlink Node talent', () => {
    const character = newNpc(Species.Borg);
    NpcGenerator.assignBorgTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Borg),
      makeSpec({ id: Specialization.BorgAdjunctDrone }),
    );

    expect(character.npcGenerationStep.talents.length).toBe(9);
    expect(character.hasTalent('Interlink Node (Special Rule)')).toBe(true);
    expect(character.hasTalent('Reclamation (Special Rule)')).toBe(false);
  });

  test('skips talents when TalentsHelper.getTalent returns null', () => {
    const character = newNpc(Species.Borg);
    const realGetTalent = TalentsHelper.getTalent.bind(TalentsHelper);
    jest
      .spyOn(TalentsHelper, 'getTalent')
      .mockImplementation((name: string) => {
        if (name === 'Machine') {
          return null;
        }
        return realGetTalent(name);
      });

    NpcGenerator.assignBorgTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Borg),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.length).toBe(7);
    expect(character.hasTalent('Machine')).toBe(false);
  });
});

describe('NpcGenerator.assignTalents', () => {
  function setupTalents(
    count: number,
    pool: TalentModel[],
    rollValue: number,
  ): jest.SpiedFunction<typeof D20.roll> {
    jest
      .spyOn(NpcTypes, 'numberOfTalents')
      .mockReturnValue(count as 1 | 2 | 3 | 4);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue(pool);
    return jest.spyOn(D20, 'roll').mockReturnValue(rollValue);
  }

  test('Klingon v1 with KlingonCore source gets Brak’lul in slot 0 then normal talent in slot 1', () => {
    mockContext.sources = [Source.Core, Source.KlingonCore];
    const general = makeTalent('Klingon General Talent');
    setupTalents(2, [general], 15);
    const character = newNpc(Species.Klingon, NpcType.Notable, 1);
    character.pronouns = 'he/him';

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Klingon),
      makeSpec({ primaryDiscipline: Department.Command }),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Brak’lul',
      'Klingon General Talent',
    ]);
  });

  test('Klingon v1 with BetaQuadrant source and version 2 fallthrough behavior', () => {
    mockContext.sources = [Source.Core, Source.BetaQuadrant];
    const general = makeTalent('Klingon General Talent');
    setupTalents(1, [general], 15);

    const v1 = newNpc(Species.Klingon, NpcType.Notable, 1);
    NpcGenerator.assignTalents(
      NpcType.Notable,
      v1,
      getSpeciesModel(Species.Klingon),
      makeSpec(),
    );
    expect(v1.hasTalent('Brak’lul')).toBe(true);

    const v2 = newNpc(Species.Klingon, NpcType.Notable, 2);
    NpcGenerator.assignTalents(
      NpcType.Notable,
      v2,
      getSpeciesModel(Species.Klingon),
      makeSpec(),
    );
    expect(v2.hasTalent('Brak’lul')).toBe(false);
    expect(v2.hasTalent('Klingon General Talent')).toBe(true);
  });

  test('Klingon v1 without Klingon sources uses normal talent pool at slot 0', () => {
    mockContext.sources = [Source.Core];
    const general = makeTalent('Klingon Fallback General');
    setupTalents(1, [general], 15);
    const character = newNpc(Species.Klingon, NpcType.Notable, 1);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Klingon),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Klingon Fallback General',
    ]);
  });

  for (const [version, expected] of [
    [1, 'Telepath'],
    [2, 'Telepathy2e'],
  ] as const) {
    test(
      'Betazoid v' +
        version +
        ' gets ' +
        expected +
        ' and increments talent budget by 1',
      () => {
        const general = makeTalent('Betazoid General Talent');
        setupTalents(1, [general], 15);
        const character = newNpc(Species.Betazoid, NpcType.Notable, version);
        character.pronouns = 'she/her';

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          getSpeciesModel(Species.Betazoid),
          makeSpec(),
        );

        expect(
          character.npcGenerationStep.talents.map((t) => t.talent),
        ).toEqual([expected, 'Betazoid General Talent']);
      },
    );
  }

  test('Breen with AlliesAndAdversaries gets Contained Form, Immune to Cold, then normal talent at slot 2', () => {
    mockContext.sources = [Source.Core2ndEdition, Source.AlliesAndAdversaries];
    const general = makeTalent('Breen General Talent');
    setupTalents(3, [general], 15);
    const character = newNpc(Species.Breen);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Breen),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Contained Form (Special Rule)',
      'Immune to Cold',
      'Breen General Talent',
    ]);
  });

  test('Breen without AlliesAndAdversaries uses normal pool at slot 0', () => {
    mockContext.sources = [Source.Core2ndEdition];
    const general = makeTalent('Breen Normal Talent');
    setupTalents(1, [general], 15);
    const character = newNpc(Species.Breen);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Breen),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Breen Normal Talent',
    ]);
  });

  test('CyberneticallyEnhanced with SciencesDivision gets Neural Interface at slot 0 and normal talent at slot 1', () => {
    mockContext.sources = [Source.Core2ndEdition, Source.SciencesDivision];
    const general = makeTalent('Cyber General Talent');
    setupTalents(2, [general], 15);
    const character = newNpc(Species.CyberneticallyEnhanced);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.CyberneticallyEnhanced),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Neural Interface',
      'Cyber General Talent',
    ]);
  });

  test('CyberneticallyEnhanced without SciencesDivision uses normal pool at slot 0', () => {
    mockContext.sources = [Source.Core2ndEdition];
    const general = makeTalent('Cyber Normal Talent');
    setupTalents(1, [general], 15);
    const character = newNpc(Species.CyberneticallyEnhanced);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.CyberneticallyEnhanced),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Cyber Normal Talent',
    ]);
  });

  const speciesKeptCases: [string, string, 1 | 2][] = [
    ['Potent Pheromones', 'she/her', 2],
    ['Pheromones', 'she/her', 1],
    ['Brak’lul', 'he/him', 1],
    ['Subservient', 'he/him', 2],
    ['Pheromonal Thrall', 'he/him', 1],
  ];
  for (const [talentName, pronouns, version] of speciesKeptCases) {
    test(
      'species roll keeps ' +
        talentName +
        ' for pronouns ' +
        pronouns +
        ' and version ' +
        version,
      () => {
        const candidate = makeTalent(talentName);
        const rollSpy = setupTalents(1, [candidate], 5);
        const character = newNpc(Species.Human, NpcType.Notable, version);
        character.pronouns = pronouns;

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          speciesWithTalents([talentName]),
          makeSpec(),
        );

        expect(
          character.npcGenerationStep.talents.map((t) => t.talent),
        ).toEqual([talentName]);
        expect(rollSpy).toHaveBeenCalledTimes(1);
      },
    );
  }

  const speciesFilteredCases: [string, string, 1 | 2][] = [
    ['Potent Pheromones', 'he/him', 2],
    ['Pheromones', 'he/him', 1],
    ['Brak’lul', 'she/her', 2],
    ['Subservient', 'she/her', 2],
    ['Pheromonal Thrall', 'she/her', 1],
  ];
  for (const [talentName, pronouns, version] of speciesFilteredCases) {
    test(
      'species roll filters out ' +
        talentName +
        ' for pronouns ' +
        pronouns +
        ' version ' +
        version +
        ' then retries',
      () => {
        const candidate = makeTalent(talentName);
        const fallback = makeTalent('Fallback Species Talent');
        setupTalents(1, [candidate], 5);
        jest
          .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
          .mockReturnValueOnce([candidate])
          .mockReturnValue([fallback]);
        const rollSpy = jest.spyOn(D20, 'roll').mockReturnValue(5);
        const character = newNpc(Species.Human, NpcType.Notable, version);
        character.pronouns = pronouns;

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          speciesWithTalents([talentName, 'Fallback Species Talent']),
          makeSpec(),
        );

        expect(
          character.npcGenerationStep.talents.map((t) => t.talent),
        ).toEqual(['Fallback Species Talent']);
        expect(rollSpy).toHaveBeenCalledTimes(2);
      },
    );
  }

  test('species roll filters out non-special-rule talent not listed in species.talents', () => {
    const notSpeciesTalent = makeTalent('Unrelated Talent');
    const listedTalent = makeTalent('Listed Species Talent');
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValueOnce([notSpeciesTalent])
      .mockReturnValue([listedTalent]);
    jest.spyOn(D20, 'roll').mockReturnValue(5);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      speciesWithTalents(['Listed Species Talent']),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Listed Species Talent',
    ]);
  });

  test('special rule talent not in species.talents is kept at slot 0 when species has no talents', () => {
    const srTalent = makeTalent('Species Special Rule', undefined, 1, true);
    const rollSpy = setupTalents(1, [srTalent], 5);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      speciesWithTalents([]),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Species Special Rule',
    ]);
    expect(rollSpy).toHaveBeenCalledTimes(1);
  });

  test('special rule talent listed in species.talents passes species membership check', () => {
    const srTalent = makeTalent('Listed Special Rule', undefined, 1, true);
    setupTalents(1, [srTalent], 5);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      speciesWithTalents(['Listed Special Rule']),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Listed Special Rule',
    ]);
  });

  test('special rule talent not in non-empty species.talents is filtered at slot 0 but allowed at slot 1 via i > 0', () => {
    const firstTalent = makeTalent('First Species Talent');
    const srTalent = makeTalent('Special Rule Not Listed', undefined, 1, true);
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(2);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValueOnce([firstTalent])
      .mockReturnValue([srTalent]);
    const rollSpy = jest.spyOn(D20, 'roll').mockReturnValue(5);
    const character = newNpc(Species.Human);
    const species = speciesWithTalents(['First Species Talent']);

    NpcGenerator.assignTalents(NpcType.Notable, character, species, makeSpec());

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'First Species Talent',
      'Special Rule Not Listed',
    ]);
    expect(rollSpy).toHaveBeenCalledTimes(2);
  });

  test('special rule talent not in non-empty species.talents is filtered at slot 0 and replaced on retry', () => {
    const srTalent = makeTalent('Special Rule Filtered', undefined, 1, true);
    const listedTalent = makeTalent('Other Listed Talent');
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValueOnce([srTalent])
      .mockReturnValue([listedTalent]);
    jest.spyOn(D20, 'roll').mockReturnValue(5);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      speciesWithTalents(['Other Listed Talent']),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Other Listed Talent',
    ]);
  });

  test('department roll selects only matching department talents and exercises both mismatch branches', () => {
    const deptTalent = makeTalent(
      'Command Dept Talent',
      new TalentCategorization(TalentCategory.Department, Department.Command),
    );
    const otherDeptTalent = makeTalent(
      'Security Dept Talent',
      new TalentCategorization(TalentCategory.Department, Department.Security),
    );
    const generalTalent = makeTalent('General Non Dept');
    const rollSpy = setupTalents(
      1,
      [deptTalent, otherDeptTalent, generalTalent],
      10,
    );
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec({ primaryDiscipline: Department.Command }),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Command Dept Talent',
    ]);
    expect(rollSpy).toHaveBeenCalledTimes(1);
  });

  const bccNames = [
    TALENT_NAME_BOLD,
    TALENT_NAME_CAUTIOUS,
    TALENT_NAME_COLLABORATION,
  ];

  for (const name of bccNames) {
    test(
      'general roll keeps ' +
        name +
        ' with primary discipline department when character lacks all three',
      () => {
        const talent = makeTalent(name);
        setupTalents(1, [talent], 15);
        const character = newNpc(Species.Human);

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          getSpeciesModel(Species.Human),
          makeSpec({ primaryDiscipline: Department.Security }),
        );

        expect(character.npcGenerationStep.talents.length).toBe(1);
        expect(character.npcGenerationStep.talents[0].talent).toBe(name);
        expect(character.npcGenerationStep.talents[0].department).toBe(
          Department.Security,
        );
      },
    );

    test(
      'general roll filters out ' +
        name +
        ' when already present and picks general talent instead',
      () => {
        const existing = makeTalent(name);
        const candidate = makeTalent(name);
        const plainGeneral = makeTalent('Plain General After BCC');
        setupTalents(1, [candidate, plainGeneral], 15);
        const rollSpy = jest.spyOn(D20, 'roll');
        const character = newNpc(Species.Human);
        character.addTalent(existing);

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          getSpeciesModel(Species.Human),
          makeSpec(),
        );

        expect(
          character.npcGenerationStep.talents.map((t) => t.talent),
        ).toEqual([name, 'Plain General After BCC']);
        expect(rollSpy).toHaveBeenCalledTimes(1);
      },
    );
  }

  test('general roll filters non-General non-BCC talent and sets department from departments list when primaryDiscipline is null', () => {
    const deptTalent = makeTalent(
      'Non General Dept Talent',
      new TalentCategorization(TalentCategory.Department, Department.Command),
    );
    const collaboration = makeTalent(TALENT_NAME_COLLABORATION);
    setupTalents(1, [deptTalent, collaboration], 15);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec({ primaryDiscipline: null }),
    );

    expect(character.npcGenerationStep.talents.length).toBe(1);
    const selected = character.npcGenerationStep.talents[0];
    expect(selected.talent).toBe(TALENT_NAME_COLLABORATION);
    expect(DepartmentsHelper.instance.getDepartments()).toContain(
      selected.department,
    );
  });

  test('Warrior’s Spirit selection sets BatLeth on roll <= 10 and MekLeth otherwise', () => {
    const warrior = makeTalent(TALENT_NAME_WARRIORS_SPIRIT);

    const batLethChar = newNpc(Species.Klingon);
    setupTalents(1, [warrior], 15);
    const rollSpy1 = jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(15)
      .mockReturnValueOnce(5);
    NpcGenerator.assignTalents(
      NpcType.Notable,
      batLethChar,
      getSpeciesModel(Species.Klingon),
      makeSpec(),
    );
    expect(batLethChar.npcGenerationStep.talents[0].selection).toBe(
      SpecialWeapon.BatLeth,
    );
    expect(rollSpy1).toHaveBeenCalledTimes(2);

    jest.restoreAllMocks();
    useSeededRandom(12345);
    setupTalents(1, [warrior], 15);
    const mekLethChar = newNpc(Species.Klingon);
    jest.spyOn(D20, 'roll').mockReturnValueOnce(15).mockReturnValueOnce(12);
    NpcGenerator.assignTalents(
      NpcType.Notable,
      mekLethChar,
      getSpeciesModel(Species.Klingon),
      makeSpec(),
    );
    expect(mekLethChar.npcGenerationStep.talents[0].selection).toBe(
      SpecialWeapon.MekLeth,
    );
  });

  test('Augmented Ability picks from primaryAttributes when roll <= 15 and primaryAttributes non-empty', () => {
    const aug = makeTalent(TALENT_NAME_AUGMENTED_ABILITY);
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue([aug]);
    const rollSpy = jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(15)
      .mockReturnValueOnce(10);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec({ primaryAttributes: [Attribute.Insight] }),
    );

    expect(character.npcGenerationStep.talents[0].attribute).toBe(
      Attribute.Insight,
    );
    expect(rollSpy).toHaveBeenCalledTimes(2);
  });

  for (const primaryAttributes of [[], undefined] as Attribute[][]) {
    test(
      'Augmented Ability falls back to all attributes when primaryAttributes is empty or undefined (' +
        String(primaryAttributes) +
        ')',
      () => {
        const aug = makeTalent(TALENT_NAME_AUGMENTED_ABILITY);
        jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
        jest
          .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
          .mockReturnValue([aug]);
        jest.spyOn(D20, 'roll').mockReturnValueOnce(15).mockReturnValueOnce(10);
        const character = newNpc(Species.Human);

        NpcGenerator.assignTalents(
          NpcType.Notable,
          character,
          getSpeciesModel(Species.Human),
          makeSpec({ primaryAttributes }),
        );

        expect(AttributesHelper.getAllAttributes()).toContain(
          character.npcGenerationStep.talents[0].attribute,
        );
      },
    );
  }

  test('Augmented Ability falls back to all attributes when D20 roll > 15 even with primaryAttributes', () => {
    const aug = makeTalent(TALENT_NAME_AUGMENTED_ABILITY);
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue([aug]);
    jest.spyOn(D20, 'roll').mockReturnValueOnce(15).mockReturnValueOnce(16);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec({ primaryAttributes: [Attribute.Insight] }),
    );

    expect(AttributesHelper.getAllAttributes()).toContain(
      character.npcGenerationStep.talents[0].attribute,
    );
  });

  test('X-qualified general talent gets x determined via determineXIfNecessary', () => {
    const xTalent = makeTalent('Camouflaged X');
    jest.spyOn(NpcTypes, 'numberOfTalents').mockReturnValue(1);
    jest
      .spyOn(TalentsHelper, 'getAllAvailableTalentsForCharacter')
      .mockReturnValue([xTalent]);
    const rollSpy = jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(15)
      .mockReturnValueOnce(7);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents[0].x).toBe(1);
    expect(rollSpy).toHaveBeenCalledTimes(2);
  });

  test('retries when talentList is empty after filtering then adds talent on later roll', () => {
    const general = makeTalent('Retry General Talent');
    setupTalents(1, [general], 15);
    const rollSpy = jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(10)
      .mockReturnValue(15);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual([
      'Retry General Talent',
    ]);
    expect(rollSpy).toHaveBeenCalledTimes(2);
  });

  test('breaks out of retry loop after 100 attempts for already-owned non-repeatable talent', () => {
    const general = makeTalent('Owned Once Talent', undefined, 1);
    const rollSpy = setupTalents(1, [general], 15);
    const character = newNpc(Species.Human);
    character.addTalent(general);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.length).toBe(1);
    expect(rollSpy.mock.calls.length).toBeGreaterThan(100);
  });

  test('allows repeatable talent (maxRank > 1) even when already on character', () => {
    const repeatable = makeTalent('Repeatable Talent', undefined, 2);
    const rollSpy = setupTalents(1, [repeatable], 15);
    const character = newNpc(Species.Human);
    character.addTalent(repeatable);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec(),
    );

    expect(character.npcGenerationStep.talents.length).toBe(2);
    expect(rollSpy).toHaveBeenCalledTimes(1);
  });

  const jemGuardTalents = [
    'Immune to Fear',
    'Immune to Pain',
    'The Shroud (Special Rule)',
    'Brute Force',
  ];

  test('JemHadarGuard adds its four signature talents after the loop', () => {
    setupTalents(0, [], 15);
    const character = newNpc(Species.Human);

    NpcGenerator.assignTalents(
      NpcType.Notable,
      character,
      getSpeciesModel(Species.Human),
      makeSpec({ id: Specialization.JemHadarGuard }),
    );

    expect(character.npcGenerationStep.talents.map((t) => t.talent)).toEqual(
      jemGuardTalents,
    );
  });

  for (const preExisting of jemGuardTalents) {
    test('JemHadarGuard does not duplicate pre-existing ' + preExisting, () => {
      setupTalents(0, [], 15);
      const character = newNpc(Species.Human);
      character.addTalent(makeTalent(preExisting));

      NpcGenerator.assignTalents(
        NpcType.Notable,
        character,
        getSpeciesModel(Species.Human),
        makeSpec({ id: Specialization.JemHadarGuard }),
      );

      const names = character.npcGenerationStep.talents.map((t) => t.talent);
      expect(names.length).toBe(4);
      for (const name of jemGuardTalents) {
        expect(names.filter((n) => n === name).length).toBe(1);
      }
    });
  }
});

describe('NpcGenerator.determineXIfNecessary', () => {
  test('non-X talent returns undefined even if x is provided', () => {
    const talent = makeTalent('Starship Expertise');
    const rollSpy = jest.spyOn(D20, 'roll');
    expect(NpcGenerator.determineXIfNecessary(talent)).toBeUndefined();
    expect(NpcGenerator.determineXIfNecessary(talent, 4)).toBeUndefined();
    expect(rollSpy).not.toHaveBeenCalled();
  });

  for (const x of [0, 3, 8]) {
    test(
      'X talent with explicit x = ' + x + ' returns x without rolling',
      () => {
        const talent = makeTalent('Camouflaged X');
        const rollSpy = jest.spyOn(D20, 'roll');
        expect(NpcGenerator.determineXIfNecessary(talent, x)).toBe(x);
        expect(rollSpy).not.toHaveBeenCalled();
      },
    );
  }

  const initiativeXCases: [number, number | undefined][] = [
    [0, undefined],
    [1, 2],
    [15, 2],
    [16, 3],
    [19, 3],
    [20, 4],
  ];
  for (const [roll, expected] of initiativeXCases) {
    test('Initiative X on roll ' + roll + ' returns ' + expected, () => {
      jest.spyOn(D20, 'roll').mockReturnValue(roll);
      expect(
        NpcGenerator.determineXIfNecessary(makeTalent('Initiative X')),
      ).toBe(expected);
    });
  }

  test('Initiative X with bracketed suffix uses nameWithoutBracketedPart', () => {
    jest.spyOn(D20, 'roll').mockReturnValue(2);
    expect(
      NpcGenerator.determineXIfNecessary(makeTalent('Initiative X (Custom)')),
    ).toBe(2);
  });

  const otherXCases: [number, number | undefined][] = [
    [0, undefined],
    [1, 1],
    [12, 1],
    [13, 2],
    [18, 2],
    [19, 3],
    [20, 3],
  ];
  for (const [roll, expected] of otherXCases) {
    test('non-Initiative X on roll ' + roll + ' returns ' + expected, () => {
      jest.spyOn(D20, 'roll').mockReturnValue(roll);
      expect(
        NpcGenerator.determineXIfNecessary(makeTalent('Camouflaged X')),
      ).toBe(expected);
    });
  }
});

describe('NpcGenerator.assignAttributes', () => {
  function runAttributes(
    points: number[],
    primaryAttributes: Attribute[],
    speciesAttributes: Attribute[] | undefined,
    speciesStepPresent = true,
  ): Character {
    jest
      .spyOn(NpcTypes, 'attributePoints')
      .mockImplementation(() => [...points]);
    jest.spyOn(D20, 'roll').mockReturnValue(1);
    const character = newNpc(Species.Human);
    if (speciesStepPresent) {
      character.speciesStep.attributes = speciesAttributes ?? [];
    } else {
      character.speciesStep = undefined;
    }
    NpcGenerator.assignAttributes(
      NpcType.Major,
      character,
      makeSpec({ primaryAttributes }),
    );
    return character;
  }

  test('moves a point from a 12-point species-matching attribute to index length-2 when i < length-1', () => {
    const character = runAttributes(
      [12, 11, 10, 9, 8, 7],
      [Attribute.Control],
      [Attribute.Control],
    );

    expect(character.attributeValues[Attribute.Control]).toBe(11);
    expect(
      [...character.npcGenerationStep.attributes].sort((a, b) => a - b),
    ).toEqual([0, 2, 2, 3, 4, 4]);
  });

  test('does not move points when attributePoints[i] is 12 at last index (i < length - 1 false)', () => {
    const character = runAttributes(
      [7, 7, 7, 7, 7, 12],
      [Attribute.Control],
      AttributesHelper.getAllAttributes(),
    );

    expect(
      [...character.npcGenerationStep.attributes].sort((a, b) => a - b),
    ).toEqual([0, 0, 0, 0, 0, 5]);
  });

  test('does not move points when 12-point attribute is not in speciesStep.attributes', () => {
    const character = runAttributes(
      [12, 7, 7, 7, 7, 7],
      [Attribute.Control],
      [],
    );

    expect(character.attributeValues[Attribute.Control]).toBe(12);
    expect(character.npcGenerationStep.attributes[Attribute.Control]).toBe(5);
  });

  test('handles missing speciesStep without throwing via optional chaining', () => {
    const character = runAttributes(
      [12, 7, 7, 7, 7, 7],
      [Attribute.Control],
      [],
      false,
    );

    expect(character.npcGenerationStep.attributes[Attribute.Control]).toBe(5);
  });

  test('ignores already-assigned primary attribute (indexOf temp < 0) and skips roll at i >= chances.length', () => {
    const character = runAttributes(
      [10, 9, 8, 8, 7, 7],
      [
        Attribute.Control,
        Attribute.Control,
        Attribute.Control,
        Attribute.Control,
      ],
      [],
    );

    expect(character.npcGenerationStep.attributes[Attribute.Control]).toBe(3);
    expect(character.attributeValues[Attribute.Control]).toBe(10);
    const assignedSum = character.npcGenerationStep.attributes.reduce(
      (sum, v) => sum + v,
      0,
    );
    expect(assignedSum).toBe(10 + 9 + 8 + 8 + 7 + 7 - 42);
  });
});

describe('NpcGenerator.assignValues', () => {
  test('converts Value instances to strings, deduplicates, and returns empty aspects for normal Value', () => {
    jest.spyOn(NpcTypes, 'numberOfValues').mockReturnValue(4);
    useSeededRandom(8, [0, 0]);
    const character = newNpc(Species.Human, NpcType.Major);
    const spec = makeSpec({
      type: NpcCharacterType.Civilian,
      values: [
        new Value('Value Alpha', 'alpha'),
        new Value('Value Beta', 'beta'),
        'Value Gamma',
        'Value Delta',
        'Value Epsilon',
      ],
    });

    const aspects = NpcGenerator.assignValues(NpcType.Major, character, spec);

    expect(character.values.length).toBe(4);
    expect(new Set(character.values).size).toBe(4);
    expect(character.values[0]).toBe('Value Alpha');
    expect(aspects).toEqual([]);
  });

  test('exercises Value aspect branch when inner value carries an aspect property', () => {
    jest.spyOn(NpcTypes, 'numberOfValues').mockReturnValue(1);
    useSeededRandom(8, [0]);
    const character = newNpc(Species.Human);
    const wrappedValue = Object.assign(new String('Wrapped value text'), {
      aspect: 'inner aspect',
    });
    const v = new Value('placeholder', 'unused');
    Object.defineProperty(v, 'value', { value: wrappedValue });
    const spec = makeSpec({
      type: NpcCharacterType.Civilian,
      values: [v],
    });

    const aspects = NpcGenerator.assignValues(NpcType.Notable, character, spec);

    expect(aspects).toEqual(['inner aspect']);
    expect(character.values.length).toBe(1);
  });

  test('falls back through specialization.values, type lists, species lists, and missing species.exampleValues', () => {
    jest.spyOn(NpcTypes, 'numberOfValues').mockReturnValue(3 as 0 | 1 | 4);
    useSeededRandom(12);
    const character = newNpc(Species.Talarian, NpcType.Major);
    const spec = makeSpec({
      type: NpcCharacterType.RogueRuffianMercenary,
      values: [
        'Solo Value One',
        'Solo Value Two',
        'Solo Value Three',
        'Solo Value Four',
      ],
    });

    const aspects = NpcGenerator.assignValues(NpcType.Major, character, spec);

    expect(character.values.length).toBe(3);
    expect(aspects).toEqual([]);
  });

  test('KlingonQuchHa_2E maps to Klingon species values and species exampleValues included for Vulcan', () => {
    jest.spyOn(NpcTypes, 'numberOfValues').mockReturnValue(2 as 0 | 1 | 4);
    useSeededRandom(22);
    const quchHaCharacter = newNpc(Species.KlingonQuchHa_2E);
    const spec = makeSpec({
      values: undefined,
      type: NpcCharacterType.Civilian,
    });

    NpcGenerator.assignValues(NpcType.Notable, quchHaCharacter, spec);
    expect(quchHaCharacter.values.length).toBe(2);

    const vulcanCharacter = newNpc(Species.Vulcan);
    const vulcanSpec = makeSpec({
      values: undefined,
      type: NpcCharacterType.Civilian,
    });
    NpcGenerator.assignValues(NpcType.Notable, vulcanCharacter, vulcanSpec);
    expect(vulcanCharacter.values.length).toBe(2);
  });

  test('Minor NPC with zero numberOfValues skips value loop entirely', () => {
    const character = newNpc(Species.Human, NpcType.Minor);
    const spec = makeSpec({ values: undefined });

    const aspects = NpcGenerator.assignValues(NpcType.Minor, character, spec);

    expect(aspects).toEqual([]);
    expect(character.values).toEqual([]);
  });
});

describe('NpcGenerator.assignFocuses', () => {
  test('Specialty primaryFocuses sets category then reuses it and retries duplicate focus', () => {
    jest.spyOn(NpcTypes, 'numberOfFocuses').mockReturnValue(1);
    jest.spyOn(D20, 'roll').mockReturnValue(5);
    useSeededRandom(9);
    const character = newNpc(Species.Human);
    character.npcGenerationStep.focuses = ['Botany'];
    const spec = makeSpec({
      primaryFocuses: new Specialty({
        Botany: ['Botany', 'Mycology'],
        Physics: ['Quantum Physics'],
      }),
    });

    NpcGenerator.assignFocuses(NpcType.Major, character, spec);

    expect(character.npcGenerationStep.focuses).toEqual(['Botany', 'Mycology']);
  });

  test('multiple focuses with Specialty primaryFocuses reuse chosen specialtyCategory on later iterations', () => {
    jest.spyOn(NpcTypes, 'numberOfFocuses').mockReturnValue(3);
    jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(15)
      .mockReturnValueOnce(5)
      .mockReturnValue(5);
    useSeededRandom(31);
    const character = newNpc(Species.Human);
    const categories = {
      Botany: ['Alpha1', 'Alpha2', 'Alpha3'],
      Physics: ['Beta1', 'Beta2', 'Beta3'],
    };
    const spec = makeSpec({
      type: NpcCharacterType.Starfleet,
      primaryFocuses: new Specialty(categories),
      secondaryFocuses: ['SecA', 'SecB'],
    });

    NpcGenerator.assignFocuses(NpcType.Major, character, spec);

    const focuses = character.npcGenerationStep.focuses;
    expect(focuses.length).toBe(3);
    const alphaCount = focuses.filter((f) => f.startsWith('Alpha')).length;
    expect(alphaCount === 0 || alphaCount === 3).toBe(true);
    expect(focuses).not.toContain('SecA');
    expect(focuses).not.toContain('SecB');
  });

  test('exercises empty/undefined focuses.length fallback at non-zero i without hanging', () => {
    jest.spyOn(NpcTypes, 'numberOfFocuses').mockReturnValue(2);
    jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(5)
      .mockReturnValueOnce(5)
      .mockReturnValueOnce(18)
      .mockReturnValueOnce(18)
      .mockReturnValueOnce(18)
      .mockReturnValue(5);
    useSeededRandom(41);
    const character = newNpc(Species.Human);
    const spec = makeSpec({
      type: NpcCharacterType.Cardassian,
      primaryFocuses: ['Primary A', 'Primary B'],
      secondaryFocuses: ['Secondary Only'],
    });

    NpcGenerator.assignFocuses(NpcType.Major, character, spec);

    expect(character.npcGenerationStep.focuses.length).toBe(2);
    expect(character.npcGenerationStep.focuses).toContain('Primary A');
  });

  test('exercises recreationSkills empty array focuses branch via rolls above primary and secondary chances', () => {
    jest.spyOn(NpcTypes, 'numberOfFocuses').mockReturnValue(2);
    jest
      .spyOn(D20, 'roll')
      .mockReturnValueOnce(5)
      .mockReturnValueOnce(5)
      .mockReturnValueOnce(10)
      .mockReturnValueOnce(13)
      .mockReturnValueOnce(16)
      .mockReturnValue(5);
    useSeededRandom(43);
    const character = newNpc(Species.Human);
    const spec = makeSpec({
      type: NpcCharacterType.Cardassian,
      primaryFocuses: ['Primary A', 'Primary B'],
      secondaryFocuses: [],
    });

    NpcGenerator.assignFocuses(NpcType.Major, character, spec);

    expect(character.npcGenerationStep.focuses.length).toBe(2);
  });

  test('Minor NPC with zero numberOfFocuses assigns no focuses', () => {
    const character = newNpc(Species.Human, NpcType.Minor);
    NpcGenerator.assignFocuses(NpcType.Minor, character, makeSpec());
    expect(character.npcGenerationStep.focuses).toEqual([]);
  });
});

describe('NpcGenerator.assignRank', () => {
  function runRank(specId: Specialization, seed = 7): Character {
    mockContext.sources = [Source.Core2ndEdition];
    useSeededRandom(seed);
    const character = Character.createNpcCharacter(
      Era.NextGeneration,
      2,
      NpcType.Major,
      CharacterType.Starfleet,
    );
    NpcGenerator.assignRank(character, makeSpec({ id: specId }));
    return character;
  }

  test('Admiral picks from admiral ranks', () => {
    const character = runRank(Specialization.Admiral);
    expect([Rank.Admiral, Rank.ViceAdmiral, Rank.RearAdmiral]).toContain(
      character.rank?.id,
    );
  });

  test('Captain assigns Captain rank', () => {
    expect(runRank(Specialization.Captain).rank?.id).toBe(Rank.Captain);
  });

  test('StationCommander picks Commodore, Captain, or Commander', () => {
    const character = runRank(Specialization.StationCommander);
    expect([Rank.Commodore, Rank.Captain, Rank.Commander]).toContain(
      character.rank?.id,
    );
  });

  test('FerengiDaiMon assigns DaiMon', () => {
    expect(runRank(Specialization.FerengiDaiMon).rank?.id).toBe(Rank.DaiMon);
  });

  test('FerengiPrivateer picks Salesman, Associate, or Menial', () => {
    expect([Rank.Salesman, Rank.Associate, Rank.Menial]).toContain(
      runRank(Specialization.FerengiPrivateer).rank?.id,
    );
  });

  test('JemHadarWarrior and JemHadarGuard pick Second through Fifth', () => {
    for (const id of [
      Specialization.JemHadarWarrior,
      Specialization.JemHadarGuard,
    ]) {
      expect([Rank.Second, Rank.Third, Rank.Fourth, Rank.Fifth]).toContain(
        runRank(id).rank?.id,
      );
    }
  });

  test('JemHadarFirst assigns First', () => {
    expect(runRank(Specialization.JemHadarFirst).rank?.id).toBe(Rank.First);
  });

  test('KlingonShipCaptain and CardassianGul assign Captain and Gul', () => {
    expect(runRank(Specialization.KlingonShipCaptain).rank?.id).toBe(
      Rank.Captain,
    );
    expect(runRank(Specialization.CardassianGul).rank?.id).toBe(Rank.Gul);
  });

  test('TholianWarrior has empty ranks list and gets no rankValue', () => {
    expect(runRank(Specialization.TholianWarrior).rank).toBeUndefined();
  });

  test('BreenThot assigns Thot and BreenWarrior/EliteGuard pick lower ranks', () => {
    expect(runRank(Specialization.BreenThot).rank?.id).toBe(Rank.Thot);
    expect([Rank.Chot, Rank.VelSh, Rank.OkChed, Rank.HRen]).toContain(
      runRank(Specialization.BreenWarrior).rank?.id,
    );
    expect([Rank.Chot, Rank.VelSh, Rank.OkChed, Rank.HRen]).toContain(
      runRank(Specialization.BreenEliteGuard).rank?.id,
    );
  });

  test('MedicalDoctor with Ensign rank gets Resident jobAssignment and excluded yeoman/specialist ranks are filtered', () => {
    const rankHelper = RanksHelper.instance();
    const excludedIds = [
      Rank.Yeoman1stClass,
      Rank.Yeoman2ndClass,
      Rank.Yeoman3rdClass,
      Rank.Specialist1stClass,
      Rank.Specialist2ndClass,
      Rank.Specialist3rdClass,
      Rank.ChiefSpecialist,
      Rank.MasterChiefSpecialist,
      Rank.SeniorChiefSpecialist,
    ];
    const sorted = excludedIds.map((id) => rankHelper.getRank(id));
    sorted.push(rankHelper.getRank(Rank.Ensign));
    jest.spyOn(rankHelper, 'getSortedRanks').mockReturnValue(sorted);
    useSeededRandom(9);

    const character = Character.createNpcCharacter(
      Era.NextGeneration,
      2,
      NpcType.Major,
      CharacterType.Starfleet,
    );
    const spec = makeSpec({ id: Specialization.MedicalDoctor });
    NpcGenerator.assignRank(character, spec);

    expect(character.rank?.id).toBe(Rank.Ensign);
    expect(character.jobAssignment).toBe(spec.localizedName + ' (Resident)');
  });

  test('MedicalDoctor with non-Ensign rank does not overwrite jobAssignment', () => {
    const rankHelper = RanksHelper.instance();
    jest
      .spyOn(rankHelper, 'getSortedRanks')
      .mockReturnValue([rankHelper.getRank(Rank.Commander)]);
    useSeededRandom(9);

    const character = Character.createNpcCharacter(
      Era.NextGeneration,
      2,
      NpcType.Major,
      CharacterType.Starfleet,
    );
    character.jobAssignment = 'Ship physician';
    NpcGenerator.assignRank(
      character,
      makeSpec({ id: Specialization.MedicalDoctor }),
    );

    expect(character.rank?.id).toBe(Rank.Commander);
    expect(character.jobAssignment).toBe('Ship physician');
  });
});
