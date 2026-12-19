import { describe, expect, test } from '@jest/globals';
import {
  AssemblyContext,
  FocusAssembly,
  TalentAssembly,
  ValueAssembly,
} from '../../src/common/characterAssembly';

describe('characterAssembly', () => {
  test('ValueAssembly stores fields and defaults', () => {
    const a = new ValueAssembly('Duty', AssemblyContext.Career);
    expect(a.value).toBe('Duty');
    expect(a.context).toBe(AssemblyContext.Career);
    expect(a.contextIndex).toBe(0);
    expect(a.index).toBeUndefined();

    const b = new ValueAssembly('Honor', AssemblyContext.Species, 2, 1);
    expect(b.contextIndex).toBe(2);
    expect(b.index).toBe(1);
  });

  test('FocusAssembly stores fields and defaults', () => {
    const a = new FocusAssembly('Engineering', AssemblyContext.Education);
    expect(a.focus).toBe('Engineering');
    expect(a.context).toBe(AssemblyContext.Education);
    expect(a.contextIndex).toBe(0);
    expect(a.index).toBeUndefined();

    const b = new FocusAssembly('Tactics', AssemblyContext.CareerEvent, 3, 4);
    expect(b.contextIndex).toBe(3);
    expect(b.index).toBe(4);
  });

  test('TalentAssembly stores fields and defaults', () => {
    const talent = { talent: 'Bold' } as any;
    const a = new TalentAssembly(talent, AssemblyContext.FinishingTouches);
    expect(a.talent).toBe(talent);
    expect(a.context).toBe(AssemblyContext.FinishingTouches);
    expect(a.contextIndex).toBe(0);
    expect(a.index).toBeUndefined();

    const b = new TalentAssembly(talent, AssemblyContext.Talent, 1, 2);
    expect(b.contextIndex).toBe(1);
    expect(b.index).toBe(2);
  });
});
