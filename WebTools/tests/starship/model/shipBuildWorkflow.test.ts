import { describe, expect, test } from '@jest/globals';
import { ShipBuildType } from '../../../src/common/shipBuildType';
import { PageIdentity } from '../../../src/pages/pageIdentity';
import {
  ShipBuildWorkflow,
  ShipBuildWorkflowStep,
} from '../../../src/starship/model/shipBuildWorkflow';

const stepsOf = (workflow: ShipBuildWorkflow) =>
  workflow.steps.map((step) => [step.name, step.page]);

describe('ShipBuildWorkflow', () => {
  test('currentStep and peekNextStep follow currentStepIndex', () => {
    const steps = [
      new ShipBuildWorkflowStep('First', PageIdentity.StarshipTypeSelection),
      new ShipBuildWorkflowStep('Second', PageIdentity.SpaceframeSelection),
    ];
    const workflow = new ShipBuildWorkflow(steps);
    expect(workflow.currentStepIndex).toBe(0);
    expect(workflow.currentStep()).toBe(steps[0]);
    expect(workflow.peekNextStep()).toBe(steps[1]);

    workflow.currentStepIndex = 1;
    expect(workflow.currentStep()).toBe(steps[1]);
    expect(workflow.peekNextStep()).toBeUndefined();
  });

  test('constructor accepts an explicit starting step index', () => {
    const steps = [
      new ShipBuildWorkflowStep('First', PageIdentity.StarshipTypeSelection),
      new ShipBuildWorkflowStep('Second', PageIdentity.SpaceframeSelection),
    ];
    const workflow = new ShipBuildWorkflow(steps, 1);
    expect(workflow.currentStep()).toBe(steps[1]);
  });

  test('createSimpleBuildWorkflow returns four steps starting at index zero', () => {
    const workflow = ShipBuildWorkflow.createSimpleBuildWorkflow();
    expect(workflow.currentStepIndex).toBe(0);
    expect(stepsOf(workflow)).toEqual([
      ['Starship Stats', PageIdentity.SimpleStarship],
      ['Talent Selection', PageIdentity.StarshipTalentSelection],
      ['Weapon Selection', PageIdentity.StarshipWeaponsSelection],
      ['Final Details', PageIdentity.FinalStarshipDetails],
    ]);
  });

  test('createStarshipBuildWorkflow includes Service Record for version 2', () => {
    const workflow = ShipBuildWorkflow.createStarshipBuildWorkflow(2);
    expect(workflow.currentStepIndex).toBe(1);
    expect(workflow.currentStep().name).toBe('Spaceframe');
    expect(stepsOf(workflow)).toEqual([
      ['Starship Type', PageIdentity.StarshipTypeSelection],
      ['Spaceframe', PageIdentity.SpaceframeSelection],
      ['Mission Profile', PageIdentity.MissionProfileSelection],
      ['Talent Selection', PageIdentity.StarshipTalentSelection],
      ['Service Record', PageIdentity.StarshipServiceRecord],
      ['Refits', PageIdentity.StarshipRefits],
      ['Final Details', PageIdentity.FinalStarshipDetails],
    ]);
  });

  test('createStarshipBuildWorkflow omits Service Record for version 1', () => {
    const workflow = ShipBuildWorkflow.createStarshipBuildWorkflow(1);
    expect(workflow.currentStepIndex).toBe(1);
    expect(stepsOf(workflow)).toEqual([
      ['Starship Type', PageIdentity.StarshipTypeSelection],
      ['Spaceframe', PageIdentity.SpaceframeSelection],
      ['Mission Profile', PageIdentity.MissionProfileSelection],
      ['Talent Selection', PageIdentity.StarshipTalentSelection],
      ['Refits', PageIdentity.StarshipRefits],
      ['Final Details', PageIdentity.FinalStarshipDetails],
    ]);
  });

  test('createSmallCraftBuildWorkflow omits Talent Selection for pods', () => {
    const workflow = ShipBuildWorkflow.createSmallCraftBuildWorkflow(
      ShipBuildType.Pod,
    );
    expect(workflow.currentStepIndex).toBe(1);
    expect(stepsOf(workflow)).toEqual([
      ['Starship Type', PageIdentity.StarshipTypeSelection],
      ['Small Craft Stats', PageIdentity.SmallCraftStats],
      ['Weapon Selection', PageIdentity.StarshipWeaponsSelection],
      ['Final Details', PageIdentity.FinalStarshipDetails],
    ]);
  });

  test('createSmallCraftBuildWorkflow includes Talent Selection for shuttlecraft', () => {
    const workflow = ShipBuildWorkflow.createSmallCraftBuildWorkflow(
      ShipBuildType.Shuttlecraft,
    );
    expect(workflow.currentStepIndex).toBe(1);
    expect(stepsOf(workflow)).toEqual([
      ['Starship Type', PageIdentity.StarshipTypeSelection],
      ['Small Craft Stats', PageIdentity.SmallCraftStats],
      ['Talent Selection', PageIdentity.StarshipTalentSelection],
      ['Weapon Selection', PageIdentity.StarshipWeaponsSelection],
      ['Final Details', PageIdentity.FinalStarshipDetails],
    ]);
  });
});
