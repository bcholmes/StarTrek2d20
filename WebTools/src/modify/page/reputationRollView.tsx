import React, { useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import { useTranslation } from 'react-i18next';
import { Button } from 'react-bootstrap';
import { Header } from '../../components/header';
import { CheckBox } from '../../components/checkBox';
import { Dialog } from '../../components/dialog';
import {
  DropDownElement,
  DropDownSelect,
} from '../../components/dropDownInput';
import { NumericValueChangeView } from './numericValueChangeView';
import type { ICharacterProperties } from '../../solo/page/soloCharacterProperties';
import {
  CharacterRank,
  ReputationRollStep,
  ReputationSpend,
} from '../../common/character';
import { makeKey } from '../../common/translationKey';
import { store } from '../../state/store';
import { addCharacterReputationRoll } from '../../state/characterActions';
import {
  AcclaimOption,
  MAX_REPUTATION,
  NegativeInfluence,
  NpcStatus,
  PositiveInfluence,
  ReprimandOption,
  allNegativeInfluences,
  allPositiveInfluences,
  antipathyCost,
  complicationThreshold,
  favorCost,
  fixedAcclaimCost,
  fixedReprimandCost,
  increaseReputationCost,
  isValidDie,
  reduceReputationCost,
  reputationTargetNumber,
  rollD20s,
  scoreReputationRoll,
} from '../../helpers/reputation';
import { AwardsHelper } from '../../helpers/awards';
import { describeReputationSpend } from './reputationSpendText';
import type { Award } from '../../helpers/awards';
import { RanksHelper } from '../../helpers/ranks';
import { isCadetRank, isEnlistedRank } from '../../token/model/rankHelper';

interface IReputationRollViewProperties extends ICharacterProperties {
  onNextStep: () => void;
  onPreviousStep: () => void;
}

enum Phase {
  Questions,
  Dice,
  Spend,
}

type RollMode = 'app' | 'manual';

export const ReputationRollView: React.FC<IReputationRollViewProperties> = ({
  character,
  onNextStep,
  onPreviousStep,
}) => {
  const { t } = useTranslation();
  const reputation = character.reputation;
  const reprimandsBefore = character.reprimands;
  const latestLog = character.logEntries?.[character.logEntries.length - 1];

  const [phase, setPhase] = useState(Phase.Questions);
  const [adventure, setAdventure] = useState(latestLog?.adventureTitle ?? '');
  const [positive, setPositive] = useState<PositiveInfluence[]>([]);
  const [negative, setNegative] = useState<NegativeInfluence[]>([]);
  const [extraPositive, setExtraPositive] = useState(0);
  const [extraNegative, setExtraNegative] = useState(0);
  const [mode, setMode] = useState<RollMode | undefined>(undefined);
  const [dice, setDice] = useState<number[]>([]);
  const [manualDice, setManualDice] = useState<string[]>([]);
  const [spends, setSpends] = useState<ReputationSpend[]>([]);

  const diceCount = positive.length + extraPositive;
  const difficulty = negative.length + extraNegative;
  const targetNumber = reputationTargetNumber(reputation);
  const threshold = complicationThreshold(reprimandsBefore);

  const outcome = useMemo(
    () =>
      phase === Phase.Questions
        ? undefined
        : scoreReputationRoll(dice, reputation, difficulty, reprimandsBefore),
    [phase, dice, reputation, difficulty, reprimandsBefore],
  );
  const rolled = dice.length === diceCount;

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const startRoll = (selected: RollMode) => {
    setMode(selected);
    setDice([]);
    setManualDice(Array(diceCount).fill(''));
    setSpends([]);
    setPhase(Phase.Dice);
  };

  const applyManualDice = () => {
    const values = manualDice.map((d) => Number(d));
    if (values.some((v) => !isValidDie(v))) {
      Dialog.show(t('ReputationRoll.error.dieRange'));
    } else {
      setDice(values);
    }
  };

  // --- Spending --------------------------------------------------------

  const acclaimAvailable = outcome?.acclaim ?? 0;
  const reprimandsAvailable = reprimandsBefore + (outcome?.reprimands ?? 0);
  const spentOf = (kind: 'acclaim' | 'reprimand') =>
    spends.filter((s) => s.kind === kind).reduce((sum, s) => sum + s.cost, 0);
  const acclaimLeft = acclaimAvailable - spentOf('acclaim');
  const reprimandsLeft = reprimandsAvailable - spentOf('reprimand');
  const hasSpend = (kind: 'acclaim' | 'reprimand', option: number) =>
    spends.some((s) => s.kind === kind && s.option === option);

  const addSpend = (spend: ReputationSpend) => {
    const left = spend.kind === 'acclaim' ? acclaimLeft : reprimandsLeft;
    if (spend.cost > left) {
      Dialog.show(
        t(
          spend.kind === 'acclaim'
            ? 'ReputationRoll.error.notEnoughAcclaim'
            : 'ReputationRoll.error.notEnoughReprimands',
        ),
      );
      return false;
    }
    setSpends([...spends, spend]);
    return true;
  };

  const finish = () => {
    if (!outcome) return;
    if (outcome.reprimands > 0 && !spends.some((s) => s.kind === 'reprimand')) {
      Dialog.show(t('ReputationRoll.error.mustSpendReprimand'));
      return;
    }
    const roll = new ReputationRollStep();
    roll.adventureTitle = adventure.trim() || undefined;
    roll.positive = [...positive];
    roll.negative = [...negative];
    roll.extraPositive = extraPositive;
    roll.extraNegative = extraNegative;
    roll.reputationBefore = reputation;
    roll.reprimandsBefore = reprimandsBefore;
    roll.dice = [...dice];
    roll.rolledInApp = mode === 'app';
    roll.acclaim = outcome.acclaim;
    roll.reprimandsGained = outcome.reprimands;
    roll.spends = spends.map((s) => s.copy());
    store.dispatch(addCharacterReputationRoll(roll));
    onNextStep();
  };

  // --- Rendering -------------------------------------------------------

  const renderQuestions = () => (
    <>
      <div className="row">
        <div className="col-12 col-lg-8 mt-4">
          <Header level={2}>{t('ReputationRoll.title')}</Header>
          <Markdown className="mt-4">
            {t('ReputationRoll.instruction')}
          </Markdown>
          <TextField
            id="reputationAdventure"
            labelName={t('ReputationRoll.adventure')}
            value={adventure}
            onChange={setAdventure}
          />
        </div>
      </div>
      <div className="row">
        <div className="col-12 col-md-6 mt-4">
          <Header level={3}>{t('ReputationRoll.positive')}</Header>
          {allPositiveInfluences().map((p) => (
            <CheckBox
              key={'positive-' + p}
              value={p}
              isChecked={positive.includes(p)}
              onChanged={() => setPositive(toggle(positive, p))}
              text={t(
                makeKey('ReputationRoll.positive.', PositiveInfluence[p]),
              )}
            />
          ))}
          <div className="mt-3">
            <NumericValueChangeView
              label={t('ReputationRoll.extraPositive')}
              value={extraPositive}
              showDecrease={extraPositive > 0}
              showIncrease={true}
              onDecrease={() => setExtraPositive(extraPositive - 1)}
              onIncrease={() => setExtraPositive(extraPositive + 1)}
            />
          </div>
        </div>
        <div className="col-12 col-md-6 mt-4">
          <Header level={3}>{t('ReputationRoll.negative')}</Header>
          {allNegativeInfluences().map((n) => (
            <CheckBox
              key={'negative-' + n}
              value={n}
              isChecked={negative.includes(n)}
              onChanged={() => setNegative(toggle(negative, n))}
              text={t(
                makeKey('ReputationRoll.negative.', NegativeInfluence[n]),
              )}
            />
          ))}
          <div className="mt-3">
            <NumericValueChangeView
              label={t('ReputationRoll.extraNegative')}
              value={extraNegative}
              showDecrease={extraNegative > 0}
              showIncrease={true}
              onDecrease={() => setExtraNegative(extraNegative - 1)}
              onIncrease={() => setExtraNegative(extraNegative + 1)}
            />
          </div>
        </div>
      </div>

      <div className="reputation-roll-summary mt-4">
        {t('ReputationRoll.summary', {
          dice: diceCount,
          target: targetNumber,
          reputation,
          difficulty,
          range: threshold === 20 ? '20' : `${threshold}–20`,
        })}
      </div>

      <div className="mt-4">
        <Header level={3}>{t('ReputationRoll.mode')}</Header>
        {diceCount === 0 ? <p>{t('ReputationRoll.noDice')}</p> : undefined}
        <div className="d-flex flex-wrap gap-2 mt-2">
          {diceCount > 0 ? (
            <>
              <Button size="sm" onClick={() => startRoll('app')}>
                {t('ReputationRoll.mode.app')}
              </Button>
              <Button size="sm" onClick={() => startRoll('manual')}>
                {t('ReputationRoll.mode.manual')}
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => startRoll('manual')}>
              {t('Common.button.next')}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5">
        <Button size="sm" onClick={() => onPreviousStep()}>
          {t('Common.button.previous')}
        </Button>
      </div>
    </>
  );

  const renderDie = (
    d: { value: number; successes: number; complication: boolean },
    i: number,
  ) => (
    <div
      key={'die-' + i}
      className={
        'reputation-die' +
        (d.successes === 2 ? ' double' : d.successes === 1 ? ' success' : '') +
        (d.complication ? ' complication' : '')
      }
      title={t('ReputationRoll.dieTitle', {
        successes: d.successes,
        complication: d.complication ? t('ReputationRoll.complication') : '',
      })}
    >
      <D20Shape>
        <text className="reputation-die-value" x="50" y="60">
          {d.value}
        </text>
        <text className="reputation-die-note" x="50" y="71">
          {d.complication
            ? t('ReputationRoll.complication.short')
            : d.successes
              ? '+' + d.successes
              : '—'}
        </text>
      </D20Shape>
    </div>
  );

  const renderOutcome = () => {
    if (!outcome || !rolled) return undefined;
    return (
      <div className="mt-4">
        <div className="d-flex flex-wrap gap-2">
          {outcome.dice.map(renderDie)}
        </div>
        <p className="mt-3">
          {t('ReputationRoll.result.successes', {
            successes: outcome.successes,
            difficulty: outcome.difficulty,
          })}
        </p>
        <p className="reputation-roll-result">
          {outcome.passed
            ? outcome.acclaim > 0
              ? t('ReputationRoll.result.acclaim', { count: outcome.acclaim })
              : t('ReputationRoll.result.noAcclaim')
            : t('ReputationRoll.result.reprimands', {
                count: outcome.reprimands,
                short: outcome.difficulty - outcome.successes,
                complications: outcome.complications,
              })}
        </p>
      </div>
    );
  };

  const renderDice = () => (
    <>
      <div className="row">
        <div className="col-12 col-lg-8 mt-4">
          <Header level={2}>{t('ReputationRoll.dice')}</Header>
          <p className="mt-3">
            {t('ReputationRoll.summary', {
              dice: diceCount,
              target: targetNumber,
              reputation,
              difficulty,
              range: threshold === 20 ? '20' : `${threshold}–20`,
            })}
          </p>

          {diceCount > 0 && mode === 'app' && !rolled ? (
            <Button size="sm" onClick={() => setDice(rollD20s(diceCount))}>
              {t('ReputationRoll.rollButton', { count: diceCount })}
            </Button>
          ) : undefined}

          {diceCount > 0 && mode === 'manual' && !rolled ? (
            <>
              <p>{t('ReputationRoll.enterDice')}</p>
              <div className="d-flex flex-wrap gap-2">
                {manualDice.map((v, i) => (
                  <div
                    key={'manual-' + i}
                    className="reputation-die reputation-die-entry"
                  >
                    <D20Shape />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      autoComplete="off"
                      aria-label={t('ReputationRoll.dieLabel', {
                        number: i + 1,
                      })}
                      value={v}
                      onChange={(e) => {
                        const next = [...manualDice];
                        next[i] = e.target.value.replace(/[^0-9]/g, '');
                        setManualDice(next);
                      }}
                    />
                  </div>
                ))}
              </div>
              <Button size="sm" className="mt-3" onClick={applyManualDice}>
                {t('ReputationRoll.scoreButton')}
              </Button>
            </>
          ) : undefined}

          {renderOutcome()}
        </div>
      </div>

      <div className="mt-5 d-flex justify-content-between">
        <Button
          size="sm"
          onClick={() => setPhase(Phase.Questions)}
          disabled={mode === 'app' && rolled && diceCount > 0}
        >
          {t('Common.button.previous')}
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (!rolled) {
              Dialog.show(t('ReputationRoll.error.rollFirst'));
            } else if (
              (outcome?.acclaim ?? 0) > 0 ||
              (outcome?.reprimands ?? 0) > 0 ||
              reprimandsBefore > 0
            ) {
              setPhase(Phase.Spend);
            } else {
              finish();
            }
          }}
        >
          {t('Common.button.next')}
        </Button>
      </div>
    </>
  );

  const renderSpendList = () =>
    spends.length ? (
      <ul className="reputation-tally-list">
        {spends.map((s, i) => (
          <li key={'spend-' + i}>
            <span>{describeReputationSpend(s, t)}</span>
            <Button
              size="sm"
              variant="link"
              className="p-0 ms-2 reputation-tally-remove"
              onClick={() => setSpends(spends.filter((_, j) => j !== i))}
            >
              {t('ReputationRoll.remove')}
            </Button>
          </li>
        ))}
      </ul>
    ) : (
      <p className="reputation-tally-empty">{t('ReputationRoll.tally.none')}</p>
    );

  const renderPips = (total: number, left: number, kind: string) => (
    <div className="reputation-tally-pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={kind + '-pip-' + i}
          className={
            'reputation-pip ' + kind + (i < total - left ? ' spent' : '')
          }
        />
      ))}
    </div>
  );

  const renderTallyLine = (
    labelKey: string,
    total: number,
    left: number,
    kind: string,
  ) => (
    <div className="reputation-tally-line" aria-live="polite">
      <div className="d-flex justify-content-between align-items-baseline">
        <span>{t(labelKey)}</span>
        <span className="reputation-tally-left">
          {t('ReputationRoll.tally.left', { count: left })}
        </span>
      </div>
      {renderPips(total, left, kind)}
      <div className="reputation-tally-detail">
        {t('ReputationRoll.tally.spent', {
          spent: total - left,
          total: total,
        })}
      </div>
    </div>
  );

  const renderTally = () => (
    <div className="reputation-tally">
      <div className="reputation-tally-title">
        {t('ReputationRoll.tally.title')}
      </div>
      {acclaimAvailable > 0
        ? renderTallyLine(
            'ReputationRoll.tally.acclaim',
            acclaimAvailable,
            acclaimLeft,
            'acclaim',
          )
        : undefined}
      {reprimandsAvailable > 0
        ? renderTallyLine(
            'ReputationRoll.tally.reprimands',
            reprimandsAvailable,
            reprimandsLeft,
            'reprimand',
          )
        : undefined}
      <div className="reputation-tally-title mt-3">
        {t('ReputationRoll.tally.chosen')}
      </div>
      {renderSpendList()}
    </div>
  );

  const renderSpend = () => (
    <>
      <div className="row">
        <div className="col-12 col-lg-4 order-lg-2 mt-4">{renderTally()}</div>
        <div className="col-12 col-lg-8 order-lg-1 mt-4">
          {acclaimAvailable > 0 ? (
            <>
              <Header level={2}>
                {t('ReputationRoll.spendAcclaim', { count: acclaimLeft })}
              </Header>
              <Markdown className="mt-3">
                {t('ReputationRoll.spendAcclaim.instruction')}
              </Markdown>
              <AcclaimOptions
                character={character}
                reputation={reputation}
                left={acclaimLeft}
                hasSpend={(o) => hasSpend('acclaim', o)}
                spends={spends}
                onAdd={addSpend}
              />
            </>
          ) : undefined}

          {reprimandsAvailable > 0 ? (
            <>
              <Header level={2} className="mt-4">
                {t('ReputationRoll.spendReprimands', { count: reprimandsLeft })}
              </Header>
              <Markdown className="mt-3">
                {(outcome?.reprimands ?? 0) > 0
                  ? t('ReputationRoll.spendReprimands.instruction')
                  : t('ReputationRoll.spendReprimands.optional')}
              </Markdown>
              <ReprimandOptions
                character={character}
                reputation={reputation}
                left={reprimandsLeft}
                hasSpend={(o) => hasSpend('reprimand', o)}
                onAdd={addSpend}
              />
            </>
          ) : undefined}

          {acclaimLeft > 0 ? (
            <p className="mt-4 text-warning">
              {t('ReputationRoll.unspentAcclaim', { count: acclaimLeft })}
            </p>
          ) : undefined}
        </div>
      </div>

      <div className="mt-5 d-flex justify-content-between">
        <Button size="sm" onClick={() => setPhase(Phase.Dice)}>
          {t('Common.button.previous')}
        </Button>
        <Button size="sm" onClick={finish}>
          {t('Common.button.finish')}
        </Button>
      </div>
    </>
  );

  switch (phase) {
    case Phase.Dice:
      return renderDice();
    case Phase.Spend:
      return renderSpend();
    default:
      return renderQuestions();
  }
};

// A d20 drawn as a hexagon with its central face, used for rolled dice and
// for the boxes where players type in their own rolls.
const D20Shape: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <polygon className="reputation-die-facets" points="50,15 86,75 14,75" />
    <path
      className="reputation-die-facets"
      d="M50,15 L50,3 M50,15 L7,27 M50,15 L93,27 M86,75 L93,27 M86,75 L93,73 M86,75 L50,97 M14,75 L7,27 M14,75 L7,73 M14,75 L50,97"
    />
    <polygon
      className="reputation-die-outline"
      points="50,3 93,27 93,73 50,97 7,73 7,27"
    />
    {children}
  </svg>
);

// --- Option pickers ------------------------------------------------------

// A text field that reports every keystroke, so "Add" enables as you type.
export const TextField: React.FC<{
  id: string;
  labelName: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ id, labelName, value, onChange }) => (
  <div
    className="d-sm-flex align-items-stretch mt-2"
    style={{ maxWidth: '80%' }}
  >
    <label htmlFor={id} className="textinput-label">
      {labelName}
    </label>
    <input
      className="mw-100"
      id={id}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);

interface IOptionPickerProperties extends ICharacterProperties {
  reputation: number;
  // Points left to spend; options that cost more are greyed out.
  left: number;
  hasSpend: (option: number) => boolean;
  onAdd: (spend: ReputationSpend) => boolean;
}

const rankItems = (ranks: { id: number; localizedName: string }[]) => [
  new DropDownElement('', ''),
  ...ranks.map((r) => new DropDownElement(r.id, r.localizedName)),
];

const findRank = (
  character: ICharacterProperties['character'],
  id: string | number,
) => {
  const rank = RanksHelper.instance()
    .getRanksByType(character.type, character.version)
    .find((r) => r.id === id);
  return rank ? new CharacterRank(rank.name, rank.id) : undefined;
};

const statusItems = (t: (key: string) => string) => [
  new DropDownElement(NpcStatus.Ordinary, t('ReputationRoll.npc.ordinary')),
  new DropDownElement(
    NpcStatus.ShipCommander,
    t('ReputationRoll.npc.shipCommander'),
  ),
  new DropDownElement(
    NpcStatus.HighRanking,
    t('ReputationRoll.npc.highRanking'),
  ),
];

// Promotion and Demotion move one step: the ranks at the nearest level above
// (or below) the current rank. A few rank lists have two ranks at the same
// level (for example Klingon Captain and Colonel), so this can return more
// than one. A demotion stays on the same track (officer or enlisted) when it
// can.
const adjacentRanks = (
  character: ICharacterProperties['character'],
  direction: 'up' | 'down',
) => {
  const current = character.rank?.id;
  if (current == null) return [];
  const helper = RanksHelper.instance();
  let ranks =
    direction === 'up'
      ? helper.getPromotionRanks(character)
      : helper.getDemotionRanks(character);
  if (direction === 'down') {
    const sameTrack = ranks.filter(
      (r) => isEnlistedRank(r.id) === isEnlistedRank(current),
    );
    if (sameTrack.length) ranks = sameTrack;
  }
  if (!ranks.length) return [];
  const levels = ranks.map((r) => r.levelValue);
  const target = direction === 'up' ? Math.min(...levels) : Math.max(...levels);
  return ranks.filter((r) => r.levelValue === target);
};

// Shows the step from the current rank to the next one, with a choice only
// when two ranks share that level.
const RankStep: React.FC<{
  character: ICharacterProperties['character'];
  ranks: { id: number; localizedName: string }[];
  selected: string | number;
  cost: string;
  onChange: (id: string | number) => void;
}> = ({ character, ranks, selected, cost, onChange }) => {
  const { t } = useTranslation();
  const current =
    (character.rank?.id != null
      ? RanksHelper.instance().getRank(character.rank.id)?.localizedName
      : undefined) ?? character.rank?.name;
  if (ranks.length === 1) {
    return (
      <div className="small">
        {t('ReputationRoll.rankChange', {
          from: current,
          to: ranks[0].localizedName,
          cost: cost,
        })}
      </div>
    );
  }
  return (
    <DropDownSelect
      items={ranks.map(
        (r) => new DropDownElement(r.id, `${r.localizedName} (${cost})`),
      )}
      defaultValue={selected}
      onChange={onChange}
    />
  );
};

const OptionRow: React.FC<{
  title: string;
  cost?: string;
  description: string;
  children?: React.ReactNode;
  onAdd: () => void;
  disabled?: boolean;
}> = ({ title, cost, description, children, onAdd, disabled }) => {
  const { t } = useTranslation();
  return (
    <div className="reputation-option">
      <div className="d-flex justify-content-between align-items-start gap-2">
        <div>
          <strong>{title}</strong>
          {cost ? <span className="ms-2">({cost})</span> : undefined}
          <div className="small">{description}</div>
        </div>
        <Button size="sm" onClick={onAdd} disabled={disabled}>
          {t('ReputationRoll.add')}
        </Button>
      </div>
      {children ? <div className="mt-2">{children}</div> : undefined}
    </div>
  );
};

const AcclaimOptions: React.FC<
  IOptionPickerProperties & { spends: ReputationSpend[] }
> = ({ character, reputation, left, hasSpend, onAdd, spends }) => {
  const { t } = useTranslation();
  const [award, setAward] = useState<Award | ''>('');
  const [awardDetail, setAwardDetail] = useState('');
  const [commended, setCommended] = useState('');
  const [favorNpc, setFavorNpc] = useState('');
  const [favorStatus, setFavorStatus] = useState(NpcStatus.Ordinary);
  const [favorForeign, setFavorForeign] = useState(false);
  const [promotionRank, setPromotionRank] = useState<string | number>('');
  const [elevationRank, setElevationRank] = useState<string | number>('');
  const [trait, setTrait] = useState('');

  const name = (o: AcclaimOption) =>
    t(makeKey('ReputationRoll.acclaim.', AcclaimOption[o]));
  const describe = (o: AcclaimOption) =>
    t(makeKey('ReputationRoll.acclaim.', AcclaimOption[o], '.description'));
  const cost = (n: number) => t('ReputationRoll.cost', { count: n });

  const held = [
    ...character.awards.map((a) => a.award),
    ...spends
      .filter((s) => s.award != null && s.kind === 'acclaim')
      .map((s) => s.award),
  ];
  const awardItems = [
    new DropDownElement('', ''),
    ...AwardsHelper.getAwards()
      .filter((a) => a.repeatable || !held.includes(a.id))
      .map(
        (a) =>
          new DropDownElement(a.id, `${a.localizedName} (${cost(a.cost)})`),
      ),
  ];
  const selectedAward = award === '' ? undefined : AwardsHelper.getAward(award);

  const rankId = character.rank?.id;
  const nextRanks = adjacentRanks(character, 'up');
  const promoteTo =
    promotionRank !== '' ? promotionRank : (nextRanks[0]?.id ?? '');
  const canPromote = rankId != null;
  const canElevate = rankId != null && isEnlistedRank(rankId);
  const officerRanks = RanksHelper.instance()
    .getRanksByType(character.type, character.version)
    .filter((r) => !isCadetRank(r.id) && !isEnlistedRank(r.id))
    .reverse();

  return (
    <div className="mt-3">
      <OptionRow
        title={name(AcclaimOption.Award)}
        cost={selectedAward ? cost(selectedAward.cost) : undefined}
        description={describe(AcclaimOption.Award)}
        disabled={selectedAward == null || selectedAward.cost > left}
        onAdd={() => {
          if (!selectedAward) return;
          if (selectedAward.needsDetail && !awardDetail.trim()) {
            Dialog.show(t('ReputationRoll.error.awardDetail'));
            return;
          }
          if (
            onAdd(
              new ReputationSpend(
                'acclaim',
                AcclaimOption.Award,
                selectedAward.cost,
                {
                  award: selectedAward.id,
                  detail: awardDetail.trim() || undefined,
                },
              ),
            )
          ) {
            setAward('');
            setAwardDetail('');
          }
        }}
      >
        <DropDownSelect
          items={awardItems}
          defaultValue={award}
          onChange={(v) => setAward(v === '' ? '' : (Number(v) as Award))}
        />
        {selectedAward ? (
          <div className="small mt-2">
            <div>
              <strong>{t('ReputationRoll.award.condition')}</strong>{' '}
              {selectedAward.localizedCondition}
            </div>
            <div>
              <strong>{t('ReputationRoll.award.benefit')}</strong>{' '}
              {selectedAward.localizedBenefit}
            </div>
            <div>
              {t('ReputationRoll.award.page', { page: selectedAward.page })}
            </div>
            {selectedAward.needsDetail ? (
              <TextField
                id="awardDetail"
                labelName={t('ReputationRoll.award.detail')}
                value={awardDetail}
                onChange={setAwardDetail}
              />
            ) : undefined}
          </div>
        ) : undefined}
      </OptionRow>

      {reputation < MAX_REPUTATION ? (
        <OptionRow
          title={name(AcclaimOption.IncreaseReputation)}
          cost={cost(increaseReputationCost(reputation))}
          description={describe(AcclaimOption.IncreaseReputation)}
          disabled={
            hasSpend(AcclaimOption.IncreaseReputation) ||
            increaseReputationCost(reputation) > left
          }
          onAdd={() =>
            onAdd(
              new ReputationSpend(
                'acclaim',
                AcclaimOption.IncreaseReputation,
                increaseReputationCost(reputation),
              ),
            )
          }
        />
      ) : undefined}

      {canPromote ? (
        <OptionRow
          title={name(AcclaimOption.Promotion)}
          cost={cost(fixedAcclaimCost(AcclaimOption.Promotion))}
          description={describe(AcclaimOption.Promotion)}
          disabled={
            promoteTo === '' ||
            hasSpend(AcclaimOption.Promotion) ||
            fixedAcclaimCost(AcclaimOption.Promotion) > left
          }
          onAdd={() => {
            const rank = findRank(character, promoteTo);
            if (
              rank &&
              onAdd(
                new ReputationSpend(
                  'acclaim',
                  AcclaimOption.Promotion,
                  fixedAcclaimCost(AcclaimOption.Promotion),
                  { rank },
                ),
              )
            ) {
              setPromotionRank('');
            }
          }}
        >
          {nextRanks.length ? (
            <RankStep
              character={character}
              ranks={nextRanks}
              selected={promoteTo}
              cost={cost(fixedAcclaimCost(AcclaimOption.Promotion))}
              onChange={setPromotionRank}
            />
          ) : (
            <div className="small">{t('ReputationRoll.noHigherRank')}</div>
          )}
        </OptionRow>
      ) : undefined}

      {canElevate ? (
        <OptionRow
          title={name(AcclaimOption.Elevation)}
          cost={cost(fixedAcclaimCost(AcclaimOption.Elevation))}
          description={describe(AcclaimOption.Elevation)}
          disabled={
            elevationRank === '' ||
            hasSpend(AcclaimOption.Elevation) ||
            fixedAcclaimCost(AcclaimOption.Elevation) > left
          }
          onAdd={() => {
            const rank = findRank(character, elevationRank);
            if (
              rank &&
              onAdd(
                new ReputationSpend(
                  'acclaim',
                  AcclaimOption.Elevation,
                  fixedAcclaimCost(AcclaimOption.Elevation),
                  { rank },
                ),
              )
            ) {
              setElevationRank('');
            }
          }}
        >
          <DropDownSelect
            items={rankItems(officerRanks)}
            defaultValue={elevationRank}
            onChange={setElevationRank}
          />
        </OptionRow>
      ) : undefined}

      <OptionRow
        title={name(AcclaimOption.Status)}
        cost={cost(fixedAcclaimCost(AcclaimOption.Status))}
        description={describe(AcclaimOption.Status)}
        disabled={
          !trait.trim() || fixedAcclaimCost(AcclaimOption.Status) > left
        }
        onAdd={() => {
          if (
            onAdd(
              new ReputationSpend(
                'acclaim',
                AcclaimOption.Status,
                fixedAcclaimCost(AcclaimOption.Status),
                { detail: trait.trim() },
              ),
            )
          ) {
            setTrait('');
          }
        }}
      >
        <TextField
          id="acclaimTrait"
          labelName={t('ReputationRoll.trait')}
          value={trait}
          onChange={setTrait}
        />
      </OptionRow>

      <OptionRow
        title={name(AcclaimOption.GainFavor)}
        cost={cost(favorCost(favorStatus, favorForeign))}
        description={describe(AcclaimOption.GainFavor)}
        disabled={
          !favorNpc.trim() || favorCost(favorStatus, favorForeign) > left
        }
        onAdd={() => {
          if (
            onAdd(
              new ReputationSpend(
                'acclaim',
                AcclaimOption.GainFavor,
                favorCost(favorStatus, favorForeign),
                { detail: favorNpc.trim() },
              ),
            )
          ) {
            setFavorNpc('');
          }
        }}
      >
        <TextField
          id="favorNpc"
          labelName={t('ReputationRoll.npc')}
          value={favorNpc}
          onChange={setFavorNpc}
        />
        <div className="d-flex flex-wrap align-items-center gap-3 mt-2">
          <DropDownSelect
            items={statusItems(t)}
            defaultValue={favorStatus}
            onChange={(v) => setFavorStatus(Number(v) as NpcStatus)}
          />
          <CheckBox
            value="foreign"
            isChecked={favorForeign}
            onChanged={() => setFavorForeign(!favorForeign)}
            text={t('ReputationRoll.npc.notStarfleet')}
          />
        </div>
      </OptionRow>

      <OptionRow
        title={name(AcclaimOption.CommendAnother)}
        cost={cost(fixedAcclaimCost(AcclaimOption.CommendAnother))}
        description={describe(AcclaimOption.CommendAnother)}
        disabled={
          !commended.trim() ||
          fixedAcclaimCost(AcclaimOption.CommendAnother) > left
        }
        onAdd={() => {
          if (
            onAdd(
              new ReputationSpend(
                'acclaim',
                AcclaimOption.CommendAnother,
                fixedAcclaimCost(AcclaimOption.CommendAnother),
                { detail: commended.trim() },
              ),
            )
          ) {
            setCommended('');
          }
        }}
      >
        <TextField
          id="commended"
          labelName={t('ReputationRoll.crewmate')}
          value={commended}
          onChange={setCommended}
        />
      </OptionRow>
    </div>
  );
};

const ReprimandOptions: React.FC<IOptionPickerProperties> = ({
  character,
  reputation,
  left,
  hasSpend,
  onAdd,
}) => {
  const { t } = useTranslation();
  const [demotionRank, setDemotionRank] = useState<string | number>('');
  const lowerRanks = adjacentRanks(character, 'down');
  const demoteTo =
    demotionRank !== '' ? demotionRank : (lowerRanks[0]?.id ?? '');
  const [antipathyNpc, setAntipathyNpc] = useState('');
  const [antipathyStatus, setAntipathyStatus] = useState(NpcStatus.Ordinary);
  const [trait, setTrait] = useState('');
  const [strippedIndex, setStrippedIndex] = useState<string | number>('');

  const name = (o: ReprimandOption) =>
    t(makeKey('ReputationRoll.reprimand.', ReprimandOption[o]));
  const describe = (o: ReprimandOption) =>
    t(makeKey('ReputationRoll.reprimand.', ReprimandOption[o], '.description'));
  const cost = (n: number) => t('ReputationRoll.cost', { count: n });

  const simple = (o: ReprimandOption) => (
    <OptionRow
      key={'reprimand-' + o}
      title={name(o)}
      cost={cost(fixedReprimandCost(o))}
      description={describe(o)}
      disabled={fixedReprimandCost(o) > left}
      onAdd={() =>
        onAdd(new ReputationSpend('reprimand', o, fixedReprimandCost(o)))
      }
    />
  );

  const awards = character.awards;
  const awardItems = [
    new DropDownElement('', ''),
    ...awards.map((a, i) => {
      const model = AwardsHelper.getAward(a.award);
      return new DropDownElement(
        i,
        `${model?.localizedName ?? ''}${a.detail ? ' — ' + a.detail : ''} (${cost(model?.cost ?? 0)})`,
      );
    }),
  ];

  return (
    <div className="mt-3">
      {reputation > 0 ? (
        <OptionRow
          title={name(ReprimandOption.ReduceReputation)}
          cost={cost(reduceReputationCost(reputation))}
          description={describe(ReprimandOption.ReduceReputation)}
          disabled={
            hasSpend(ReprimandOption.ReduceReputation) ||
            reduceReputationCost(reputation) > left
          }
          onAdd={() =>
            onAdd(
              new ReputationSpend(
                'reprimand',
                ReprimandOption.ReduceReputation,
                reduceReputationCost(reputation),
              ),
            )
          }
        />
      ) : undefined}

      {character.rank != null ? (
        <OptionRow
          title={name(ReprimandOption.Demotion)}
          cost={cost(fixedReprimandCost(ReprimandOption.Demotion))}
          description={describe(ReprimandOption.Demotion)}
          disabled={
            demoteTo === '' ||
            hasSpend(ReprimandOption.Demotion) ||
            fixedReprimandCost(ReprimandOption.Demotion) > left
          }
          onAdd={() => {
            const rank = findRank(character, demoteTo);
            if (
              rank &&
              onAdd(
                new ReputationSpend(
                  'reprimand',
                  ReprimandOption.Demotion,
                  fixedReprimandCost(ReprimandOption.Demotion),
                  { rank },
                ),
              )
            ) {
              setDemotionRank('');
            }
          }}
        >
          {lowerRanks.length ? (
            <RankStep
              character={character}
              ranks={lowerRanks}
              selected={demoteTo}
              cost={cost(fixedReprimandCost(ReprimandOption.Demotion))}
              onChange={setDemotionRank}
            />
          ) : (
            <div className="small">{t('ReputationRoll.noLowerRank')}</div>
          )}
        </OptionRow>
      ) : undefined}

      {awards.length ? (
        <OptionRow
          title={name(ReprimandOption.StrippedOfAward)}
          description={describe(ReprimandOption.StrippedOfAward)}
          disabled={
            strippedIndex === '' ||
            (AwardsHelper.getAward(awards[Number(strippedIndex)]?.award)
              ?.cost ?? Infinity) > left
          }
          onAdd={() => {
            const held = awards[Number(strippedIndex)];
            const model = held ? AwardsHelper.getAward(held.award) : undefined;
            if (
              held &&
              model &&
              onAdd(
                new ReputationSpend(
                  'reprimand',
                  ReprimandOption.StrippedOfAward,
                  model.cost,
                  { award: held.award, detail: held.detail },
                ),
              )
            ) {
              setStrippedIndex('');
            }
          }}
        >
          <DropDownSelect
            items={awardItems}
            defaultValue={strippedIndex}
            onChange={setStrippedIndex}
          />
        </OptionRow>
      ) : undefined}

      <OptionRow
        title={name(ReprimandOption.Status)}
        cost={cost(fixedReprimandCost(ReprimandOption.Status))}
        description={describe(ReprimandOption.Status)}
        disabled={
          !trait.trim() || fixedReprimandCost(ReprimandOption.Status) > left
        }
        onAdd={() => {
          if (
            onAdd(
              new ReputationSpend(
                'reprimand',
                ReprimandOption.Status,
                fixedReprimandCost(ReprimandOption.Status),
                { detail: trait.trim() },
              ),
            )
          ) {
            setTrait('');
          }
        }}
      >
        <TextField
          id="reprimandTrait"
          labelName={t('ReputationRoll.trait')}
          value={trait}
          onChange={setTrait}
        />
      </OptionRow>

      <OptionRow
        title={name(ReprimandOption.GainAntipathy)}
        cost={cost(antipathyCost(antipathyStatus))}
        description={describe(ReprimandOption.GainAntipathy)}
        disabled={!antipathyNpc.trim() || antipathyCost(antipathyStatus) > left}
        onAdd={() => {
          if (
            onAdd(
              new ReputationSpend(
                'reprimand',
                ReprimandOption.GainAntipathy,
                antipathyCost(antipathyStatus),
                { detail: antipathyNpc.trim() },
              ),
            )
          ) {
            setAntipathyNpc('');
          }
        }}
      >
        <TextField
          id="antipathyNpc"
          labelName={t('ReputationRoll.npc')}
          value={antipathyNpc}
          onChange={setAntipathyNpc}
        />
        <div className="mt-2">
          <DropDownSelect
            items={statusItems(t)}
            defaultValue={antipathyStatus}
            onChange={(v) => setAntipathyStatus(Number(v) as NpcStatus)}
          />
        </div>
      </OptionRow>

      {simple(ReprimandOption.Detention)}
      {simple(ReprimandOption.ShameByAssociation)}
      {simple(ReprimandOption.CourtMartial)}
    </div>
  );
};
