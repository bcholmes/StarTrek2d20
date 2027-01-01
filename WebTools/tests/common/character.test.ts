import { describe, expect, jest, test } from '@jest/globals';
import {
  AlliedMilitaryDetails,
  CareerEventStep,
  CareerStep,
  Character,
  CharacterAdvancementStep,
  CharacterRank,
  EducationStep,
  EnvironmentStep,
  FinishingStep,
  GovernmentDetails,
  ImageConfig,
  NpcGenerationStep,
  OtherDetails,
  Promotion,
  ReputationChangeStep,
  SpeciesAbilityOptions,
  SpeciesStep,
  SupportingStep,
  UpbringingStep,
} from '../../src/common/character';
import { Stereotype } from '../../src/common/construct';
import { AssemblyContext } from '../../src/common/characterAssembly';
import {
  LogEntry,
  LogValueEntry,
  ValueUseType,
} from '../../src/common/logEntry';
import { CharacterAdvancementChoice } from '../../src/modify/model/characterAdvancementChoice';
import { ModificationType } from '../../src/modify/model/modificationType';
import { SelectedTalent } from '../../src/common/selectedTalent';
import { SpecialWeapon } from '../../src/common/specialWeapon';
import { CharacterType } from '../../src/common/characterType';
import { Specialization } from '../../src/common/specializationEnum';
import { Attribute } from '../../src/helpers/attributes';
import { Department } from '../../src/helpers/department';
import {
  AlliedMilitary,
  AlliedMilitaryType,
} from '../../src/helpers/alliedMilitary';
import { Government, Polity } from '../../src/helpers/governments';
import { Era } from '../../src/helpers/erasEnum';
import { Rank } from '../../src/helpers/ranks';
import { Role } from '../../src/helpers/roles';
import { Species } from '../../src/helpers/speciesEnum';
import {
  SpeciesAbilityChoice,
  SpeciesAbilityList,
} from '../../src/helpers/speciesAbility';
import { TALENT_NAME_WARRIORS_SPIRIT } from '../../src/helpers/talents';
import { Environment } from '../../src/helpers/environments';
import { Track } from '../../src/helpers/trackEnum';
import { Career } from '../../src/helpers/careerEnum';
import { NpcType } from '../../src/npc/model/npcType';
import { EquipmentModel, EquipmentType } from '../../src/helpers/equipment';
import { BorgImplantType } from '../../src/helpers/borgImplant';
import { PersonalWeapons, PersonalWeaponType } from '../../src/helpers/weapons';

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

const makeCharacter = (stereotype: Stereotype): Character => {
  const character = new Character();
  character.stereotype = stereotype;
  character.improvements = [];
  character.legacyMode = false;
  return character;
};

const withTalents = (character: Character, talents: SelectedTalent[]) => {
  Object.defineProperty(character, 'talents', {
    configurable: true,
    get: () => talents,
  });
  return character;
};

const withSpeciesFocuses = (character: Character, focuses: string[]) => {
  const speciesStep = new SpeciesStep(Species.Human);
  speciesStep.abilityOptions = new SpeciesAbilityOptions();
  speciesStep.abilityOptions.focuses = focuses;
  character.speciesStep = speciesStep;
  return character;
};

describe('Character', () => {
  describe('copy', () => {
    test('copies the primary role', () => {
      const character = new Character();
      character.role = Role.ScienceOfficer;

      const result = character.copy();

      expect(result.role).toBe(Role.ScienceOfficer);
    });

    test('copies the secondary role', () => {
      const character = new Character();
      character.role = Role.ScienceOfficer;
      character.secondaryRole = Role.ChiefMedicalOfficer;

      const result = character.copy();

      expect(result.role).toBe(Role.ScienceOfficer);
      expect(result.secondaryRole).toBe(Role.ChiefMedicalOfficer);
    });
  });

  describe('value assemblies', () => {
    test('assembles main values with their contexts', () => {
      const character = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      const environment = new EnvironmentStep(Environment.Homeworld);
      environment.value = 'Duty';
      const education = new EducationStep(Track.Command);
      education.value = 'Curiosity';
      const career = new CareerStep(Career.Experienced);
      career.value = 'Serve';
      const finishing = new FinishingStep();
      finishing.value = 'Never Give Up';
      character.environmentStep = environment;
      character.educationStep = education;
      character.careerStep = career;
      character.finishingStep = finishing;

      const valued = new SelectedTalent('Bold');
      valued.value = 'Courage';
      const blank = new SelectedTalent('Cautious');
      blank.value = '';
      withTalents(character, [valued, blank]);

      expect(character.values).toEqual([
        'Duty',
        'Curiosity',
        'Serve',
        'Never Give Up',
        'Courage',
      ]);
      expect(character.valueAssemblies.map((a) => a.context)).toEqual([
        AssemblyContext.Environment,
        AssemblyContext.Education,
        AssemblyContext.Career,
        AssemblyContext.FinishingTouches,
        AssemblyContext.Talent,
      ]);
      expect(character.valueAssemblies[4].contextIndex).toBe(0);
    });

    test('assembles supporting values', () => {
      const character = withTalents(
        makeCharacter(Stereotype.SupportingCharacter),
        [],
      );
      const supporting = new SupportingStep();
      supporting.value = 'Compassion';
      character.supportingStep = supporting;

      expect(character.values).toEqual(['Compassion']);
      expect(character.valueAssemblies[0].context).toBe(
        AssemblyContext.Supporting,
      );
    });

    test('returns NPC values without assembly', () => {
      const character = makeCharacter(Stereotype.Npc);
      const generation = new NpcGenerationStep(NpcType.Notable);
      generation.values = ['Logic', ''];
      character.npcGenerationStep = generation;

      expect(character.values).toEqual(['Logic', '']);
    });

    test('replaces and appends values through advancements', () => {
      const character = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      const environment = new EnvironmentStep(Environment.Homeworld);
      environment.value = 'Old';
      character.environmentStep = environment;

      const replace = new CharacterAdvancementStep();
      replace.choice = CharacterAdvancementChoice.Value;
      replace.removeValue = 'Old';
      replace.value = 'New';
      const append = new CharacterAdvancementStep();
      append.choice = CharacterAdvancementChoice.Value;
      append.removeValue = 'Absent';
      append.value = 'Extra';
      character.improvements = [replace, append];

      expect(character.values).toEqual(['New', 'Extra']);
      expect(character.valueAssemblies.map((a) => a.context)).toEqual([
        AssemblyContext.Improvement,
        AssemblyContext.Improvement,
      ]);
      expect(character.valueAssemblies[0].contextIndex).toBe(0);
      expect(character.valueAssemblies[1].contextIndex).toBe(1);
    });

    test('replaces challenged log values and skips unusable entries', () => {
      const character = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      const environment = new EnvironmentStep(Environment.Homeworld);
      environment.value = 'Old';
      character.environmentStep = environment;

      const log = new LogEntry(1);
      log.valuesUsed = [
        new LogValueEntry('Old', ValueUseType.Challenged, 'New'),
        new LogValueEntry('NoNew', ValueUseType.Challenged),
        new LogValueEntry(
          'Positive',
          ValueUseType.UsedPositively,
          'Should not appear',
        ),
      ];
      character.improvements = [log];

      expect(character.values).toEqual(['New']);
      expect(character.valueAssemblies[0].context).toBe(
        AssemblyContext.Improvement,
      );
      expect(character.valueAssemblies[0].index).toBe(0);
    });
  });

  describe('focus assemblies', () => {
    test('assembles main focuses with their contexts', () => {
      const character = withSpeciesFocuses(
        makeCharacter(Stereotype.MainCharacter),
        ['Navigation, Spaceflight', ''],
      );
      character.upbringingStep = { focus: 'Curiosity' } as any;
      const education = new EducationStep(Track.Command);
      education.focuses = ['Engineering', ''];
      character.educationStep = education;
      character.careerEvents = [
        { focus: 'Survival' } as any,
        { focus: '' } as any,
      ];
      const talent = new SelectedTalent('Bold');
      talent.focuses = ['   ', 'Teamwork'];
      withTalents(character, [talent]);

      expect(character.focuses).toEqual([
        'Navigation, Spaceflight',
        'Curiosity',
        'Engineering',
        'Survival',
        'Teamwork',
      ]);
      expect(character.focusAssemblies.map((f) => f.context)).toEqual([
        AssemblyContext.SpeciesAbility,
        AssemblyContext.EarlyOutlook,
        AssemblyContext.Education,
        AssemblyContext.CareerEvent,
        AssemblyContext.Talent,
      ]);
    });

    test('replaces main focuses with legacy focuses in legacy mode', () => {
      const character = withSpeciesFocuses(
        makeCharacter(Stereotype.MainCharacter),
        ['Navigation'],
      );
      character.upbringingStep = { focus: 'Curiosity' } as any;
      character.focusValues = ['Legacy A', 'Legacy B'];
      character.legacyMode = true;
      const talent = new SelectedTalent('Bold');
      talent.focuses = ['Teamwork'];
      withTalents(character, [talent]);

      expect(character.focuses).toEqual(['Legacy A', 'Legacy B']);
      expect(character.focusAssemblies.map((f) => f.context)).toEqual([
        AssemblyContext.Legacy,
        AssemblyContext.Legacy,
      ]);
    });

    test('assembles supporting focuses with blank filtering', () => {
      const character = withSpeciesFocuses(
        makeCharacter(Stereotype.SupportingCharacter),
        ['Navigation', ''],
      );
      const supporting = new SupportingStep();
      supporting.focuses = ['Diplomacy', '  ', ''];
      character.supportingStep = supporting;
      withTalents(character, []);

      expect(character.focuses).toEqual(['Navigation', 'Diplomacy']);
      expect(character.focusAssemblies.map((f) => f.context)).toEqual([
        AssemblyContext.SpeciesAbility,
        AssemblyContext.Supporting,
      ]);
    });

    test('assembles NPC focuses with blank filtering', () => {
      const character = withSpeciesFocuses(makeCharacter(Stereotype.Npc), [
        'Navigation',
        '',
      ]);
      const generation = new NpcGenerationStep(NpcType.Notable);
      generation.focuses = ['Meditation', '  ', ''];
      character.npcGenerationStep = generation;

      expect(character.focuses).toEqual(['Navigation', 'Meditation']);
      expect(character.focusAssemblies.map((f) => f.context)).toEqual([
        AssemblyContext.SpeciesAbility,
        AssemblyContext.Npc,
      ]);
    });

    test('replaces and appends focuses through advancements', () => {
      const character = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      character.upbringingStep = { focus: 'Old' } as any;

      const replace = new CharacterAdvancementStep();
      replace.choice = CharacterAdvancementChoice.Focus;
      replace.removeValue = 'Old';
      replace.value = 'New';
      const append = new CharacterAdvancementStep();
      append.choice = CharacterAdvancementChoice.Focus;
      append.value = 'Extra';
      character.improvements = [replace, append];

      expect(character.focuses).toEqual(['New', 'Extra']);
      expect(character.focusAssemblies.map((f) => f.context)).toEqual([
        AssemblyContext.Improvement,
        AssemblyContext.Improvement,
      ]);
    });
  });

  describe('detail value classes', () => {
    test('OtherDetails exposes a name and no type', () => {
      const details = new OtherDetails('Custom thing');
      expect(details.name).toBe('Custom thing');
      expect(details.type).toBeUndefined();
    });

    test('AlliedMilitaryDetails resolves names for custom and known militaries', () => {
      const custom = new AlliedMilitary(
        'Custom Military',
        AlliedMilitaryType.Other,
        [],
      );
      expect(new AlliedMilitaryDetails(custom, 'My Military').name).toBe(
        'My Military',
      );
      expect(new AlliedMilitaryDetails(custom, '').name).toBe(
        'Custom Military',
      );

      const maco = new AlliedMilitary('MACO', AlliedMilitaryType.Maco, []);
      expect(new AlliedMilitaryDetails(maco, 'ignored').name).toBe('MACO');
      expect(new AlliedMilitaryDetails(maco, '').type).toBe(
        AlliedMilitaryType.Maco,
      );
    });

    test('GovernmentDetails resolves names for custom and known polities', () => {
      const custom = new Government('Custom Government', Polity.Other);
      expect(new GovernmentDetails(custom, 'My Government').name).toBe(
        'My Government',
      );
      expect(new GovernmentDetails(custom, '').name).toBe('Custom Government');

      const klingon = new Government('Klingon', Polity.Klingon);
      expect(new GovernmentDetails(klingon, 'ignored').name).toBe('Klingon');
      expect(new GovernmentDetails(klingon, '').type).toBe(Polity.Klingon);
    });

    test('CharacterRank localizes known ranks and falls back otherwise', () => {
      const known = new CharacterRank('Captain', Rank.Captain);
      expect(known.localizedName).toBe('Captain');
      expect(typeof known.localizedAbbreviation).toBe('string');

      const unknown = new CharacterRank('Custom rank');
      expect(unknown.localizedName).toBe('Custom rank');
      expect(unknown.localizedAbbreviation).toBe('Custom rank');
    });

    test('Promotion copies its rank and type', () => {
      const rank = new CharacterRank('Captain', Rank.Captain);
      const promotion = new Promotion(rank, ModificationType.Demotion);
      const copy = promotion.copy();
      expect(copy).not.toBe(promotion);
      expect(copy.rank).toBe(rank);
      expect(copy.type).toBe(ModificationType.Demotion);

      expect(new Promotion(rank).type).toBe(ModificationType.Promotion);
    });

    test('ImageConfig exposes bytes, a data URL, and a copy', () => {
      const image = new ImageConfig('image/png', 'aGVsbG8=');
      expect(Array.from(image.imageBytes)).toEqual([104, 101, 108, 108, 111]);
      expect(image.dataUrl).toBe('data:image/png;base64,aGVsbG8=');

      const copy = image.copy();
      expect(copy).not.toBe(image);
      expect(copy.type).toBe('image/png');
      expect(copy.contents).toBe('aGVsbG8=');
    });
  });

  describe('step copies', () => {
    test('SupportingStep copies every field', () => {
      const step = new SupportingStep();
      step.focuses = ['Navigation'];
      step.attributes = [Attribute.Daring];
      step.disciplines = [Department.Security];
      step.supervisory = true;
      step.value = 'Duty';

      const copy = step.copy();
      expect(copy).not.toBe(step);
      expect(copy.focuses).toEqual(['Navigation']);
      expect(copy.focuses).not.toBe(step.focuses);
      expect(copy.attributes).toEqual([Attribute.Daring]);
      expect(copy.disciplines).toEqual([Department.Security]);
      expect(copy.supervisory).toBe(true);
      expect(copy.value).toBe('Duty');
    });

    test('ReputationChangeStep copies its reputation', () => {
      const step = new ReputationChangeStep(2);
      const copy = step.copy();
      expect(copy).not.toBe(step);
      expect(copy.reputation).toBe(2);
    });

    test('CharacterAdvancementStep copies talents and scalar values', () => {
      const talent = new SelectedTalent('Bold');
      talent.focuses = ['Navigation'];
      const withTalent = new CharacterAdvancementStep();
      withTalent.choice = CharacterAdvancementChoice.Talent;
      withTalent.value = talent;
      withTalent.removeValue = talent;
      withTalent.log = 3;
      withTalent.logCallback = 4;

      const talentCopy = withTalent.copy();
      expect(talentCopy.value).not.toBe(talent);
      expect((talentCopy.value as SelectedTalent).focuses).toEqual([
        'Navigation',
      ]);
      expect(talentCopy.log).toBe(3);
      expect(talentCopy.logCallback).toBe(4);

      const scalar = new CharacterAdvancementStep();
      scalar.choice = CharacterAdvancementChoice.Attribute;
      scalar.value = Attribute.Daring;
      scalar.removeValue = Attribute.Control;
      const scalarCopy = scalar.copy();
      expect(scalarCopy.value).toBe(Attribute.Daring);
      expect(scalarCopy.removeValue).toBe(Attribute.Control);
    });

    test('CareerStep copies with and without a talent', () => {
      const step = new CareerStep(Career.Experienced);
      step.value = 'Serve';
      step.talentDeferred = true;
      const withoutTalent = step.copy();
      expect(withoutTalent.career).toBe(Career.Experienced);
      expect(withoutTalent.value).toBe('Serve');
      expect(withoutTalent.talentDeferred).toBe(true);
      expect(withoutTalent.talent).toBeNull();

      const talent = new SelectedTalent('Bold');
      step.talent = talent;
      const withTalent = step.copy();
      expect(withTalent.talent).not.toBe(talent);
      expect(withTalent.talent?.talent).toBe('Bold');
    });

    test('SpeciesAbilityOptions copies its collections', () => {
      const options = new SpeciesAbilityOptions();
      options.focuses = ['Navigation'];
      options.implants = [BorgImplantType.ExoPlating];
      options.choice = SpeciesAbilityChoice.Choice1;

      const copy = options.copy();
      expect(copy).not.toBe(options);
      expect(copy.focuses).toEqual(['Navigation']);
      expect(copy.focuses).not.toBe(options.focuses);
      expect(copy.implants).toEqual([BorgImplantType.ExoPlating]);
      expect(copy.choice).toBe(SpeciesAbilityChoice.Choice1);
    });

    test('FinishingStep copies with and without a talent', () => {
      const step = new FinishingStep();
      step.attributes = [Attribute.Daring];
      step.disciplines = [Department.Command];
      step.value = 'Duty';
      const withoutTalent = step.copy();
      expect(withoutTalent.attributes).toEqual([Attribute.Daring]);
      expect(withoutTalent.value).toBe('Duty');

      const talent = new SelectedTalent('Bold');
      step.talent = talent;
      const withTalent = step.copy();
      expect(withTalent.talent).not.toBe(talent);
      expect(withTalent.talent?.talent).toBe('Bold');
    });

    test('CareerEventStep copies every field', () => {
      const step = new CareerEventStep(7);
      step.attribute = Attribute.Daring;
      step.discipline = Department.Security;
      step.focus = 'Navigation';
      step.trait = 'Tough';
      step.notes = 'notes';
      const copy = step.copy();
      expect(copy.id).toBe(7);
      expect(copy.attribute).toBe(Attribute.Daring);
      expect(copy.discipline).toBe(Department.Security);
      expect(copy.focus).toBe('Navigation');
      expect(copy.trait).toBe('Tough');
      expect(copy.notes).toBe('notes');
    });

    test('NpcGenerationStep copies every field', () => {
      const step = new NpcGenerationStep(NpcType.Major);
      step.specialization = Specialization.Captain;
      step.enlisted = true;
      step.values = ['Duty'];
      step.talents = [new SelectedTalent('Bold')];
      step.attributes = [1, 2, 3, 4, 5, 6];
      step.departments = [1, 1, 1, 1, 1, 1];
      step.focuses = ['Navigation'];
      step.equipment = [EquipmentType.MedKit];
      step.weapons = [PersonalWeaponType.Phaser1];

      const copy = step.copy();
      expect(copy.type).toBe(NpcType.Major);
      expect(copy.specialization).toBe(Specialization.Captain);
      expect(copy.enlisted).toBe(true);
      expect(copy.values).toEqual(['Duty']);
      expect(copy.talents[0]).not.toBe(step.talents[0]);
      expect(copy.attributes).toEqual([1, 2, 3, 4, 5, 6]);
      expect(copy.departments).toEqual([1, 1, 1, 1, 1, 1]);
      expect(copy.focuses).toEqual(['Navigation']);
      expect(copy.equipment).toEqual([EquipmentType.MedKit]);
      expect(copy.weapons).toEqual([PersonalWeaponType.Phaser1]);
    });
  });

  describe('SpeciesStep', () => {
    test('isAttributeSelectionComplete counts attributes minus decrements', () => {
      const step = new SpeciesStep(Species.Human);
      expect(step.isAttributeSelectionComplete).toBe(false);
      step.attributes = [Attribute.Daring, Attribute.Fitness, Attribute.Reason];
      expect(step.isAttributeSelectionComplete).toBe(true);
      step.decrementAttributes = [Attribute.Control];
      expect(step.isAttributeSelectionComplete).toBe(false);
      step.attributes = [
        Attribute.Daring,
        Attribute.Fitness,
        Attribute.Reason,
        Attribute.Control,
      ];
      expect(step.isAttributeSelectionComplete).toBe(true);
    });

    test('localizedName handles custom, mixed, and original species', () => {
      const custom = new SpeciesStep(Species.Custom);
      custom.customSpeciesName = 'My Species';
      expect(custom.localizedName).toBe('My Species');

      const standard = new SpeciesStep(Species.Human);
      expect(standard.localizedName).toBe('Human');

      const mixed = new SpeciesStep(Species.Human);
      mixed.mixedSpecies = Species.Vulcan;
      expect(mixed.localizedName).toContain('Human / Vulcan');

      const originalCustom = new SpeciesStep(Species.Human);
      originalCustom.originalSpecies = Species.Custom;
      originalCustom.customSpeciesName = 'Old Species';
      expect(originalCustom.localizedName).toContain('Old Species');

      const originalKnown = new SpeciesStep(Species.Human);
      originalKnown.originalSpecies = Species.Vulcan;
      expect(originalKnown.localizedName).toContain('originally Vulcan');
    });

    test('abilityDisplayName reflects presence and choice', () => {
      const step = new SpeciesStep(Species.Human);
      expect(step.abilityDisplayName).toBeUndefined();

      step.ability = SpeciesAbilityList.instance.getBySpecies(Species.Human);
      expect(step.abilityDisplayName).toBe(step.ability.name);

      step.abilityOptions = new SpeciesAbilityOptions();
      step.abilityOptions.choice = SpeciesAbilityChoice.Choice1;
      expect(step.abilityDisplayName).toContain(step.ability.name);
      expect(step.abilityDisplayName).toContain('(');
    });

    test('copy duplicates attributes, talent, ability, and options', () => {
      const step = new SpeciesStep(Species.Human);
      step.attributes = [Attribute.Daring];
      step.decrementAttributes = [Attribute.Control];
      step.talentDeferred = true;
      step.mixedSpecies = Species.Vulcan;
      step.originalSpecies = Species.Andorian;
      step.customSpeciesName = 'Custom';
      step.talent = new SelectedTalent('Bold');
      step.ability = SpeciesAbilityList.instance.getBySpecies(Species.Human);
      step.abilityOptions = new SpeciesAbilityOptions();

      const copy = step.copy();
      expect(copy).not.toBe(step);
      expect(copy.attributes).toEqual([Attribute.Daring]);
      expect(copy.attributes).not.toBe(step.attributes);
      expect(copy.decrementAttributes).toEqual([Attribute.Control]);
      expect(copy.talent).not.toBe(step.talent);
      expect(copy.ability).toBe(step.ability);
      expect(copy.abilityOptions).not.toBe(step.abilityOptions);
      expect(copy.mixedSpecies).toBe(Species.Vulcan);
      expect(copy.originalSpecies).toBe(Species.Andorian);
      expect(copy.customSpeciesName).toBe('Custom');
    });
  });

  describe('UpbringingStep', () => {
    const upbringing = {
      name: 'Rural',
      localizedName: 'Rural',
      attributeAcceptPlus2: Attribute.Daring,
      attributeAcceptPlus1: Attribute.Fitness,
      attributeRebelPlus2: Attribute.Control,
      attributeRebelPlus1: Attribute.Reason,
    } as any;

    test('attributes follow acceptance or rebellion', () => {
      const accepted = new UpbringingStep(upbringing, true);
      expect(accepted.attributes).toEqual([
        Attribute.Daring,
        Attribute.Fitness,
      ]);

      const rebel = new UpbringingStep(upbringing, false);
      expect(rebel.attributes).toEqual([Attribute.Control, Attribute.Reason]);
    });

    test('descriptions and copy preserve the step', () => {
      const step = new UpbringingStep(upbringing, false);
      step.discipline = Department.Security;
      step.focus = 'Navigation';
      step.talent = new SelectedTalent('Bold');
      step.talentDeferred = true;
      step.notes = 'notes';

      expect(step.description).toBe('Rural (R)');
      expect(step.localizedDescription).toBe('Rural (R)');

      const copy = step.copy();
      expect(copy).not.toBe(step);
      expect(copy.acceptedUpbringing).toBe(false);
      expect(copy.discipline).toBe(Department.Security);
      expect(copy.focus).toBe('Navigation');
      expect(copy.talent).not.toBe(step.talent);
      expect(copy.talentDeferred).toBe(true);
      expect(copy.notes).toBe('notes');
    });
  });

  describe('reputation and assignments', () => {
    test('reputation depends on version, talent, and adjustments', () => {
      const firstEdition = makeCharacter(Stereotype.MainCharacter);
      firstEdition.version = 1;
      expect(firstEdition.reputation).toBe(10);

      const secondEdition = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      secondEdition.version = 2;
      expect(secondEdition.reputation).toBe(3);

      withTalents(secondEdition, [new SelectedTalent('Prestigious Career')]);
      expect(secondEdition.reputation).toBe(4);

      // Reputation can't go above 5, so the +2 caps at 5 before the -1.
      secondEdition.improvements = [
        new ReputationChangeStep(2),
        new ReputationChangeStep(-1),
      ];
      expect(secondEdition.reputation).toBe(4);
    });

    test('reputation stays between 0 and 5', () => {
      const character = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [],
      );
      character.version = 2;

      character.improvements = [
        new ReputationChangeStep(-5),
        new ReputationChangeStep(1),
      ];
      expect(character.reputation).toBe(1);

      character.improvements = [new ReputationChangeStep(4)];
      expect(character.reputation).toBe(5);
    });

    test('enlisted comes from the NPC step or education', () => {
      const npc = makeCharacter(Stereotype.Npc);
      npc.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      npc.npcGenerationStep.enlisted = true;
      expect(npc.enlisted).toBe(true);

      const main = makeCharacter(Stereotype.MainCharacter);
      expect(main.enlisted).toBe(false);

      const educated = makeCharacter(Stereotype.MainCharacter);
      educated.educationStep = new EducationStep(Track.Command, true);
      expect(educated.enlisted).toBe(true);

      const educatedCivilian = makeCharacter(Stereotype.MainCharacter);
      educatedCivilian.educationStep = new EducationStep(Track.Command);
      expect(educatedCivilian.enlisted).toBe(false);
    });

    test('assignment getters combine roles, jobs, and ships', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.role = Role.ScienceOfficer;
      character.secondaryRole = Role.ChiefMedicalOfficer;
      character.assignedShip = 'USS Enterprise';

      expect(character.assignmentWithoutShip).toContain('/');
      expect(character.assignment).toContain('/');
      expect(character.assignment).toContain(', USS Enterprise');
      expect(character.localizedAssignment).toContain('/');
      expect(character.localizedAssignment).toContain(', USS Enterprise');

      const job = makeCharacter(Stereotype.MainCharacter);
      job.jobAssignment = 'Bartender';
      job.assignedShip = 'Deep Space 9';
      expect(job.assignmentWithoutShip).toBe('Bartender');
      expect(job.assignment).toBe('Bartender, Deep Space 9');

      const shipOnly = makeCharacter(Stereotype.MainCharacter);
      shipOnly.assignedShip = 'USS Voyager';
      expect(shipOnly.assignment).toBe('USS Voyager');
    });

    test('mementos are empty', () => {
      expect(makeCharacter(Stereotype.MainCharacter).mementos).toEqual([]);
    });
  });

  describe('attributes and departments', () => {
    const attributeImprovement = (value: Attribute, removeValue: Attribute) => {
      const step = new CharacterAdvancementStep();
      step.choice = CharacterAdvancementChoice.Attribute;
      step.value = value;
      step.removeValue = removeValue;
      return step;
    };

    test('main character attributes combine every step', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.speciesStep = new SpeciesStep(Species.Human);
      character.speciesStep.attributes = [Attribute.Daring];
      character.speciesStep.decrementAttributes = [Attribute.Control];
      character.environmentStep = new EnvironmentStep(Environment.Homeworld);
      character.environmentStep.attribute = Attribute.Fitness;
      character.upbringingStep = new UpbringingStep(
        {
          attributeAcceptPlus2: Attribute.Reason,
          attributeAcceptPlus1: Attribute.Insight,
          attributeRebelPlus2: Attribute.Presence,
          attributeRebelPlus1: Attribute.Control,
        } as any,
        true,
      );
      character.educationStep = new EducationStep(Track.Command);
      character.educationStep.attributes = [Attribute.Presence];
      character.educationStep.decrementAttributes = [Attribute.Control];
      character.careerEvents = [new CareerEventStep(1)];
      character.careerEvents[0].attribute = Attribute.Daring;
      character.finishingStep = new FinishingStep();
      character.finishingStep.attributes = [Attribute.Reason];
      character.improvements = [
        attributeImprovement(Attribute.Daring, Attribute.Control),
      ];

      expect(character.attributes).toEqual([4, 10, 8, 8, 8, 10]);
      expect(character.attributeTotal).toBe(48);
    });

    test('NPC attributes start at seven and add species and generation bonuses', () => {
      const character = makeCharacter(Stereotype.Npc);
      character.speciesStep = new SpeciesStep(Species.Human);
      character.speciesStep.attributes = [Attribute.Daring];
      character.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      character.npcGenerationStep.attributes = [0, 2, 0, 0, 0, 0];

      expect(character.attributes).toEqual([7, 10, 7, 7, 7, 7]);
    });

    test('supporting attributes use age values with species modifiers', () => {
      const character = makeCharacter(Stereotype.SupportingCharacter);
      character.speciesStep = new SpeciesStep(Species.Human);
      character.speciesStep.attributes = [Attribute.Daring];
      character.supportingStep = new SupportingStep();

      expect(character.attributes).toEqual([10, 10, 9, 8, 8, 7]);

      character.version = 2;
      character.supportingStep.supervisory = true;
      expect(character.attributes).toEqual([10, 11, 9, 9, 8, 8]);
    });

    test('legacy main characters use stored attribute values', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.legacyMode = true;
      character.attributeValues = [1, 2, 3, 4, 5, 6];

      expect(character.attributes).toEqual([1, 2, 3, 4, 5, 6]);
    });

    const departmentImprovement = (
      value: Department,
      removeValue: Department,
    ) => {
      const step = new CharacterAdvancementStep();
      step.choice = CharacterAdvancementChoice.Department;
      step.value = value;
      step.removeValue = removeValue;
      return step;
    };

    test('main character departments combine every step', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.environmentStep = new EnvironmentStep(Environment.Homeworld);
      character.environmentStep.discipline = Department.Security;
      character.upbringingStep = new UpbringingStep({} as any, true);
      character.upbringingStep.discipline = Department.Command;
      character.educationStep = new EducationStep(Track.Command);
      character.educationStep.primaryDiscipline = Department.Science;
      character.educationStep.decrementDisciplines = [Department.Command];
      character.educationStep.disciplines = [Department.Conn];
      character.careerEvents = [new CareerEventStep(1)];
      character.careerEvents[0].discipline = Department.Engineering;
      character.finishingStep = new FinishingStep();
      character.finishingStep.disciplines = [Department.Medicine];

      expect(character.departments).toEqual([1, 2, 2, 2, 3, 2]);
      expect(character.skillTotal).toBe(12);
    });

    test('department improvements adjust departments', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.improvements = [
        departmentImprovement(Department.Science, Department.Command),
      ];

      expect(character.departments).toEqual([0, 1, 1, 1, 2, 1]);
    });

    test('NPC departments honor Intensive Training', () => {
      const character = makeCharacter(Stereotype.Npc);
      character.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      character.npcGenerationStep.departments = [0, 1, 0, 0, 0, 0];

      expect(character.departments).toEqual([0, 1, 0, 0, 0, 0]);

      withTalents(character, [
        new SelectedTalent('Intensive Training (Special Rule)'),
      ]);
      expect(character.departments).toEqual([1, 1, 1, 1, 1, 1]);
    });

    test('legacy main departments use skills and Intensive Training', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.legacyMode = true;
      character.skills = [0, 1, 2, 3, 4, 5];

      expect(character.departments).toEqual([0, 1, 2, 3, 4, 5]);

      withTalents(character, [
        new SelectedTalent('Intensive Training (Special Rule)'),
      ]);
      expect(character.departments).toEqual([1, 1, 2, 3, 4, 5]);
    });

    test('supporting departments use age values and supervisory arrays', () => {
      const character = makeCharacter(Stereotype.SupportingCharacter);
      character.supportingStep = new SupportingStep();
      expect(character.departments).toEqual([4, 3, 2, 2, 1, 1]);

      character.version = 2;
      character.supportingStep.supervisory = true;
      expect(character.departments).toEqual([4, 4, 3, 2, 2, 1]);
    });
  });

  describe('tracks, threat, and stress', () => {
    test('personal threat presence and value depend on NPC type and edition', () => {
      const major = makeCharacter(Stereotype.Npc);
      major.version = 2;
      major.npcGenerationStep = new NpcGenerationStep(NpcType.Major);
      major.npcGenerationStep.values = ['Duty'];
      expect(major.isPersonalThreatTrackPresent).toBe(true);
      expect(major.personalThreat).toBe(7);

      const notable = makeCharacter(Stereotype.Npc);
      notable.version = 2;
      notable.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      expect(notable.isPersonalThreatTrackPresent).toBe(true);
      expect(notable.personalThreat).toBe(3);

      const minor = makeCharacter(Stereotype.Npc);
      minor.version = 2;
      minor.npcGenerationStep = new NpcGenerationStep(NpcType.Minor);
      expect(minor.isPersonalThreatTrackPresent).toBe(false);
      expect(minor.personalThreat).toBe(0);

      const firstEdition = makeCharacter(Stereotype.Npc);
      firstEdition.version = 1;
      firstEdition.npcGenerationStep = new NpcGenerationStep(NpcType.Major);
      expect(firstEdition.isPersonalThreatTrackPresent).toBe(false);
    });

    test('stress track presence depends on edition and stereotype', () => {
      const firstEdition = makeCharacter(Stereotype.Npc);
      firstEdition.version = 1;
      expect(firstEdition.isStressTrackPresent).toBe(true);

      expect(makeCharacter(Stereotype.MainCharacter).isStressTrackPresent).toBe(
        true,
      );

      const supporting = makeCharacter(Stereotype.SupportingCharacter);
      supporting.version = 2;
      supporting.supportingStep = new SupportingStep();
      supporting.supportingStep.value = 'Duty';
      expect(supporting.isStressTrackPresent).toBe(1);

      const npc = makeCharacter(Stereotype.Npc);
      npc.version = 2;
      expect(npc.isStressTrackPresent).toBe(false);

      const other = makeCharacter(Stereotype.Starship);
      other.version = 2;
      expect(other.isStressTrackPresent).toBe(false);
    });

    test('supporting stress halves or zeroes out with values', () => {
      const oneValue = makeCharacter(Stereotype.SupportingCharacter);
      oneValue.version = 2;
      oneValue.speciesStep = new SpeciesStep(Species.Human);
      oneValue.supportingStep = new SupportingStep();
      oneValue.supportingStep.value = 'Duty';
      expect(oneValue.stress).toBe(5);

      const noValue = makeCharacter(Stereotype.SupportingCharacter);
      noValue.version = 2;
      noValue.speciesStep = new SpeciesStep(Species.Human);
      noValue.supportingStep = new SupportingStep();
      expect(noValue.stress).toBe(0);
    });

    test('supervisory supporting stress is not reduced by value count', () => {
      const oneValue = makeCharacter(Stereotype.SupportingCharacter);
      oneValue.version = 2;
      oneValue.speciesStep = new SpeciesStep(Species.Human);
      oneValue.supportingStep = new SupportingStep();
      oneValue.supportingStep.value = 'Duty';
      oneValue.supportingStep.supervisory = true;
      expect(oneValue.stress).toBe(9);

      const noValue = makeCharacter(Stereotype.SupportingCharacter);
      noValue.version = 2;
      noValue.speciesStep = new SpeciesStep(Species.Human);
      noValue.supportingStep = new SupportingStep();
      noValue.supportingStep.supervisory = true;
      expect(noValue.stress).toBe(9);
    });

    test('first edition stress adds the security department', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.version = 1;
      expect(character.stress).toBe(8);
    });

    test('species abilities adjust stress', () => {
      const vulcan = makeCharacter(Stereotype.MainCharacter);
      vulcan.version = 2;
      vulcan.speciesStep = new SpeciesStep(Species.Vulcan);
      vulcan.environmentStep = new EnvironmentStep(Environment.Homeworld);
      vulcan.environmentStep.attribute = Attribute.Fitness;
      expect(vulcan.stress).toBe(7);

      const pakled = makeCharacter(Stereotype.MainCharacter);
      pakled.version = 2;
      pakled.speciesStep = new SpeciesStep(Species.Pakled);
      pakled.speciesStep.ability = {} as any;
      expect(pakled.stress).toBe(10);
    });

    test('Resolute and Tough talents adjust stress per edition', () => {
      const resoluteV1 = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Resolute'),
      ]);
      resoluteV1.version = 1;
      expect(resoluteV1.stress).toBe(11);

      const resoluteV2 = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Resolute'),
      ]);
      resoluteV2.version = 2;
      expect(resoluteV2.stress).toBe(8);

      const tough = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Tough'),
      ]);
      tough.version = 2;
      expect(tough.stress).toBe(9);
    });

    test('division maps roles, specializations, engineers, and tracks', () => {
      const nonStarfleet = makeCharacter(Stereotype.MainCharacter);
      nonStarfleet.type = CharacterType.Civilian;
      expect(nonStarfleet.division).toBeNull();

      const commandRole = makeCharacter(Stereotype.MainCharacter);
      commandRole.role = Role.CommandingOfficer;
      expect(commandRole.division).toBe(0);

      const operationsRole = makeCharacter(Stereotype.MainCharacter);
      operationsRole.role = Role.ChiefEngineer;
      expect(operationsRole.division).toBe(2);

      const scienceRole = makeCharacter(Stereotype.MainCharacter);
      scienceRole.role = Role.ScienceOfficer;
      expect(scienceRole.division).toBe(1);

      const specialization = makeCharacter(Stereotype.MainCharacter);
      specialization.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      specialization.npcGenerationStep.specialization = Specialization.Captain;
      expect(specialization.division).toBe(0);

      const npcOperations = makeCharacter(Stereotype.MainCharacter);
      npcOperations.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      npcOperations.npcGenerationStep.specialization = Specialization.Engineer;
      expect(npcOperations.division).toBe(2);

      const npcScience = makeCharacter(Stereotype.MainCharacter);
      npcScience.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      npcScience.npcGenerationStep.specialization = Specialization.Nurse;
      expect(npcScience.division).toBe(1);

      const engineer = makeCharacter(Stereotype.MainCharacter);
      engineer.jobAssignment = 'Transporter Engineer';
      expect(engineer.division).toBe(2);

      const commandTrack = makeCharacter(Stereotype.MainCharacter);
      commandTrack.educationStep = new EducationStep(Track.Command);
      (commandTrack as any).isEngineer = false;
      expect(commandTrack.division).toBe(0);

      const operationsTrack = makeCharacter(Stereotype.MainCharacter);
      operationsTrack.educationStep = new EducationStep(Track.Operations);
      (operationsTrack as any).isEngineer = false;
      expect(operationsTrack.division).toBe(2);

      const scienceTrack = makeCharacter(Stereotype.MainCharacter);
      scienceTrack.educationStep = new EducationStep(Track.Sciences);
      (scienceTrack as any).isEngineer = false;
      expect(scienceTrack.division).toBe(1);

      const otherTrack = makeCharacter(Stereotype.MainCharacter);
      otherTrack.educationStep = new EducationStep(Track.Laborer);
      (otherTrack as any).isEngineer = false;
      expect(otherTrack.division).toBeNull();

      const noTrack = makeCharacter(Stereotype.MainCharacter);
      (noTrack as any).isEngineer = false;
      expect(noTrack.division).toBeNull();

      const defaultEngineerCheck = makeCharacter(Stereotype.MainCharacter);
      expect(defaultEngineerCheck.division).toBe(2);
    });
  });

  describe('equipment and implants', () => {
    test('base equipment varies by age, type, role, and talents', () => {
      const child = makeCharacter(Stereotype.MainCharacter);
      child.age = { isChild: true, isAdult: false } as any;
      expect(child.baseEquipmentModels).toHaveLength(1);

      const civilian = makeCharacter(Stereotype.MainCharacter);
      civilian.type = CharacterType.Civilian;
      expect(civilian.baseEquipmentModels).toHaveLength(1);

      const klingon = makeCharacter(Stereotype.MainCharacter);
      klingon.type = CharacterType.KlingonWarrior;
      expect(klingon.baseEquipmentModels).toHaveLength(3);

      const starfleet = makeCharacter(Stereotype.MainCharacter);
      starfleet.type = CharacterType.Starfleet;
      expect(starfleet.baseEquipmentModels).toHaveLength(3);

      const medical = makeCharacter(Stereotype.MainCharacter);
      medical.type = CharacterType.Starfleet;
      medical.role = Role.ChiefMedicalOfficer;
      expect(medical.baseEquipmentModels).toHaveLength(4);

      const engineer = makeCharacter(Stereotype.MainCharacter);
      engineer.type = CharacterType.Starfleet;
      engineer.role = Role.ChiefEngineer;
      expect(engineer.baseEquipmentModels).toHaveLength(4);

      const ushaan = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('The Ushaan'),
      ]);
      ushaan.type = CharacterType.Starfleet;
      expect(ushaan.baseEquipmentModels).toHaveLength(4);

      const orionPirate = makeCharacter(Stereotype.Npc);
      orionPirate.speciesStep = new SpeciesStep(Species.Orion);
      orionPirate.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      orionPirate.npcGenerationStep.specialization = Specialization.Pirate;
      expect(orionPirate.baseEquipmentModels).toHaveLength(4);
    });

    test('equipmentModels appends typed and modelled NPC equipment', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.type = CharacterType.Starfleet;
      character.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      character.npcGenerationStep.equipment = [
        EquipmentType.MedKit,
        new EquipmentModel(EquipmentType.Other, 'Thing'),
      ];

      const models = character.equipmentModels;
      expect(models).toHaveLength(5);
      expect(character.equipment).toHaveLength(5);
    });

    test('equipmentAndImplants adds species and talent implants', () => {
      const character = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Bold'),
      ]);
      character.type = CharacterType.Starfleet;
      character.speciesStep = new SpeciesStep(Species.Human);
      character.speciesStep.abilityOptions = new SpeciesAbilityOptions();
      character.speciesStep.abilityOptions.implants = [
        BorgImplantType.ExoPlating,
      ];
      character.talents[0].implants = [BorgImplantType.OcularSensoryEnhancer];

      expect(character.implants).toEqual([
        BorgImplantType.ExoPlating,
        BorgImplantType.OcularSensoryEnhancer,
      ]);
      expect(character.equipmentAndImplants).toHaveLength(5);
    });
  });

  describe('weapons and talents', () => {
    test('getDiceForWeapon adds security only in first edition', () => {
      const weapon = { dice: 2 } as any;
      const v1 = makeCharacter(Stereotype.MainCharacter);
      v1.version = 1;
      v1.skills[Department.Security] = 3;
      expect(v1.getDiceForWeapon(weapon)).toBe(3);

      const v2 = makeCharacter(Stereotype.MainCharacter);
      v2.version = 2;
      expect(v2.getDiceForWeapon(weapon)).toBe(2);
    });

    test('talent rank and name lists consolidate duplicates', () => {
      const character = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Bold'),
        new SelectedTalent('Bold'),
        new SelectedTalent('Tough'),
      ]);

      expect(character.getRankForTalent('Bold')).toBe(2);
      expect(character.getRankForTalent('Missing')).toBe(0);
      expect(character.getTalentNameList()).toEqual(['Bold [Rank 2]', 'Tough']);
      expect(character.getDistinctTalentNameList()).toEqual(['Bold', 'Tough']);
    });

    test('determineWeapons covers unarmed and talent variants', () => {
      const plain = makeCharacter(Stereotype.MainCharacter);
      plain.type = CharacterType.Starfleet;
      expect(plain.determineWeapons()).toHaveLength(2);

      const meanHook = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Mean Right Hook'),
      ]);
      meanHook.type = CharacterType.Starfleet;
      expect(meanHook.determineWeapons()).toHaveLength(2);

      const martialArtist = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [new SelectedTalent('Martial Artist')],
      );
      martialArtist.type = CharacterType.Starfleet;
      expect(martialArtist.determineWeapons()).toHaveLength(2);

      const brute = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Brute Force'),
      ]);
      brute.type = CharacterType.Starfleet;
      expect(brute.determineWeapons()).toHaveLength(2);

      const ushaan = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('The Ushaan'),
      ]);
      ushaan.type = CharacterType.Starfleet;
      expect(ushaan.determineWeapons()).toHaveLength(3);

      const mekLeth = new SelectedTalent(TALENT_NAME_WARRIORS_SPIRIT);
      mekLeth.selection = SpecialWeapon.MekLeth;
      const warrior = withTalents(makeCharacter(Stereotype.MainCharacter), [
        mekLeth,
      ]);
      warrior.type = CharacterType.Other;
      expect(warrior.determineWeapons()).toHaveLength(3);

      const batLeth = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent(TALENT_NAME_WARRIORS_SPIRIT),
      ]);
      batLeth.type = CharacterType.Other;
      expect(batLeth.determineWeapons()).toHaveLength(3);
    });

    test('determineWeapons covers ranks, eras, and character types', () => {
      const senior = makeCharacter(Stereotype.MainCharacter);
      senior.type = CharacterType.Starfleet;
      senior.rankValue = new CharacterRank('Captain', Rank.Captain);
      expect(senior.determineWeapons()).toHaveLength(2);

      const enterprise = makeCharacter(Stereotype.MainCharacter);
      enterprise.type = CharacterType.Starfleet;
      enterprise.era = Era.Enterprise;
      enterprise.version = 2;
      expect(enterprise.determineWeapons()).toHaveLength(2);

      const cadet = makeCharacter(Stereotype.MainCharacter);
      cadet.type = CharacterType.Cadet;
      expect(cadet.determineWeapons()).toHaveLength(2);

      const bajoran = makeCharacter(Stereotype.MainCharacter);
      bajoran.type = CharacterType.AlliedMilitary;
      bajoran.typeDetails = new AlliedMilitaryDetails(
        new AlliedMilitary(
          'Bajoran Militia',
          AlliedMilitaryType.BajoranMilitia,
          [],
        ),
        '',
      );
      expect(bajoran.determineWeapons()).toHaveLength(2);

      const breen = makeCharacter(Stereotype.MainCharacter);
      breen.type = CharacterType.AlliedMilitary;
      breen.speciesStep = new SpeciesStep(Species.Breen);
      expect(breen.determineWeapons()).toHaveLength(4);

      const klingon = makeCharacter(Stereotype.MainCharacter);
      klingon.type = CharacterType.KlingonWarrior;
      expect(klingon.determineWeapons()).toHaveLength(2);

      const pirate = makeCharacter(Stereotype.MainCharacter);
      pirate.type = CharacterType.Other;
      pirate.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      pirate.npcGenerationStep.specialization = Specialization.Pirate;
      expect(pirate.determineWeapons()).toHaveLength(3);

      const romulan = makeCharacter(Stereotype.MainCharacter);
      romulan.type = CharacterType.Other;
      romulan.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      romulan.npcGenerationStep.specialization =
        Specialization.RomulanCenturion;
      expect(romulan.determineWeapons()).toHaveLength(2);

      const tzenkethi = makeCharacter(Stereotype.MainCharacter);
      tzenkethi.type = CharacterType.Other;
      tzenkethi.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      tzenkethi.npcGenerationStep.specialization =
        Specialization.TzenkethiSoldier;
      tzenkethi.rankValue = new CharacterRank('Lor', Rank.LorAA);
      expect(tzenkethi.determineWeapons()).toHaveLength(3);
      tzenkethi.rankValue = new CharacterRank('Ensign', Rank.Ensign);
      expect(tzenkethi.determineWeapons()).toHaveLength(3);

      const extraWeapon = makeCharacter(Stereotype.MainCharacter);
      extraWeapon.type = CharacterType.Starfleet;
      extraWeapon.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      extraWeapon.npcGenerationStep.weapons = [PersonalWeaponType.Phaser1];
      expect(extraWeapon.determineWeapons()).toHaveLength(3);

      const kelpien = makeCharacter(Stereotype.MainCharacter);
      kelpien.type = CharacterType.Other;
      kelpien.speciesStep = new SpeciesStep(Species.Kelpien);
      kelpien.speciesStep.ability = {} as any;
      kelpien.speciesStep.abilityOptions = new SpeciesAbilityOptions();
      kelpien.speciesStep.abilityOptions.choice = SpeciesAbilityChoice.Choice2;
      expect(kelpien.determineWeapons()).toHaveLength(3);
    });
  });

  describe('protection and species names', () => {
    test('resistance adds armour, species abilities, and implants', () => {
      const v1 = makeCharacter(Stereotype.MainCharacter);
      v1.version = 1;
      v1.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      v1.npcGenerationStep.equipment = [
        new EquipmentModel(EquipmentType.ArmouredVest, 'Vest', '', 3),
      ];
      expect(v1.resistance).toBe(3);

      const klingon = makeCharacter(Stereotype.MainCharacter);
      klingon.version = 2;
      klingon.speciesStep = new SpeciesStep(Species.Klingon);
      klingon.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      klingon.npcGenerationStep.equipment = [
        new EquipmentModel(EquipmentType.ArmouredVest, 'Vest', '', 3),
      ];
      expect(klingon.resistance).toBe(4);

      const zaranite = makeCharacter(Stereotype.MainCharacter);
      zaranite.version = 2;
      zaranite.speciesStep = new SpeciesStep(Species.Zaranite);
      zaranite.speciesStep.ability = {} as any;
      expect(zaranite.resistance).toBe(1);

      const brikar = makeCharacter(Stereotype.MainCharacter);
      brikar.version = 2;
      brikar.speciesStep = new SpeciesStep(Species.Brikar);
      brikar.speciesStep.ability = {} as any;
      expect(brikar.resistance).toBe(2);

      const implant = makeCharacter(Stereotype.MainCharacter);
      implant.version = 2;
      implant.speciesStep = new SpeciesStep(Species.Human);
      implant.speciesStep.abilityOptions = new SpeciesAbilityOptions();
      implant.speciesStep.abilityOptions.implants = [
        BorgImplantType.ExoPlating,
      ];
      expect(implant.resistance).toBe(2);
    });

    test('species names handle custom, mixed, and former species', () => {
      const none = makeCharacter(Stereotype.MainCharacter);
      expect(none.speciesName).toBe('');
      expect(none.localizedSpeciesName).toBe('');

      const custom = makeCharacter(Stereotype.MainCharacter);
      custom.speciesStep = new SpeciesStep(Species.Custom);
      custom.speciesStep.customSpeciesName = 'My Species';
      expect(custom.speciesName).toBe('My Species');
      expect(custom.localizedSpeciesName).toBe('My Species');

      const mixed = makeCharacter(Stereotype.MainCharacter);
      mixed.speciesStep = new SpeciesStep(Species.Human);
      mixed.speciesStep.mixedSpecies = Species.Vulcan;
      expect(mixed.speciesName).toContain('Human / Vulcan');
      expect(mixed.localizedSpeciesName).toContain('Species.mixedSpecies.text');

      const originalCustom = makeCharacter(Stereotype.MainCharacter);
      originalCustom.speciesStep = new SpeciesStep(Species.Human);
      originalCustom.speciesStep.originalSpecies = Species.Custom;
      originalCustom.speciesStep.customSpeciesName = 'Old Species';
      expect(originalCustom.localizedSpeciesName).toContain(
        'Species.formerSpecies.text',
      );

      const originalKnown = makeCharacter(Stereotype.MainCharacter);
      originalKnown.speciesStep = new SpeciesStep(Species.Human);
      originalKnown.speciesStep.originalSpecies = Species.Vulcan;
      expect(originalKnown.localizedSpeciesName).toContain(
        'Species.formerSpecies.text',
      );
    });
  });

  describe('traits and collections', () => {
    test('baseTraits merges species, events, and talents', () => {
      const human = makeCharacter(Stereotype.MainCharacter);
      human.speciesStep = new SpeciesStep(Species.Human);
      human.traits = ['Human', 'Existing'];
      expect(human.baseTraits).toEqual(['Existing', 'Human']);

      const benzite = makeCharacter(Stereotype.MainCharacter);
      benzite.speciesStep = new SpeciesStep(Species.Benzite);
      benzite.speciesStep.ability = {} as any;
      expect(benzite.baseTraits).toContain('Breathing Apparatus');

      const enlisted = makeCharacter(Stereotype.MainCharacter);
      enlisted.educationStep = new EducationStep(Track.Command, true);
      expect(enlisted.baseTraits).toContain('Enlisted Crewman');

      const event = makeCharacter(Stereotype.MainCharacter);
      event.careerEvents = [new CareerEventStep(1)];
      event.careerEvents[0].trait = 'From Event';
      expect(event.baseTraits).toContain('From Event');

      const augmentSpecies = makeCharacter(Stereotype.MainCharacter);
      augmentSpecies.speciesStep = new SpeciesStep(Species.HumanAugment);
      expect(augmentSpecies.baseTraits).toContain('Augment');

      const augmentedTalent = withTalents(
        makeCharacter(Stereotype.MainCharacter),
        [new SelectedTalent('Augmented Ability (Control)')],
      );
      expect(augmentedTalent.baseTraits).toContain('Augment');

      const bynar = makeCharacter(Stereotype.MainCharacter);
      bynar.speciesStep = new SpeciesStep(Species.Bynar);
      expect(bynar.baseTraits).toContain('Cyborg');

      const synthetic = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Synthetic Physiology'),
      ]);
      synthetic.speciesStep = new SpeciesStep(Species.Human);
      expect(synthetic.baseTraits).toContain('Cyborg');

      const analytical = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Analytical Recall'),
      ]);
      analytical.speciesStep = new SpeciesStep(Species.Human);
      expect(analytical.baseTraits).toContain('Augment');

      const joined = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Joined'),
      ]);
      expect(joined.baseTraits).toContain('Symbiont');

      const sensory = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Sensory Replacement'),
      ]);
      expect(sensory.baseTraits).toContain('Artificial Sense');
    });

    test('baseTraits handles ambassadors and NPC assignments', () => {
      const ambassador = makeCharacter(Stereotype.MainCharacter);
      ambassador.role = Role.Ambassador;
      ambassador.type = CharacterType.AmbassadorDiplomat;
      ambassador.typeDetails = new GovernmentDetails(
        new Government('Klingon', Polity.Klingon),
        '',
      );
      expect(ambassador.baseTraits).toContain('Klingon Ambassador');

      const plainAmbassador = makeCharacter(Stereotype.MainCharacter);
      plainAmbassador.role = Role.Ambassador;
      expect(plainAmbassador.baseTraits).toContain('Ambassador');

      const npc = makeCharacter(Stereotype.Npc);
      npc.jobAssignment = 'Bartender';
      expect(npc.baseTraits).toContain('Bartender');
    });

    test('getAllTraits joins traits and addTrait appends', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.speciesStep = new SpeciesStep(Species.Human);
      character.additionalTraits = 'Extra';
      character.addTrait('Custom');

      expect(character.getAllTraits()).toBe('Custom, Human, Extra');
    });

    test('talent and focus helpers add to the correct collections', () => {
      const npc = makeCharacter(Stereotype.Npc);
      npc.addTalent(new SelectedTalent('Bold'));
      expect(npc.npcGenerationStep?.talents).toHaveLength(1);

      const main = makeCharacter(Stereotype.MainCharacter);
      main.speciesStep = new SpeciesStep(Species.Human);
      main.addTalent(new SelectedTalent('Bold'));
      expect(main.speciesStep.talent?.talent).toBe('Bold');
      expect(main.getTalentByName('Bold')?.talent).toBe('Bold');
      expect(main.getTalentByName('Missing')).toBeUndefined();
      expect(main.hasTalent('Bold')).toBe(true);

      const klingon = makeCharacter(Stereotype.MainCharacter);
      klingon.type = CharacterType.KlingonWarrior;
      klingon.speciesStep = new SpeciesStep(Species.Klingon);
      klingon.addTalent(new SelectedTalent('Bold'));
      expect(klingon.educationStep?.talent?.talent).toBe('Bold');

      const focused = makeCharacter(Stereotype.MainCharacter);
      focused.legacyMode = true;
      focused.addFocus('Navigation');
      expect(focused.focusValues).toContain('Navigation');
      expect(focused.focuses).toContain('Navigation');
    });

    test('addValue places values in the first available step', () => {
      const npc = makeCharacter(Stereotype.Npc);
      npc.addValue('Duty');
      expect(npc.npcGenerationStep?.values).toEqual(['Duty']);

      const main = makeCharacter(Stereotype.MainCharacter);
      main.addValue('One');
      main.addValue('Two');
      main.addValue('Three');
      main.addValue('Four');
      expect(main.educationStep?.value).toBe('One');
      expect(main.careerStep?.value).toBe('Two');
      expect(main.finishingStep?.value).toBe('Three');
    });
  });

  describe('copy and statics', () => {
    test('copy duplicates every nested step', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      character.type = CharacterType.Starfleet;
      character.attributeValues = [1, 2, 3, 4, 5, 6];
      character.skills = [1, 1, 1, 1, 1, 1];
      character.traits = ['Human'];
      character.careerEvents = [new CareerEventStep(1)];
      character.speciesStep = new SpeciesStep(Species.Human);
      character.environmentStep = new EnvironmentStep(Environment.Homeworld);
      character.upbringingStep = new UpbringingStep({} as any, true);
      character.educationStep = new EducationStep(Track.Command);
      character.careerStep = new CareerStep(Career.Experienced);
      character.finishingStep = new FinishingStep();
      character.npcGenerationStep = new NpcGenerationStep(NpcType.Notable);
      character.supportingStep = new SupportingStep();
      character.improvements = [new ReputationChangeStep(1)];
      character.focusValues = ['Navigation'];
      character.pastime = ['Reading'];
      character.image = new ImageConfig('image/png', 'aGVsbG8=');

      const copy = character.copy();
      expect(copy).not.toBe(character);
      expect(copy.speciesStep).not.toBe(character.speciesStep);
      expect(copy.environmentStep).not.toBe(character.environmentStep);
      expect(copy.upbringingStep).not.toBe(character.upbringingStep);
      expect(copy.educationStep).not.toBe(character.educationStep);
      expect(copy.careerStep).not.toBe(character.careerStep);
      expect(copy.finishingStep).not.toBe(character.finishingStep);
      expect(copy.npcGenerationStep).not.toBe(character.npcGenerationStep);
      expect(copy.supportingStep).not.toBe(character.supportingStep);
      expect(copy.improvements[0]).not.toBe(character.improvements[0]);
      expect(copy.focusValues).toEqual(['Navigation']);
      expect(copy.pastime).toEqual(['Reading']);
      expect(copy.pastime).not.toBe(character.pastime);
      expect(copy.image).not.toBe(character.image);
      expect(copy.attributeValues).toEqual(character.attributeValues);
      expect(copy.traits).toEqual(['Human']);
    });

    test('maxAttribute and maxDepartment vary with age and type', () => {
      const child = makeCharacter(Stereotype.MainCharacter);
      child.age = { isChild: true } as any;
      expect(Character.maxAttribute(child)).toBe(10);
      expect(Character.maxDepartment(child)).toBe(3);

      const cadet = makeCharacter(Stereotype.MainCharacter);
      cadet.type = CharacterType.Cadet;
      expect(Character.maxAttribute(cadet)).toBe(11);
      expect(Character.maxDepartment(cadet)).toBe(4);

      const young = withTalents(makeCharacter(Stereotype.MainCharacter), [
        new SelectedTalent('Untapped Potential'),
      ]);
      expect(Character.maxAttribute(young)).toBe(11);
      expect(Character.maxDepartment(young)).toBe(4);

      const adult = makeCharacter(Stereotype.MainCharacter);
      expect(Character.maxAttribute(adult)).toBe(12);
      expect(Character.maxDepartment(adult)).toBe(5);
    });

    test('isSpeciesListLimited checks Klingons and allied militaries', () => {
      const warrior = makeCharacter(Stereotype.MainCharacter);
      warrior.type = CharacterType.KlingonWarrior;
      expect(Character.isSpeciesListLimited(warrior)).toBe(true);

      const allied = makeCharacter(Stereotype.MainCharacter);
      allied.type = CharacterType.AlliedMilitary;
      allied.typeDetails = new AlliedMilitaryDetails(
        new AlliedMilitary(
          'Bajoran Militia',
          AlliedMilitaryType.BajoranMilitia,
          [Species.Human],
        ),
        '',
      );
      expect(Character.isSpeciesListLimited(allied)).toBe(true);

      const starfleet = makeCharacter(Stereotype.MainCharacter);
      starfleet.type = CharacterType.Starfleet;
      expect(Character.isSpeciesListLimited(starfleet)).toBe(false);
    });

    test('creation helpers set stereotype and edition', () => {
      const solo = Character.createSoloCharacter(Era.NextGeneration);
      expect(solo.stereotype).toBe(Stereotype.SoloCharacter);
      expect(solo.era).toBe(Era.NextGeneration);

      const npc = Character.createNpcCharacter(
        Era.OriginalSeries,
        2,
        NpcType.Major,
        CharacterType.KlingonWarrior,
      );
      expect(npc.stereotype).toBe(Stereotype.Npc);
      expect(npc.version).toBe(2);
      expect(npc.type).toBe(CharacterType.KlingonWarrior);
      expect(npc.npcGenerationStep?.type).toBe(NpcType.Major);

      const npcNoType = Character.createNpcCharacter(Era.OriginalSeries);
      expect(npcNoType.npcGenerationStep).toBeUndefined();

      const main = Character.createMainCharacter(
        CharacterType.Starfleet,
        Era.NextGeneration,
        2,
      );
      expect(main.stereotype).toBe(Stereotype.MainCharacter);
      expect(main.version).toBe(2);
      expect(main.type).toBe(CharacterType.Starfleet);

      const supporting = Character.createSupportingCharacter(
        Era.NextGeneration,
        2,
      );
      expect(supporting.stereotype).toBe(Stereotype.SupportingCharacter);
      expect(supporting.speciesStep?.species).toBe(Species.Human);
      expect(supporting.speciesStep?.ability).not.toBeNull();
      expect(supporting.supportingStep).not.toBeNull();
      expect(supporting.rankValue?.id).toBe(Rank.Ensign);
    });

    test('total sums reduce cadets by outstanding reductions', () => {
      const adult = makeCharacter(Stereotype.MainCharacter);
      expect(Character.totalAttributeSum(adult)).toBe(adult.age.attributeSum);
      expect(Character.totalDepartmentSum(adult)).toBe(adult.age.departmentSum);

      const cadet = makeCharacter(Stereotype.MainCharacter);
      cadet.type = CharacterType.Cadet;
      expect(Character.totalAttributeSum(cadet)).toBe(
        cadet.age.attributeSum - 2,
      );
      expect(Character.totalDepartmentSum(cadet)).toBe(
        cadet.age.departmentSum - 2,
      );

      cadet.careerEvents = [new CareerEventStep(1)];
      expect(Character.totalAttributeSum(cadet)).toBe(
        cadet.age.attributeSum - 1,
      );
      expect(Character.totalDepartmentSum(cadet)).toBe(
        cadet.age.departmentSum - 1,
      );
    });

    test('attribute and department raise checks respect caps', () => {
      const character = makeCharacter(Stereotype.MainCharacter);
      expect(character.canRaiseAttributeValue(10)).toBe(true);
      expect(character.canRaiseAttributeValue(12)).toBe(false);
      expect(character.canRaiseDepartmentValue(4)).toBe(true);
      expect(character.canRaiseDepartmentValue(5)).toBe(false);

      const child = makeCharacter(Stereotype.MainCharacter);
      child.age = { isChild: true } as any;
      expect(child.canRaiseAttributeValue(10)).toBe(false);
      expect(child.canRaiseDepartmentValue(3)).toBe(false);
    });
  });
});
