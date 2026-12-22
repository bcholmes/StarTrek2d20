import { describe, expect, test } from '@jest/globals';
import { System, allSystems, systemByName } from '../../src/helpers/systems';

describe('systems', () => {
  test('allSystems returns all systems in order', () => {
    expect(allSystems()).toEqual([
      System.Comms,
      System.Computer,
      System.Engines,
      System.Sensors,
      System.Structure,
      System.Weapons,
    ]);
  });

  test('systemByName resolves known names', () => {
    expect(systemByName('Comms')).toBe(System.Comms);
    expect(systemByName('Computer')).toBe(System.Computer);
    expect(systemByName('Engines')).toBe(System.Engines);
    expect(systemByName('Sensors')).toBe(System.Sensors);
    expect(systemByName('Structure')).toBe(System.Structure);
    expect(systemByName('Weapons')).toBe(System.Weapons);
  });

  test('systemByName returns undefined for unknown names', () => {
    expect(systemByName('Unknown')).toBeUndefined();
    expect(systemByName('')).toBeUndefined();
  });
});
