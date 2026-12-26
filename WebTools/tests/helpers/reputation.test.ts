import { beforeAll, describe, expect, jest, test } from '@jest/globals';
import i18next from 'i18next';
import translations from '../../src/i18n/locales/en/translations.json';
import {
  AwardChangeStep,
  Character,
  CharacterAwardHeld,
  CharacterRank,
  ReputationChangeStep,
  ReputationRollStep,
  ReputationSpend,
} from '../../src/common/character';
import { CharacterType } from '../../src/common/characterType';
import { marshaller } from '../../src/helpers/marshaller';
import { Rank } from '../../src/helpers/ranks';
import { Award, AwardsHelper } from '../../src/helpers/awards';
import { assembleWritableItems } from '../../src/exportpdf/generatedsheet';
import type { WritableHeading } from '../../src/exportpdf/talentWriter';
import { awardLines } from '../../src/exportpdf/awardLines';
import {
  AcclaimOption,
  NegativeInfluence,
  NpcStatus,
  PositiveInfluence,
  ReprimandOption,
  antipathyCost,
  complicationThreshold,
  favorCost,
  increaseReputationCost,
  reduceReputationCost,
  rollD20s,
  scoreReputationRoll,
} from '../../src/helpers/reputation';
import { characterReducer } from '../../src/state/characterReducer';
import {
  addCharacterAwardChange,
  addCharacterReputationRoll,
} from '../../src/state/characterActions';

Object.defineProperty(global, 'window', {
  value: {
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
  },
  writable: true,
});

const character = () => {
  const c = new Character();
  c.version = 2;
  c.type = CharacterType.Starfleet;
  c.rankValue = new CharacterRank('Lieutenant', Rank.Lieutenant);
  return c;
};

const roll = (
  spends: ReputationSpend[] = [],
  extras: Partial<ReputationRollStep> = {},
) => {
  const r = new ReputationRollStep();
  r.spends = spends;
  Object.assign(r, extras);
  return r;
};

describe('reputation roll scoring (Core p. 171)', () => {
  test('target number is 7 + Reputation and dice at or under Reputation count twice', () => {
    const outcome = scoreReputationRoll([3, 4, 10, 11], 3, 1, 0);
    expect(outcome.targetNumber).toBe(10);
    expect(outcome.dice.map((d) => d.successes)).toEqual([2, 1, 1, 0]);
    expect(outcome.successes).toBe(4);
  });

  test('successes above the Difficulty become Acclaim', () => {
    const outcome = scoreReputationRoll([1, 5, 20], 3, 2, 0);
    expect(outcome.passed).toBe(true);
    expect(outcome.acclaim).toBe(1);
    expect(outcome.reprimands).toBe(0);
  });

  test('a failed roll costs one Reprimand per missing success plus one per complication', () => {
    const outcome = scoreReputationRoll([20, 12], 3, 3, 0);
    expect(outcome.passed).toBe(false);
    expect(outcome.complications).toBe(1);
    expect(outcome.reprimands).toBe(3 + 1);
  });

  test('complications on a successful roll cost nothing', () => {
    const outcome = scoreReputationRoll([1, 20], 3, 1, 0);
    expect(outcome.complications).toBe(1);
    expect(outcome.reprimands).toBe(0);
    expect(outcome.acclaim).toBe(1);
  });

  test('leftover Reprimands widen the complication range up to 15-20', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(complicationThreshold)).toEqual([
      20, 19, 18, 17, 16, 15, 15,
    ]);
    expect(scoreReputationRoll([18], 3, 2, 2).complications).toBe(1);
    expect(scoreReputationRoll([18], 3, 2, 1).complications).toBe(0);
  });

  test('no positive influences means no dice, and any negative influence reprimands', () => {
    expect(scoreReputationRoll([], 3, 0, 0)).toMatchObject({
      passed: true,
      acclaim: 0,
    });
    expect(scoreReputationRoll([], 3, 2, 0).reprimands).toBe(2);
  });

  test('rolled dice are always 1-20', () => {
    const values = rollD20s(2000);
    expect(Math.min(...values)).toBe(1);
    expect(Math.max(...values)).toBe(20);
    expect(rollD20s(3, () => 0.999999)).toEqual([20, 20, 20]);
  });
});

describe('Acclaim and Reprimand costs (Core pp. 172, 175)', () => {
  test('favor costs rise for NPCs outside Starfleet and important NPCs', () => {
    expect(favorCost(NpcStatus.Ordinary, false)).toBe(1);
    expect(favorCost(NpcStatus.ShipCommander, false)).toBe(2);
    expect(favorCost(NpcStatus.HighRanking, true)).toBe(4);
  });

  test('antipathy has no surcharge for NPCs outside Starfleet', () => {
    expect(antipathyCost(NpcStatus.Ordinary)).toBe(1);
    expect(antipathyCost(NpcStatus.ShipCommander)).toBe(2);
    expect(antipathyCost(NpcStatus.HighRanking)).toBe(3);
  });

  test('raising Reputation costs the new rating; lowering it costs the old one', () => {
    expect(increaseReputationCost(3)).toBe(4);
    expect(reduceReputationCost(3)).toBe(3);
  });
});

describe('character reputation history', () => {
  test('Prestigious Career adds 1 Reputation', () => {
    const c = character();
    jest
      .spyOn(c, 'hasTalent')
      .mockImplementation((name) => name === 'Prestigious Career');
    expect(c.reputation).toBe(4);
  });

  test('Reputation follows rolls and manual changes, within 0-5', () => {
    const c = character();
    c.improvements = [
      roll([
        new ReputationSpend('acclaim', AcclaimOption.IncreaseReputation, 4),
      ]),
      new ReputationChangeStep(1),
      roll([
        new ReputationSpend('acclaim', AcclaimOption.IncreaseReputation, 5),
      ]),
    ];
    expect(c.reputation).toBe(5);
    c.improvements.push(
      roll([
        new ReputationSpend('reprimand', ReprimandOption.ReduceReputation, 5),
      ]),
    );
    expect(c.reputation).toBe(4);
  });

  test('unspent Reprimands carry over and can be used later', () => {
    const c = character();
    c.improvements = [
      roll([new ReputationSpend('reprimand', ReprimandOption.Detention, 2)], {
        reprimandsGained: 3,
      }),
    ];
    expect(c.reprimands).toBe(1);
    c.improvements.push(
      roll([
        new ReputationSpend('reprimand', ReprimandOption.GainAntipathy, 1),
      ]),
    );
    expect(c.reprimands).toBe(0);
  });

  test('awards are held until stripped, and status traits are added', () => {
    const c = character();
    c.improvements = [
      roll([
        new ReputationSpend('acclaim', AcclaimOption.Award, 5, {
          award: Award.MedalOfHonor,
        }),
        new ReputationSpend('acclaim', AcclaimOption.Award, 3, {
          award: Award.PalmLeafPeaceMission,
          detail: 'Axanar',
        }),
        new ReputationSpend('acclaim', AcclaimOption.Status, 3, {
          detail: 'Hero of Axanar',
        }),
      ]),
    ];
    expect(c.awards.map((a) => a.award)).toEqual([
      Award.MedalOfHonor,
      Award.PalmLeafPeaceMission,
    ]);
    expect(c.getAllTraits()).toContain('Hero of Axanar');

    c.improvements.push(
      roll(
        [
          new ReputationSpend('reprimand', ReprimandOption.StrippedOfAward, 5, {
            award: Award.MedalOfHonor,
          }),
        ],
        { reprimandsGained: 5 },
      ),
    );
    expect(c.awards.map((a) => a.award)).toEqual([Award.PalmLeafPeaceMission]);
    expect(c.reprimands).toBe(0);
  });

  test('a battlefield commission ends enlisted status', () => {
    const c = character();
    c.educationStep = { enlisted: true } as Character['educationStep'];
    expect(c.enlisted).toBe(true);
    c.improvements = [
      roll([new ReputationSpend('acclaim', AcclaimOption.Elevation, 3)]),
    ];
    expect(c.enlisted).toBe(false);
  });

  test('promotions and demotions from a roll also update the rank', () => {
    const c = character();
    const r = roll([
      new ReputationSpend('acclaim', AcclaimOption.Promotion, 3, {
        rank: new CharacterRank('Lieutenant Commander', Rank.LtCommander),
      }),
    ]);
    const next = characterReducer(
      { currentCharacter: c, isModified: false } as never,
      addCharacterReputationRoll(r),
    ).currentCharacter;
    expect(next.reputationRolls).toHaveLength(1);
    expect(next.rank?.id).toBe(Rank.LtCommander);
  });
});

describe('saving and loading', () => {
  test('a reputation roll survives encoding', () => {
    const c = character();
    c.improvements = [
      roll(
        [
          new ReputationSpend('acclaim', AcclaimOption.Award, 3, {
            award: Award.PalmLeafPeaceMission,
            detail: 'Axanar',
          }),
          new ReputationSpend('acclaim', AcclaimOption.GainFavor, 2, {
            detail: 'Captain Garth',
          }),
          new ReputationSpend('acclaim', AcclaimOption.Promotion, 3, {
            rank: new CharacterRank('Lieutenant Commander', Rank.LtCommander),
          }),
        ],
        {
          adventureTitle: 'The Axanar Accord',
          positive: [
            PositiveInfluence.MissionSuccessful,
            PositiveInfluence.CommonGround,
          ],
          negative: [NegativeInfluence.UnnecessaryRisks],
          extraPositive: 1,
          reputationBefore: 3,
          reprimandsBefore: 1,
          dice: [2, 9, 14],
          rolledInApp: true,
          acclaim: 8,
        },
      ),
    ];
    const restored = marshaller.decodeCharacter(
      marshaller.decode(marshaller.encodeMainCharacter(c)),
    );
    const [r] = restored.reputationRolls;
    expect(r.adventureTitle).toBe('The Axanar Accord');
    expect(r.positive).toEqual([
      PositiveInfluence.MissionSuccessful,
      PositiveInfluence.CommonGround,
    ]);
    expect(r.negative).toEqual([NegativeInfluence.UnnecessaryRisks]);
    expect(r.positiveCount).toBe(3);
    expect(r.dice).toEqual([2, 9, 14]);
    expect(r.rolledInApp).toBe(true);
    expect(r.reprimandsBefore).toBe(1);
    expect(r.spends.map((s) => [s.kind, s.option, s.cost])).toEqual([
      ['acclaim', AcclaimOption.Award, 3],
      ['acclaim', AcclaimOption.GainFavor, 2],
      ['acclaim', AcclaimOption.Promotion, 3],
    ]);
    expect(r.spends[0].award).toBe(Award.PalmLeafPeaceMission);
    expect(r.spends[0].detail).toBe('Axanar');
    expect(r.spends[2].rank?.id).toBe(Rank.LtCommander);
    expect(restored.awards).toHaveLength(1);
  });

  test('unknown or damaged entries are skipped instead of breaking the load', () => {
    const r = marshaller.decodeReputationRoll({
      positive: ['MissionSuccessful', 'NotAQuestion'],
      dice: [3, 'x'],
      spends: [{ kind: 'acclaim', option: 'Nonsense', cost: 2 }, null],
    });
    expect(r.positive).toEqual([PositiveInfluence.MissionSuccessful]);
    expect(r.dice).toEqual([3]);
    expect(r.spends).toEqual([]);
    expect(r.reputationBefore).toBe(3);
  });
});

describe('awards on character sheets', () => {
  beforeAll(async () => {
    await i18next.init({
      lng: 'en',
      resources: { en: { translation: translations } },
    });
  });

  const held = (award: Award, detail?: string) => ({ award, detail });

  test('repeated awards are listed once with a count', () => {
    const lines = AwardsHelper.summarize([
      held(Award.MedalOfHonor),
      held(Award.StarCross),
      held(Award.MedalOfHonor),
    ]).map((a) => a.displayName);
    expect(lines).toEqual(['Starfleet Medal of Honor (x2)', 'Star Cross']);
  });

  test('the detail an award was earned for is part of its name', () => {
    const lines = AwardsHelper.summarize([
      held(Award.PalmLeafPeaceMission, 'Axanar'),
      held(Award.PalmLeafPeaceMission, 'Khitomer'),
      held(Award.CochraneMedalOfExcellence, 'Warp Theory'),
    ]).map((a) => a.displayName);
    expect(lines).toEqual([
      'Palm Leaf of Axanar Peace Mission',
      'Palm Leaf of Khitomer Peace Mission',
      'Cochrane Medal of Excellence (Warp Theory)',
    ]);
  });

  test('awards are added to the talents written on text sheets', () => {
    const c = character();
    c.improvements = [
      roll([
        new ReputationSpend('acclaim', AcclaimOption.Award, 4, {
          award: Award.PikeMedalOfValor,
        }),
      ]),
    ];
    const items = assembleWritableItems(c);
    expect(items.slice(-2).map((i) => i.constructor.name)).toEqual([
      'WritableHeading',
      'WritableAward',
    ]);
    expect((items[items.length - 2] as WritableHeading).text).toBe('Awards:');
  });

  test('one-line boxes get a heading line when there is room', () => {
    expect(awardLines(['A', 'B'], 3)).toEqual(['Awards:', 'A', 'B']);
    expect(awardLines(['A', 'B'], 2)).toEqual(['Awards: A', 'B']);
    expect(awardLines(['A', 'B', 'C'], 2)).toEqual(['Awards: A', 'B, C']);
    expect(awardLines(['A'], 0)).toEqual([]);
    expect(awardLines([], 4)).toEqual([]);
  });
});

describe('awards added or removed by hand', () => {
  const change = (
    added: CharacterAwardHeld[],
    removed: CharacterAwardHeld[] = [],
  ) => {
    const result = new AwardChangeStep();
    result.added = added;
    result.removed = removed;
    return result;
  };

  test('awards recorded by hand are held like earned ones', () => {
    const c = character();
    c.improvements = [
      change([
        new CharacterAwardHeld(Award.StarCross),
        new CharacterAwardHeld(Award.PalmLeafPeaceMission, 'Axanar'),
      ]),
    ];
    expect(c.awards.map((a) => [a.award, a.detail])).toEqual([
      [Award.StarCross, undefined],
      [Award.PalmLeafPeaceMission, 'Axanar'],
    ]);
    expect(c.reprimands).toBe(0);
    expect(c.reputation).toBe(3);
  });

  test('an award earned in a roll can be removed by hand, in history order', () => {
    const c = character();
    c.improvements = [
      roll([
        new ReputationSpend('acclaim', AcclaimOption.Award, 5, {
          award: Award.MedalOfHonor,
        }),
      ]),
      change([], [new CharacterAwardHeld(Award.MedalOfHonor)]),
      change([new CharacterAwardHeld(Award.LegionOfHonor)]),
    ];
    expect(c.awards.map((a) => a.award)).toEqual([Award.LegionOfHonor]);
  });

  test('removing only takes away the award with the matching detail', () => {
    const c = character();
    c.improvements = [
      change([
        new CharacterAwardHeld(Award.PalmLeafPeaceMission, 'Axanar'),
        new CharacterAwardHeld(Award.PalmLeafPeaceMission, 'Khitomer'),
      ]),
      change(
        [],
        [new CharacterAwardHeld(Award.PalmLeafPeaceMission, 'Khitomer')],
      ),
    ];
    expect(c.awards.map((a) => a.detail)).toEqual(['Axanar']);
  });

  test('the change is added to the character history', () => {
    const next = characterReducer(
      { currentCharacter: character(), isModified: false } as never,
      addCharacterAwardChange(
        change([new CharacterAwardHeld(Award.SurgeonsDecoration)]),
      ),
    ).currentCharacter;
    expect(next.awards.map((a) => a.award)).toEqual([Award.SurgeonsDecoration]);
  });

  test('an award change survives encoding', () => {
    const c = character();
    c.improvements = [
      change(
        [
          new CharacterAwardHeld(
            Award.CochraneMedalOfExcellence,
            'Warp Theory',
          ),
        ],
        [new CharacterAwardHeld(Award.StarCross)],
      ),
    ];
    const restored = marshaller.decodeCharacter(
      marshaller.decode(marshaller.encodeMainCharacter(c)),
    );
    const [step] = restored.improvements.filter(
      (i) => i instanceof AwardChangeStep,
    ) as AwardChangeStep[];
    expect(step.added).toEqual([
      new CharacterAwardHeld(Award.CochraneMedalOfExcellence, 'Warp Theory'),
    ]);
    expect(step.removed).toEqual([new CharacterAwardHeld(Award.StarCross)]);
  });

  test('unknown awards in a saved change are skipped', () => {
    const step = marshaller.decodeAwardChange({
      added: [{ award: 'NotAnAward' }, { award: 'StarCross', detail: 5 }, null],
      removed: 'nonsense',
    });
    expect(step.added).toEqual([new CharacterAwardHeld(Award.StarCross)]);
    expect(step.removed).toEqual([]);
  });
});
