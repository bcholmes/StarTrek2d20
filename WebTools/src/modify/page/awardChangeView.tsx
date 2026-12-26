import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { useTranslation } from 'react-i18next';
import { Button } from 'react-bootstrap';
import { Header } from '../../components/header';
import { Dialog } from '../../components/dialog';
import {
  DropDownElement,
  DropDownSelect,
} from '../../components/dropDownInput';
import type { ICharacterProperties } from '../../solo/page/soloCharacterProperties';
import { AwardChangeStep, CharacterAwardHeld } from '../../common/character';
import type { Award } from '../../helpers/awards';
import { AwardsHelper } from '../../helpers/awards';
import { store } from '../../state/store';
import { addCharacterAwardChange } from '../../state/characterActions';
import { TextField } from './reputationRollView';

interface IAwardChangeViewProperties extends ICharacterProperties {
  onNextStep: () => void;
  onPreviousStep: () => void;
}

const sameAward = (a: CharacterAwardHeld, b: CharacterAwardHeld) =>
  a.award === b.award && (a.detail ?? '') === (b.detail ?? '');

// Adds or removes awards without a Reputation roll, so players with
// established characters can record awards they have already earned.
export const AwardChangeView: React.FC<IAwardChangeViewProperties> = ({
  character,
  onNextStep,
  onPreviousStep,
}) => {
  const { t } = useTranslation();
  const [added, setAdded] = useState<CharacterAwardHeld[]>([]);
  const [removed, setRemoved] = useState<CharacterAwardHeld[]>([]);
  const [award, setAward] = useState<Award | ''>('');
  const [detail, setDetail] = useState('');

  // The awards the character will hold once these changes are saved.
  const held = [...character.awards];
  removed.forEach((r) => {
    const index = held.findIndex((h) => sameAward(h, r));
    if (index >= 0) held.splice(index, 1);
  });
  held.push(...added);

  const awardItems = [
    new DropDownElement('', ''),
    ...AwardsHelper.getAwards()
      .filter((a) => a.repeatable || !held.some((h) => h.award === a.id))
      .map((a) => new DropDownElement(a.id, a.localizedName)),
  ];
  const selected = award === '' ? undefined : AwardsHelper.getAward(award);

  const addAward = () => {
    if (!selected) return;
    if (selected.needsDetail && !detail.trim()) {
      Dialog.show(t('ReputationRoll.error.awardDetail'));
      return;
    }
    setAdded([
      ...added,
      new CharacterAwardHeld(selected.id, detail.trim() || undefined),
    ]);
    setAward('');
    setDetail('');
  };

  // Removing an award added on this screen just drops it again.
  const removeAward = (a: CharacterAwardHeld) => {
    const index = added.findIndex((x) => sameAward(x, a));
    if (index >= 0) {
      setAdded(added.filter((_, i) => i !== index));
    } else {
      setRemoved([...removed, a]);
    }
  };

  const finish = () => {
    if (!added.length && !removed.length) {
      Dialog.show(t('AwardChange.error.noChanges'));
      return;
    }
    const change = new AwardChangeStep();
    change.added = added;
    change.removed = removed;
    store.dispatch(addCharacterAwardChange(change));
    onNextStep();
  };

  const names = (list: CharacterAwardHeld[]) =>
    AwardsHelper.summarize(list)
      .map((a) => a.displayName)
      .join(', ');

  return (
    <>
      <div className="row">
        <div className="col-12 col-lg-8 mt-4">
          <Header level={2}>{t('ModificationType.name.awards')}</Header>
          <Markdown className="mt-3">{t('AwardChange.instruction')}</Markdown>

          <Header level={3} className="mt-4">
            {t('AwardChange.current')}
          </Header>
          {held.length ? (
            AwardsHelper.summarize(held).map((a, i) => (
              <div
                className="reputation-option d-flex justify-content-between align-items-start gap-2"
                key={'held-' + i}
              >
                <div>
                  <strong>{a.displayName}</strong>
                  <div className="small">
                    {a.model.localizedBenefit} {a.pageReference}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    removeAward(new CharacterAwardHeld(a.model.id, a.detail))
                  }
                >
                  {t('ReputationRoll.remove')}
                </Button>
              </div>
            ))
          ) : (
            <p className="mt-2">{t('AwardChange.none')}</p>
          )}

          <Header level={3} className="mt-4">
            {t('AwardChange.add')}
          </Header>
          <div className="reputation-option">
            <div className="d-flex justify-content-between align-items-start gap-2">
              <div className="flex-grow-1">
                <DropDownSelect
                  items={awardItems}
                  defaultValue={award}
                  onChange={(v) =>
                    setAward(v === '' ? '' : (Number(v) as Award))
                  }
                />
              </div>
              <Button size="sm" onClick={addAward} disabled={!selected}>
                {t('ReputationRoll.add')}
              </Button>
            </div>
            {selected ? (
              <div className="small mt-2">
                <div>
                  <strong>{t('ReputationRoll.award.condition')}</strong>{' '}
                  {selected.localizedCondition}
                </div>
                <div>
                  <strong>{t('ReputationRoll.award.benefit')}</strong>{' '}
                  {selected.localizedBenefit}
                </div>
                <div>
                  {t('ReputationRoll.award.page', { page: selected.page })}
                </div>
                {selected.needsDetail ? (
                  <TextField
                    id="awardChangeDetail"
                    labelName={t('ReputationRoll.award.detail')}
                    value={detail}
                    onChange={setDetail}
                  />
                ) : undefined}
              </div>
            ) : undefined}
          </div>

          {added.length || removed.length ? (
            <div className="mt-4 reputation-roll-summary">
              {added.length ? (
                <div>{t('AwardChange.adding', { awards: names(added) })}</div>
              ) : undefined}
              {removed.length ? (
                <div>
                  {t('AwardChange.removing', { awards: names(removed) })}
                </div>
              ) : undefined}
            </div>
          ) : undefined}
        </div>
      </div>

      <div className="mt-5 d-flex justify-content-between">
        <Button size="sm" onClick={() => onPreviousStep()}>
          {t('Common.button.previous')}
        </Button>
        <Button size="sm" onClick={finish}>
          {t('Common.button.finish')}
        </Button>
      </div>
    </>
  );
};
