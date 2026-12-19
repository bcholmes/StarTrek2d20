import { describe, expect, test, afterEach, jest } from '@jest/globals';
import {
  DiceRoller,
  DiceRollResult,
  Roller,
  SpecialDiceRollResult,
} from '../../src/helpers/diceRoller';

describe('DiceRoller', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('exports a singleton Roller and result classes', () => {
    expect(DiceRoller).toBeInstanceOf(Roller);
    expect(new DiceRollResult()).toBeInstanceOf(DiceRollResult);
    expect(new SpecialDiceRollResult()).toBeInstanceOf(SpecialDiceRollResult);
  });

  test('roll defaults to 2 dice and records inputs', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const result = DiceRoller.roll(10, 0, 1);

    expect(result.targetValue).toBe(10);
    expect(result.numDice).toBe(2);
    expect(result.difficulty).toBe(1);
  });

  test('roll counts successes, focus doubles, and complications on 20', () => {
    jest
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0) // 1 <= 10 and <= 2 => 2 successes
      .mockReturnValueOnce(0.45) // 10 <= 10 but not <= 2 => 1 success
      .mockReturnValueOnce(0.7) // 15 > 10 => fail
      .mockReturnValueOnce(0.999); // 20 > 10 => complication

    const result = DiceRoller.roll(10, 2, 2, 4);

    expect(result.successes).toBe(3);
    expect(result.hasRepercusions).toBe(true);
  });

  test('roll has no complication when failures are not natural 20', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.9); // 19
    const result = DiceRoller.roll(10, 0, 1, 2);

    expect(result.successes).toBe(0);
    expect(result.hasRepercusions).toBe(false);
  });

  test('rollSpecial counts hits, doubles, blanks, and effects with bonus', () => {
    jest
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0) // 1
      .mockReturnValueOnce(0.2) // 2
      .mockReturnValueOnce(0.4) // 3
      .mockReturnValueOnce(0.6) // 4
      .mockReturnValueOnce(0.8) // 5
      .mockReturnValueOnce(0.999); // 6

    const result = DiceRoller.rollSpecial(6, 3);

    expect(result.numDice).toBe(6);
    expect(result.bonus).toBe(3);
    expect(result.hits).toBe(3);
    expect(result.special).toBe(1);
  });
});
