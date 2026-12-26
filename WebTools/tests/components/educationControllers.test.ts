import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { Character, EducationStep } from '../../src/common/character';
import {
  EducationAttributeController,
  EducationPrimaryDisciplineController,
  EducationSecondaryDisciplineController,
} from '../../src/components/educationControllers';
import { Attribute } from '../../src/helpers/attributes';
import { Department } from '../../src/helpers/department';
import { Source } from '../../src/helpers/sources';
import { Track } from '../../src/helpers/trackEnum';
import {
  AttributeImprovementRule,
  DepartmentImprovementRule,
  ImprovementRuleType,
  TrackModel,
} from '../../src/helpers/tracks';
import {
  modifyCharacterAttribute,
  modifyCharacterDiscipline,
} from '../../src/state/characterActions';
import { StepContext } from '../../src/state/stepContext';
import { store } from '../../src/state/store';

jest.mock('i18next');
jest.mock('../../src/state/store', () => ({
  store: {
    getState: jest.fn(() => ({
      context: { sources: [Source.Core, Source.Core2ndEdition] },
    })),
    dispatch: jest.fn(),
  },
}));

const dispatchMock = jest.mocked(store.dispatch);

function makeCharacter(educationStep: EducationStep = new EducationStep()) {
  const character = new Character();
  character.version = 2;
  character.educationStep = educationStep;
  return character;
}

function makeTrack(
  attributesRule?: AttributeImprovementRule,
  skillsRule?: DepartmentImprovementRule,
  majorDisciplines: Department[] = [Department.Command, Department.Security],
) {
  return new TrackModel(
    Track.Command,
    'Command',
    Source.Core,
    '',
    majorDisciplines,
    [],
    [],
    attributesRule,
    skillsRule,
  );
}

describe('EducationAttributeController', () => {
  beforeEach(() => {
    dispatchMock.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('returns attribute values, visibility, and no delta or instructions', () => {
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Control];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.isShown(Attribute.Control)).toBe(true);
    expect(controller.isEditable(Attribute.Control)).toBe(true);
    expect(controller.getValue(Attribute.Control)).toBe(8);
    expect(controller.getValue(Attribute.Daring)).toBe(7);
    expect(controller.getDeltaValue(Attribute.Control)).toBeUndefined();
    expect(controller.instructions).toEqual([]);
  });

  test('allows an increase when no picks are used and no rule applies', () => {
    const controller = new EducationAttributeController(
      makeCharacter(),
      makeTrack(),
    );

    expect(controller.canIncrease(Attribute.Control)).toBe(true);
  });

  test('blocks an increase when the attribute is already at maximum', () => {
    const educationStep = new EducationStep();
    educationStep.attributes = [
      Attribute.Control,
      Attribute.Control,
      Attribute.Control,
      Attribute.Control,
      Attribute.Control,
    ];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.getValue(Attribute.Control)).toBe(12);
    expect(controller.canIncrease(Attribute.Control)).toBe(false);
  });

  test('blocks an increase after three attribute picks', () => {
    const educationStep = new EducationStep();
    educationStep.attributes = [
      Attribute.Control,
      Attribute.Daring,
      Attribute.Fitness,
    ];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Attribute.Reason)).toBe(false);
  });

  test('requires a required attribute on the third pick', () => {
    const rule = new AttributeImprovementRule(
      ImprovementRuleType.AT_LEAST_ONE,
      Attribute.Control,
      Attribute.Daring,
    );
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Reason, Attribute.Presence];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(rule),
    );

    expect(controller.isRequiredAttributeRuleSatisfied()).toBe(false);
    expect(controller.canIncrease(Attribute.Fitness)).toBe(false);
    expect(controller.canIncrease(Attribute.Control)).toBe(true);
  });

  test('allows a free second pick before the required attribute rule is met', () => {
    const rule = new AttributeImprovementRule(
      ImprovementRuleType.AT_LEAST_ONE,
      Attribute.Control,
      Attribute.Daring,
    );
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Reason];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(rule),
    );

    expect(controller.canIncrease(Attribute.Fitness)).toBe(true);
  });

  test('satisfies the required attribute rule via any listed attribute', () => {
    const rule = new AttributeImprovementRule(
      ImprovementRuleType.AT_LEAST_ONE,
      Attribute.Control,
      Attribute.Daring,
    );
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Daring];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(rule),
    );

    expect(controller.isRequiredAttributeRuleSatisfied()).toBe(true);
    expect(controller.canIncrease(Attribute.Reason)).toBe(true);
  });

  test('limits an attribute to two picks', () => {
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Control, Attribute.Control];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Attribute.Control)).toBe(false);
    expect(controller.canIncrease(Attribute.Daring)).toBe(true);
  });

  test('allows decrease only for attributes in the education step', () => {
    const educationStep = new EducationStep();
    educationStep.attributes = [Attribute.Control];
    const controller = new EducationAttributeController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canDecrease(Attribute.Control)).toBe(true);
    expect(controller.canDecrease(Attribute.Daring)).toBe(false);
  });

  test('dispatches attribute modifications in the education context', () => {
    const controller = new EducationAttributeController(
      makeCharacter(),
      makeTrack(),
    );

    controller.onIncrease(Attribute.Control);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterAttribute(Attribute.Control, StepContext.Education),
    );

    controller.onDecrease(Attribute.Control);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterAttribute(Attribute.Control, StepContext.Education, false),
    );
  });
});

describe('EducationPrimaryDisciplineController', () => {
  beforeEach(() => {
    dispatchMock.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('shows and reads only major disciplines', () => {
    const controller = new EducationPrimaryDisciplineController(
      makeCharacter(),
      makeTrack(),
    );

    expect(controller.isShown(Department.Command)).toBe(true);
    expect(controller.isShown(Department.Science)).toBe(false);
    expect(controller.isEditable(Department.Command)).toBe(true);
    expect(controller.getValue(Department.Command)).toBe(1);
  });

  test('allows an increase until the primary discipline is selected', () => {
    const educationStep = new EducationStep();
    const controller = new EducationPrimaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Department.Command)).toBe(true);
    expect(controller.canDecrease(Department.Command)).toBe(false);

    educationStep.primaryDiscipline = Department.Command;
    expect(controller.canIncrease(Department.Command)).toBe(false);
    expect(controller.canDecrease(Department.Command)).toBe(true);
    expect(controller.canDecrease(Department.Security)).toBe(false);
    expect(controller.getValue(Department.Command)).toBe(3);
  });

  test('blocks an increase when the department is already at maximum', () => {
    jest.spyOn(Character, 'maxDepartment').mockReturnValue(3);
    const educationStep = new EducationStep();
    educationStep.disciplines = [Department.Command, Department.Command];
    const controller = new EducationPrimaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Department.Command)).toBe(false);
  });

  test('dispatches primary discipline modifications with major disciplines', () => {
    const track = makeTrack();
    const controller = new EducationPrimaryDisciplineController(
      makeCharacter(),
      track,
    );

    controller.onIncrease(Department.Command);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterDiscipline(
        Department.Command,
        StepContext.Education,
        true,
        track.majorDisciplines,
      ),
    );

    controller.onDecrease(Department.Command);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterDiscipline(
        Department.Command,
        StepContext.Education,
        false,
        track.majorDisciplines,
      ),
    );
  });
});

describe('EducationSecondaryDisciplineController', () => {
  beforeEach(() => {
    dispatchMock.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('excludes the primary discipline when it is selected, otherwise major disciplines', () => {
    const educationStep = new EducationStep();
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.isShown(Department.Command)).toBe(false);
    expect(controller.isShown(Department.Science)).toBe(true);
    expect(controller.isEditable(Department.Science)).toBe(true);
    expect(controller.getValue(Department.Science)).toBe(1);

    educationStep.primaryDiscipline = Department.Command;
    expect(controller.isShown(Department.Command)).toBe(false);
    expect(controller.isShown(Department.Security)).toBe(true);
  });

  test('blocks an increase when the department is already at maximum', () => {
    const educationStep = new EducationStep();
    educationStep.primaryDiscipline = Department.Command;
    educationStep.disciplines = [
      Department.Command,
      Department.Command,
      Department.Command,
    ];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Department.Command)).toBe(false);
  });

  test('blocks an increase at three picks with a decrement and two picks without one', () => {
    const educationStep = new EducationStep();
    educationStep.disciplines = [
      Department.Conn,
      Department.Science,
      Department.Medicine,
    ];
    educationStep.decrementDisciplines = [Department.Security];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Department.Engineering)).toBe(false);

    educationStep.decrementDisciplines = [];
    expect(controller.canIncrease(Department.Engineering)).toBe(true);

    educationStep.disciplines = [Department.Conn, Department.Science];
    expect(controller.canIncrease(Department.Engineering)).toBe(false);

    educationStep.decrementDisciplines = [Department.Security];
    expect(controller.canIncrease(Department.Engineering)).toBe(true);
  });

  test('blocks an increase on an already selected discipline', () => {
    const educationStep = new EducationStep();
    educationStep.disciplines = [Department.Conn, Department.Science];
    educationStep.decrementDisciplines = [Department.Security];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(),
    );

    expect(controller.canIncrease(Department.Conn)).toBe(false);
  });

  test('allows an increase once required disciplines are satisfied', () => {
    const rule = new DepartmentImprovementRule(
      ImprovementRuleType.MUST_INCLUDE_ALL,
      Department.Conn,
    );
    const educationStep = new EducationStep();
    educationStep.disciplines = [Department.Conn];
    educationStep.decrementDisciplines = [Department.Security];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(undefined, rule),
    );

    expect(controller.isRequiredDisciplineRuleSatisfied()).toBe(true);
    expect(controller.canIncrease(Department.Engineering)).toBe(true);
  });

  test('allows an increase on a listed discipline when the required rule is unmet', () => {
    const rule = new DepartmentImprovementRule(
      ImprovementRuleType.AT_LEAST_ONE,
      Department.Science,
      Department.Medicine,
    );
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(),
      makeTrack(undefined, rule),
    );

    expect(controller.isRequiredDisciplineRuleSatisfied()).toBe(false);
    expect(controller.canIncrease(Department.Science)).toBe(true);
  });

  test('allows an at-least-one discipline only when no secondary pick is used', () => {
    const rule = new DepartmentImprovementRule(
      ImprovementRuleType.AT_LEAST_ONE,
      Department.Science,
    );
    const educationStep = new EducationStep();
    educationStep.disciplines = [Department.Engineering];
    educationStep.decrementDisciplines = [Department.Security];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(undefined, rule),
    );

    expect(controller.canIncrease(Department.Conn)).toBe(false);

    educationStep.disciplines = [];
    expect(controller.canIncrease(Department.Conn)).toBe(true);
  });

  test('uses remaining required discipline count for other rules', () => {
    const rule = new DepartmentImprovementRule(
      ImprovementRuleType.MUST_INCLUDE_ALL,
      Department.Conn,
      Department.Science,
    );
    const educationStep = new EducationStep();
    educationStep.primaryDiscipline = Department.Conn;
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(undefined, rule),
    );

    expect(controller.countRequiredDisciplines()).toBe(1);
    expect(controller.canIncrease(Department.Engineering)).toBe(true);

    educationStep.primaryDiscipline = Department.Command;
    expect(controller.countRequiredDisciplines()).toBe(0);
    expect(controller.canIncrease(Department.Engineering)).toBe(false);
  });

  test('counts required disciplines among secondary picks', () => {
    const rule = new DepartmentImprovementRule(
      ImprovementRuleType.MUST_INCLUDE_ALL,
      Department.Conn,
      Department.Science,
    );
    const educationStep = new EducationStep();
    educationStep.primaryDiscipline = Department.Command;
    educationStep.disciplines = [Department.Conn, Department.Medicine];
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(undefined, rule),
    );

    expect(controller.countRequiredDisciplines()).toBe(1);
  });

  test('treats a missing skills rule or a decrement rule as satisfied', () => {
    expect(
      new EducationSecondaryDisciplineController(
        makeCharacter(),
        makeTrack(),
      ).isRequiredDisciplineRuleSatisfied(),
    ).toBe(true);
    expect(
      new EducationSecondaryDisciplineController(
        makeCharacter(),
        makeTrack(
          undefined,
          new DepartmentImprovementRule(
            ImprovementRuleType.MAY_DECREMENT_ONE,
            Department.Conn,
          ),
        ),
      ).isRequiredDisciplineRuleSatisfied(),
    ).toBe(true);
  });

  test('allows decrease for selected disciplines or a single optional decrement', () => {
    const educationStep = new EducationStep();
    const decrementRule = new DepartmentImprovementRule(
      ImprovementRuleType.MAY_DECREMENT_ONE,
    );
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(educationStep),
      makeTrack(undefined, decrementRule),
    );

    expect(controller.canDecrease(Department.Conn)).toBe(true);

    educationStep.decrementDisciplines = [Department.Science];
    expect(controller.canDecrease(Department.Conn)).toBe(false);

    educationStep.disciplines = [Department.Conn];
    expect(controller.canDecrease(Department.Conn)).toBe(true);

    const plainController = new EducationSecondaryDisciplineController(
      makeCharacter(),
      makeTrack(),
    );
    expect(plainController.canDecrease(Department.Conn)).toBe(false);
  });

  test('dispatches secondary discipline modifications in the education context', () => {
    const controller = new EducationSecondaryDisciplineController(
      makeCharacter(),
      makeTrack(),
    );

    controller.onIncrease(Department.Science);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterDiscipline(
        Department.Science,
        StepContext.Education,
        true,
      ),
    );

    controller.onDecrease(Department.Science);
    expect(dispatchMock).toHaveBeenCalledWith(
      modifyCharacterDiscipline(
        Department.Science,
        StepContext.Education,
        false,
      ),
    );
  });
});
