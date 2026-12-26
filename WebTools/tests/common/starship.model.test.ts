import { expect, test, describe, jest } from '@jest/globals';
import '../../src/helpers/species';
import {
  MissionProfileStep,
  ServiceRecordStep,
  SimpleStats,
  Starship,
  StarshipAdvancementStep,
} from '../../src/common/starship';
import { Stereotype } from '../../src/common/construct';
import { CharacterType } from '../../src/common/characterType';
import { Era } from '../../src/helpers/erasEnum';
import { SpaceframeHelper } from '../../src/helpers/spaceframes';
import { Spaceframe } from '../../src/helpers/spaceframeEnum';
import { MissionPodHelper } from '../../src/helpers/missionPods';
import { MissionProfiles } from '../../src/helpers/missionProfiles';
import { SelectedTalent } from '../../src/common/selectedTalent';
import { System } from '../../src/helpers/systems';
import { Department } from '../../src/helpers/department';
import { ShipBuildType } from '../../src/common/shipBuildType';
import {
  ServiceRecordList,
  ServiceRecord,
} from '../../src/starship/model/serviceRecord';
import { StarshipAdvancementChoice } from '../../src/common/starshipAdvancementChoice';
import { Weapon, WeaponType, UsageCategory } from '../../src/helpers/weapons';

jest.mock('i18next', () => {
  const mockI18n: any = (key: string, options?: any) =>
    options?.X != null ? String(key).replace('{{X}}', options.X) : key;
  mockI18n.t = (key: string, options?: any) => mockI18n(key, options);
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

jest.mock('../../src/state/store', () => ({
  store: {
    getState: () => ({ context: { sources: [1] } }),
    dispatch: () => undefined,
  },
}));

const frame = (id: Spaceframe) => SpaceframeHelper.instance().getSpaceframe(id);
const makeShip = (
  frameId: Spaceframe,
  serviceYear: number,
  version: number,
) => {
  const ship = Starship.createStandardStarship(
    Era.NextGeneration,
    CharacterType.Starfleet,
    version,
  );
  ship.spaceframeModel = frame(frameId);
  ship.serviceYear = serviceYear;
  return ship;
};

describe('Starship model behavior', () => {
  test('spaceframe setter clears mission pod when unavailable', () => {
    const ship = makeShip(Spaceframe.Nebula, 2371, 2);
    ship.missionPodModel = MissionPodHelper.instance().getMissionPodByName(
      'Sensors',
      2,
    );
    ship.missionPodReplacements = [new SelectedTalent('Bold')];
    ship.spaceframeModel = frame(Spaceframe.Constitution);

    expect(ship.missionPodModel).toBeUndefined();
    expect(ship.missionPodReplacements).toEqual([]);
  });

  test('copy preserves and deep-copies mutable state', () => {
    const ship = makeShip(Spaceframe.Galaxy, 2371, 2);
    ship.name = 'USS Test';
    ship.registry = 'NCC-1';
    ship.traits = 'Legendary';
    ship.serviceRecordStep = new ServiceRecordStep(
      ServiceRecordList.instance.getByType(ServiceRecord.Prototype)!,
    );
    ship.serviceRecordStep.selection = 'Vulcan';
    ship.missionProfileStep = new MissionProfileStep(
      MissionProfiles.instance.getMissionProfiles(ship)[0],
    );
    ship.missionProfileStep.talent = new SelectedTalent('Rugged Design');
    ship.missionProfileStep.system = System.Engines;
    ship.additionalTalents = [new SelectedTalent('Secondary Reactors')];
    ship.additionalWeapons = [
      new Weapon(UsageCategory.Starship, 'Test Beam', 3, WeaponType.ENERGY),
    ];
    ship.refits = [System.Engines];
    ship.simpleStats = new SimpleStats();
    ship.simpleStats.className = 'Scout';
    ship.simpleStats.systems = [1, 2, 3, 4, 5, 6];
    ship.simpleStats.departments = [1, 1, 1, 1, 1, 1];
    ship.simpleStats.scale = 2;
    const adv = new StarshipAdvancementStep();
    adv.choice = StarshipAdvancementChoice.System;
    adv.value = System.Engines;
    adv.removeValue = System.Structure;
    ship.advancementSteps = [adv];

    const copy = ship.copy();

    expect(copy).not.toBe(ship);
    expect(copy.simpleStats).not.toBe(ship.simpleStats);
    expect(copy.additionalWeapons).not.toBe(ship.additionalWeapons);
    expect(copy.refits).not.toBe(ship.refits);
    expect(copy.missionProfileStep).not.toBe(ship.missionProfileStep);
    expect(copy.serviceRecordStep).not.toBe(ship.serviceRecordStep);
    expect(copy.advancementSteps[0]).not.toBe(ship.advancementSteps[0]);

    ship.name = 'changed';
    ship.simpleStats.className = 'changed';
    ship.refits.push(System.Weapons);
    expect(copy.name).toBe('USS Test');
    expect(copy.simpleStats?.className).toBe('Scout');
    expect(copy.refits).toEqual([System.Engines]);
  });

  test('traits, talents, and flags', () => {
    const ship = makeShip(Spaceframe.Galaxy, 2371, 2);
    ship.traits = 'Hero Ship';
    ship.serviceRecordStep = new ServiceRecordStep(
      ServiceRecordList.instance.getByType(ServiceRecord.Prototype)!,
    );
    ship.serviceRecordStep.selection = 'X';
    ship.missionProfileStep = new MissionProfileStep(
      MissionProfiles.instance.getMissionProfiles(ship)[0],
    );
    expect(ship.defaultTraits.length).toBeGreaterThan(0);
    expect(ship.getAllTraits()).toContain('Hero Ship');
    expect(ship.isMineLayer).toBe(false);
    expect(makeShip(Spaceframe.Galaxy, 2371, 1).isMineLayer).toBe(true);

    const small = Starship.createStandardStarship(
      Era.NextGeneration,
      CharacterType.KlingonWarrior,
      2,
    );
    small.buildType = ShipBuildType.Shuttlecraft;
    expect(small.defaultTraits).toContain('Small Craft');

    const eff = makeShip(Spaceframe.Galaxy, 2371, 2);
    eff.additionalTalents = [new SelectedTalent('Efficiency')];
    expect(eff.numberOfTalents).toBe(5);
  });

  test('talent helpers and pruning', () => {
    const ship = makeShip(Spaceframe.Nebula, 2371, 2);
    const profile = MissionProfiles.instance.getMissionProfiles(ship)[0];
    ship.missionProfileStep = new MissionProfileStep(profile!);
    ship.missionProfileStep.talent = new SelectedTalent('Rugged Design');

    expect(ship.getDistinctTalentNameList().length).toBeGreaterThan(0);
    expect(ship.getRankForTalent('Rugged Design')).toBeGreaterThan(0);
    expect(ship.hasTalent('Rugged Design')).toBe(true);

    ship.additionalTalents = [
      new SelectedTalent('Bold'),
      new SelectedTalent('Cautious'),
      new SelectedTalent('Rugged Design'),
    ];
    ship.pruneExcessTalents();
    expect(ship.additionalTalents.length).toBeLessThanOrEqual(
      ship.freeTalentSlots,
    );

    const solo = Starship.createSoloStarship();
    solo.spaceframeModel = frame(Spaceframe.Galaxy);
    solo.additionalTalents = [
      new SelectedTalent('A'),
      new SelectedTalent('B'),
      new SelectedTalent('C'),
      new SelectedTalent('D'),
      new SelectedTalent('E'),
      new SelectedTalent('F'),
      new SelectedTalent('G'),
    ];
    solo.pruneExcessTalents();
    expect(solo.additionalTalents.length).toBeLessThanOrEqual(
      solo.spaceframeModel.scale,
    );
  });

  test('systems, departments, weapons and refit strings', () => {
    const ship = makeShip(Spaceframe.Galaxy, 2371, 2);
    ship.refits = [System.Engines, System.Engines];
    expect(ship.systems[System.Engines]).toBe(
      ship.getSystemValue(System.Engines),
    );
    expect(ship.refitsAsString()).toContain('+2');

    const beforeSensors = makeShip(Spaceframe.Galaxy, 2371, 2).systems[
      System.Sensors
    ];
    const adv = new StarshipAdvancementStep();
    adv.choice = StarshipAdvancementChoice.System;
    adv.value = System.Structure;
    adv.removeValue = System.Sensors;
    ship.advancementSteps = [adv];
    expect(ship.systems[System.Sensors]).toBe(beforeSensors - 1);

    const ship2 = makeShip(Spaceframe.Galaxy, 2371, 2);
    const beforeCmd = ship2.departments[Department.Command];
    const deptAdv = new StarshipAdvancementStep();
    deptAdv.choice = StarshipAdvancementChoice.Department;
    deptAdv.value = Department.Command;
    deptAdv.removeValue = Department.Security;
    ship2.advancementSteps = [deptAdv];
    expect(ship2.departments[Department.Command]).toBe(beforeCmd + 1);

    ship.additionalWeapons = [
      new Weapon(UsageCategory.Starship, 'Custom Beam', 4, WeaponType.ENERGY),
    ];
    const weapons = ship.determineWeapons();
    expect(weapons.some((w) => w.name === 'Custom Beam')).toBe(true);
    expect(weapons.some((w) => w.name === 'Phaser Arrays')).toBe(true);

    const simple = Starship.createStandardStarship();
    simple.simpleStats = new SimpleStats();
    simple.simpleStats.systems = [1, 2, 3, 4, 5, 6];
    simple.simpleStats.departments = [1, 1, 1, 1, 1, 1];
    simple.simpleStats.scale = 2;
    simple.simpleStats.className = 'Simple';
    expect(simple.getBaseSystem(System.Comms)).toBe(1);
    expect(simple.spaceframeModel?.isMissionPodAvailable ?? false).toBe(false);
  });
});
