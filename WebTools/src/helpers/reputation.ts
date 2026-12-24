// End-of-mission Reputation rolls (2e Core Rulebook, pp. 169-175).

export const MIN_REPUTATION = 0;
export const MAX_REPUTATION = 5;

// The book's yes/no questions. A "yes" counts as one influence.
export enum PositiveInfluence {
  MissionSuccessful,
  UsedDirectives,
  ObeyedOrders,
  PreventedCombat,
  CommonGround,
  SavedLives,
  RenderedAid,
}

export enum NegativeInfluence {
  MissionFailed,
  ChallengedDirective,
  Disobedient,
  PersonnelKilled,
  UnjustifiedForce,
  LethalForce,
  UnnecessaryRisks,
  InnocentLivesLost,
  LiedOrCoerced,
  PermittedUnethical,
}

export const allPositiveInfluences = () =>
  Object.values(PositiveInfluence).filter(
    (v) => typeof v === 'number',
  ) as PositiveInfluence[];

export const allNegativeInfluences = () =>
  Object.values(NegativeInfluence).filter(
    (v) => typeof v === 'number',
  ) as NegativeInfluence[];

export const reputationTargetNumber = (reputation: number) => 7 + reputation;

// A die at or above this value is a complication. Unspent Reprimands widen
// the range: 0 → 20, 1 → 19-20 … 5 or more → 15-20.
export const complicationThreshold = (reprimands: number) =>
  20 - Math.min(Math.max(reprimands, 0), 5);

export interface ReputationDieResult {
  value: number;
  successes: number;
  complication: boolean;
}

export interface ReputationRollOutcome {
  targetNumber: number;
  difficulty: number;
  dice: ReputationDieResult[];
  successes: number;
  complications: number;
  passed: boolean;
  acclaim: number;
  reprimands: number;
}

export const isValidDie = (value: number) =>
  Number.isInteger(value) && value >= 1 && value <= 20;

export function scoreReputationRoll(
  dice: number[],
  reputation: number,
  difficulty: number,
  reprimandsBefore: number,
): ReputationRollOutcome {
  const targetNumber = reputationTargetNumber(reputation);
  const threshold = complicationThreshold(reprimandsBefore);
  const results = dice.map((value) => ({
    value,
    successes: value <= reputation ? 2 : value <= targetNumber ? 1 : 0,
    complication: value >= threshold,
  }));
  const successes = results.reduce((sum, d) => sum + d.successes, 0);
  const complications = results.filter((d) => d.complication).length;
  const passed = successes >= difficulty;
  return {
    targetNumber,
    difficulty,
    dice: results,
    successes,
    complications,
    passed,
    acclaim: passed ? successes - difficulty : 0,
    // Complications only cost anything when the roll fails.
    reprimands: passed ? 0 : difficulty - successes + complications,
  };
}

export function rollD20s(count: number, random: () => number = secureRandom) {
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    result.push(Math.floor(random() * 20) + 1);
  }
  return result;
}

function secureRandom() {
  const crypto = globalThis.crypto;
  if (crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] / 2 ** 32;
  }
  return Math.random();
}

// What Acclaim and Reprimands can be spent on.
export enum AcclaimOption {
  Award,
  CommendAnother,
  Elevation,
  GainFavor,
  IncreaseReputation,
  Promotion,
  Status,
}

export enum ReprimandOption {
  CourtMartial,
  Demotion,
  Detention,
  GainAntipathy,
  ReduceReputation,
  ShameByAssociation,
  Status,
  StrippedOfAward,
}

export const allAcclaimOptions = () =>
  Object.values(AcclaimOption).filter(
    (v) => typeof v === 'number',
  ) as AcclaimOption[];

export const allReprimandOptions = () =>
  Object.values(ReprimandOption).filter(
    (v) => typeof v === 'number',
  ) as ReprimandOption[];

// Favor and antipathy cost more for important NPCs (p. 172, p. 175).
export enum NpcStatus {
  Ordinary,
  ShipCommander,
  HighRanking,
}

const statusSurcharge = (status: NpcStatus) =>
  status === NpcStatus.HighRanking
    ? 2
    : status === NpcStatus.ShipCommander
      ? 1
      : 0;

export const favorCost = (status: NpcStatus, notStarfleet: boolean) =>
  1 + statusSurcharge(status) + (notStarfleet ? 1 : 0);

// Antipathy has no surcharge for NPCs outside Starfleet.
export const antipathyCost = (status: NpcStatus) => 1 + statusSurcharge(status);

export const fixedAcclaimCost = (option: AcclaimOption) => {
  switch (option) {
    case AcclaimOption.CommendAnother:
      return 1;
    case AcclaimOption.Elevation:
    case AcclaimOption.Promotion:
    case AcclaimOption.Status:
      return 3;
    default:
      return undefined;
  }
};

export const fixedReprimandCost = (option: ReprimandOption) => {
  switch (option) {
    case ReprimandOption.CourtMartial:
      return 5;
    case ReprimandOption.Demotion:
    case ReprimandOption.Status:
      return 3;
    case ReprimandOption.Detention:
    case ReprimandOption.ShameByAssociation:
      return 2;
    default:
      return undefined;
  }
};

// Raising Reputation costs the new rating; lowering it costs the old one.
export const increaseReputationCost = (reputation: number) => reputation + 1;
export const reduceReputationCost = (reputation: number) => reputation;
