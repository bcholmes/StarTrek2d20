import i18next from 'i18next';
import { makeKey } from '../common/translationKey';

// Starfleet awards bought with Acclaim (2e Core Rulebook, pp. 173-175).
// Summaries are paraphrased; the page reference points to the full text.
export enum Award {
  PikeMedalOfValor,
  CochraneMedalOfExcellence,
  GrankiteOrderOfTactics,
  KaragiteOrderOfHeroism,
  LegionOfHonor,
  PalmLeafPeaceMission,
  CitationForConspicuousGallantry,
  DecorationOfGallantry,
  StarCross,
  MedalOfHonor,
  SurgeonsDecoration,
}

export class AwardModel {
  readonly id: Award;
  readonly name: string;
  readonly cost: number;
  readonly page: number;
  readonly repeatable: boolean;
  // Some awards name a detail when earned: a focus or a peace mission.
  readonly needsDetail: boolean;
  private readonly condition: string;
  private readonly benefit: string;

  constructor(
    id: Award,
    name: string,
    cost: number,
    page: number,
    condition: string,
    benefit: string,
    options: { repeatable?: boolean; needsDetail?: boolean } = {},
  ) {
    this.id = id;
    this.name = name;
    this.cost = cost;
    this.page = page;
    this.condition = condition;
    this.benefit = benefit;
    this.repeatable = options.repeatable ?? false;
    this.needsDetail = options.needsDetail ?? false;
  }

  private localized(suffix: string, fallback: string) {
    const key = makeKey('Award.', Award[this.id], suffix);
    const result = i18next.t(key);
    return result && result !== key ? result : fallback;
  }

  get localizedName() {
    return this.localized('', this.name);
  }

  get localizedCondition() {
    return this.localized('.condition', this.condition);
  }

  get localizedBenefit() {
    return this.localized('.benefit', this.benefit);
  }
}

// One line on a character sheet: an award, the detail it was earned for (a
// focus or a peace mission) and how many times it is held.
export class HeldAwardSummary {
  readonly model: AwardModel;
  readonly detail?: string;
  readonly count: number;

  constructor(model: AwardModel, detail: string | undefined, count: number) {
    this.model = model;
    this.detail = detail;
    this.count = count;
  }

  // "Palm Leaf of Axanar Peace Mission", "Cochrane Medal of Excellence
  // (Warp Theory)", "Starfleet Medal of Honor (x2)".
  get displayName() {
    let name = this.model.localizedName;
    const detail = this.detail?.trim();
    if (detail) {
      name = name.includes('(X)')
        ? name.replace('(X)', detail)
        : name + ' (' + detail + ')';
    }
    if (this.count > 1) {
      name += ' ' + i18next.t('Award.text.count', { count: this.count });
    }
    return name;
  }

  get pageReference() {
    return i18next.t('ReputationRoll.award.page', { page: this.model.page });
  }
}

class Awards {
  private awards: AwardModel[] = [
    new AwardModel(
      Award.PikeMedalOfValor,
      'Christopher Pike Medal of Valor',
      4,
      173,
      'Led their crew through several difficult missions, facing personal danger in at least two.',
      'Once per mission, treat the d20 for a Direct task as a 1.',
    ),
    new AwardModel(
      Award.CochraneMedalOfExcellence,
      'Cochrane Medal of Excellence',
      3,
      173,
      'Made a significant contribution to a field of science or engineering.',
      'Pick a related focus. Once per mission, spending Determination on a task with it gives two Determination benefits.',
      { needsDetail: true },
    ),
    new AwardModel(
      Award.GrankiteOrderOfTactics,
      'Grankite Order of Tactics',
      3,
      173,
      'Showed exceptional tactical thinking that decided the mission or saved the ship and crew.',
      'Once per mission, a trait created to represent a tactic or strategy gains a level of Potency.',
    ),
    new AwardModel(
      Award.KaragiteOrderOfHeroism,
      'Karagite Order of Heroism',
      3,
      173,
      'Faced extreme danger and overwhelming odds, survived, and defended a Federation world or outpost.',
      'Once per mission, Avoid an Injury for free, or spend 2 Momentum and take a complication to ignore one breach to the ship.',
    ),
    new AwardModel(
      Award.LegionOfHonor,
      'Legion of Honor',
      4,
      174,
      'None.',
      'Once per mission, gain 2 bonus Momentum on a successful task, or ignore one complication.',
    ),
    new AwardModel(
      Award.PalmLeafPeaceMission,
      'Palm Leaf of (X) Peace Mission',
      3,
      174,
      'The mission secured peace between warring powers or saw a peace treaty signed. Everyone involved is eligible.',
      'Once per mission, a Persuade task to prevent violence can succeed automatically by spending Momentum equal to its Difficulty.',
      { needsDetail: true },
    ),
    new AwardModel(
      Award.CitationForConspicuousGallantry,
      'Starfleet Citation for Conspicuous Gallantry',
      2,
      174,
      'Succeeded at a particularly heroic, risky or daring action.',
      'Once per mission, after paying for an Immediate Momentum spend with Threat, roll a d20; at or under Daring removes 1 Threat.',
    ),
    new AwardModel(
      Award.DecorationOfGallantry,
      'Starfleet Decoration of Gallantry',
      2,
      174,
      'Triumphed over an extremely difficult or dangerous situation.',
      'Once per mission, halve the Severity of an Injury before avoiding it.',
    ),
    new AwardModel(
      Award.StarCross,
      'Star Cross',
      3,
      174,
      'None.',
      'Once per mission, double the focus range for one task: dice at or under twice the department score count as two successes.',
    ),
    new AwardModel(
      Award.MedalOfHonor,
      'Starfleet Medal of Honor',
      5,
      174,
      'None. Can be earned more than once.',
      'Once per mission per medal held (at most once per task), gain 2 bonus Momentum on a successful task.',
      { repeatable: true },
    ),
    new AwardModel(
      Award.SurgeonsDecoration,
      'Starfleet Surgeons’ Decoration',
      3,
      175,
      'A medical officer who went above and beyond to save patients or resolve a medical crisis.',
      'Once per mission, reduce the Difficulty of one Medicine task by 2 (minimum 1).',
    ),
  ];

  getAwards() {
    return [...this.awards];
  }

  getAward(id: Award) {
    return this.awards.find((a) => a.id === id);
  }

  // Groups the awards a character holds, in the order first earned, so that
  // repeated awards are listed once with a count.
  summarize(held: { award: Award; detail?: string }[]) {
    const result: HeldAwardSummary[] = [];
    held.forEach((h) => {
      const model = this.getAward(h.award);
      if (model == null) return;
      const detail = h.detail?.trim() || undefined;
      const index = result.findIndex(
        (r) => r.model.id === h.award && r.detail === detail,
      );
      if (index >= 0) {
        result[index] = new HeldAwardSummary(
          model,
          detail,
          result[index].count + 1,
        );
      } else {
        result.push(new HeldAwardSummary(model, detail, 1));
      }
    });
    return result;
  }
}

export const AwardsHelper = new Awards();
