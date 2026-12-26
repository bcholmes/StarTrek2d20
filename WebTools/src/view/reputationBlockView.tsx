import React from 'react';
import { useTranslation } from 'react-i18next';
import { Header } from '../components/header';
import type { Character } from '../common/character';
import { AwardChangeStep, ReputationRollStep } from '../common/character';
import { AwardsHelper } from '../helpers/awards';
import { describeReputationSpend } from '../modify/page/reputationSpendText';
import { scoreReputationRoll } from '../helpers/reputation';

export const AwardsBlockView: React.FC<{ character: Character }> = ({
  character,
}) => {
  const { t } = useTranslation();
  const awards = AwardsHelper.summarize(character.awards);
  if (!awards.length) return undefined;
  return (
    <div className="mt-4">
      <Header level={2}>{t('Construct.other.awards')}</Header>
      {awards.map((a, i) => (
        <div className="view-border-bottom py-2" key={'award-' + i}>
          <div className="text-white">
            <strong>{a.displayName}</strong>
          </div>
          <div className="small">
            {a.model.localizedBenefit} {a.pageReference}
          </div>
        </div>
      ))}
    </div>
  );
};

export const ReputationHistoryView: React.FC<{ character: Character }> = ({
  character,
}) => {
  const { t } = useTranslation();
  const entries = (character.improvements ?? []).filter(
    (i) => i instanceof ReputationRollStep || i instanceof AwardChangeStep,
  ) as (ReputationRollStep | AwardChangeStep)[];
  if (!entries.length) return undefined;
  const names = (list: AwardChangeStep['added']) =>
    AwardsHelper.summarize(list)
      .map((a) => a.displayName)
      .join(', ');
  return (
    <div className="row align-items-stretch">
      <div className="col-12">
        <Header level={2} className="mt-5">
          {t('ReputationRoll.history')}
        </Header>
      </div>
      {entries.map((r, i) => {
        if (r instanceof AwardChangeStep) {
          return (
            <div className="col-12 col-md-6 my-3" key={'award-change-' + i}>
              <div className="pb-3 view-border-bottom h-100">
                <Header level={3}>{t('AwardChange.history.title')}</Header>
                {r.added.length ? (
                  <div className="small">
                    {t('AwardChange.history.added', {
                      awards: names(r.added),
                    })}
                  </div>
                ) : undefined}
                {r.removed.length ? (
                  <div className="small">
                    {t('AwardChange.history.removed', {
                      awards: names(r.removed),
                    })}
                  </div>
                ) : undefined}
              </div>
            </div>
          );
        }
        const outcome = scoreReputationRoll(
          r.dice,
          r.reputationBefore,
          r.negativeCount,
          r.reprimandsBefore,
        );
        return (
          <div className="col-12 col-md-6 my-3" key={'reputation-roll-' + i}>
            <div className="pb-3 view-border-bottom h-100">
              <Header level={3}>
                {r.adventureTitle || t('ReputationRoll.title')}
              </Header>
              <div className="small">
                {t('ReputationRoll.history.summary', {
                  positive: r.positiveCount,
                  negative: r.negativeCount,
                  dice: r.dice.length ? r.dice.join(', ') : '—',
                  successes: outcome.successes,
                  method: r.rolledInApp
                    ? t('ReputationRoll.history.app')
                    : t('ReputationRoll.history.manual'),
                })}
              </div>
              <div className="mt-1">
                {r.reprimandsGained > 0
                  ? t('ReputationRoll.result.reprimandsShort', {
                      count: r.reprimandsGained,
                    })
                  : t('ReputationRoll.result.acclaimShort', {
                      count: r.acclaim,
                    })}
              </div>
              {r.spends.length ? (
                <ul className="mt-2">
                  {r.spends.map((s, j) => (
                    <li key={'spend-' + j} className="small">
                      {describeReputationSpend(s, t)}
                    </li>
                  ))}
                </ul>
              ) : undefined}
            </div>
          </div>
        );
      })}
    </div>
  );
};
