import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Button from 'react-bootstrap/Button';
import { Header } from '../components/header';
import { AwardsBlockView, ReputationHistoryView } from './reputationBlockView';
import { CharacterSerializer } from '../common/characterSerializer';
import { useTranslation } from 'react-i18next';
import { getNameAndShortRankOf } from '../helpers/ranks';
import { StatView } from '../components/StatView';
import { store } from '../state/store';
import { setCharacter } from '../state/characterActions';
import type { Character } from '../common/character';
import { CharacterStatBlock } from './characterStatBlock';
import { ValuesBlockView } from './valuesBlockView';
import { TalentsBlockView } from './talentsBlockView';
import { StressOrShieldsView } from './stressOrShieldsView';
import { FocusBlockView } from './focusBlockView';
import { WeaponBlockView } from './weaponBlockView';
import { VttSelectionDialog } from '../vtt/view/VttSelectionDialog';
import { SpeciesAbilityBlockView } from './speciesAbilityBlockView';
import { LoadingButton } from '../common/loadingButton';
import { originalEncodedSheet } from './originalEncodedSheet';
import { cyrb53 } from '../common/cyrb53';
import Markdown from 'react-markdown';
import { EquipmentBlockView } from './equipmentBlockView';
import { CharacterTokenImage } from './characterTokenImage';
import { saveCharacterToLocalStorage } from '../state/savedConstructActions';
import { marshaller } from '../helpers/marshaller';
import { Dialog } from '../components/dialog';
import { STAMarkdown } from '../components/staMarkdown';
import { CareerEventsHelper } from '../helpers/careerEvents';
import { CharacterType, CharacterTypeModel } from '../common/characterType';
import { TracksHelper } from '../helpers/tracks';

export interface ICharacterViewProperties {
  character: Character;
  showButtons?: boolean;
}

export const MainCharacterView: React.FC<ICharacterViewProperties> = ({
  character,
  showButtons,
}) => {
  useEffect(() => {
    if (character.name) {
      if (character.rank) {
        document.title =
          character.rank?.localizedName +
          ' ' +
          character.name +
          ' - STAR TREK ADVENTURES';
      } else {
        document.title = character.name + ' - STAR TREK ADVENTURES';
      }
    }
  }, [character.rank, character.name]);

  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loadingExport, setLoadingExport] = useState(false);

  function renderStats() {
    return (
      <>
        <CharacterStatBlock character={character} />
        <div className="row row-cols-1 row-cols-md-3 mt-3">
          <StatView
            name={t(
              character.version > 1
                ? 'Construct.other.protection'
                : 'Construct.other.resistance',
            )}
            value={character.resistance}
            className="col mb-1"
            colourClass="pink"
            showZero={true}
          />
          <StatView
            name={t('Construct.other.reputation')}
            value={character.reputation}
            className="col mb-1"
            colourClass="pink"
            showZero={true}
          />
          <StatView
            name={t('Construct.other.reprimands')}
            value={character.reprimands}
            className="col mb-1"
            colourClass="red"
            showZero={true}
          />
        </div>
      </>
    );
  }

  function navigateToModification() {
    const hash = cyrb53(originalEncodedSheet());
    store.dispatch(setCharacter(character, hash));
    navigate('/modify/main');
  }

  function renderTopFields() {
    let path =
      CharacterTypeModel.getByType(character.type)?.localizedName ?? '';
    if (
      [
        CharacterType.Other,
        CharacterType.AlliedMilitary,
        CharacterType.AmbassadorDiplomat,
      ].includes(character.type) &&
      character.typeDetails != null
    ) {
      path = character.typeDetails.name;
    }
    if (character.educationStep?.track != null) {
      const track = TracksHelper.instance.getTrack(
        character.educationStep?.track,
        character.type,
        character.version,
      );
      path +=
        ' / ' +
        (character.version === 1 ? track.localizedName : track.localizedName2e);
    }

    return (
      <>
        <Header className="mb-4">
          {character.name
            ? getNameAndShortRankOf(character)
            : 'Unnamed Character'}
        </Header>

        {character.description?.length ? (
          <STAMarkdown>{character.description}</STAMarkdown>
        ) : undefined}

        {renderKlingonFields()}

        <div className="row" style={{ alignItems: 'baseline' }}>
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.species')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom pb-2">
              {character.localizedSpeciesName}
            </div>
          </div>

          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.pronouns')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom pb-2">
              {character.pronouns ? character.pronouns : undefined}
            </div>
          </div>
        </div>

        <div className="row align-items-stretch">
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.upbringing')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom py-2 h-100">
              {character.upbringingStep
                ? character.upbringingStep.localizedDescription
                : ''}
              {character.upbringingStep?.notes?.length ? (
                <STAMarkdown className="markdown-sm">
                  {character.upbringingStep.notes}
                </STAMarkdown>
              ) : undefined}
            </div>
          </div>

          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.environment')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom py-2">
              {CharacterSerializer.serializeEnvironment(
                character.environmentStep?.environment,
                character.environmentStep?.otherSpecies,
                character,
              )}
            </div>
          </div>
        </div>

        <div className="row align-items-stretch">
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.careerEvent1.short')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom py-2 h-100">
              {
                CareerEventsHelper.getCareerEvent(
                  character.careerEvents[0]?.id,
                  character.type,
                  character.version,
                )?.localizedName
              }
              {character.careerEvents[0]?.notes?.length ? (
                <STAMarkdown className="markdown-sm">
                  {character.careerEvents[0].notes}
                </STAMarkdown>
              ) : undefined}
            </div>
          </div>

          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.careerEvent2.short')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom py-2 h-100">
              {
                CareerEventsHelper.getCareerEvent(
                  character.careerEvents[1]?.id,
                  character.type,
                  character.version,
                )?.localizedName
              }
              {character.careerEvents[1]?.notes?.length ? (
                <STAMarkdown className="markdown-sm">
                  {character.careerEvents[1].notes}
                </STAMarkdown>
              ) : undefined}
            </div>
          </div>
        </div>

        <div className="row" style={{ alignItems: 'baseline' }}>
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.careerPath')}:
          </div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom pb-2">{path}</div>
          </div>

          {character.rank ? (
            <>
              <div className="col-md-2 view-field-label pb-2">
                {t('Construct.other.rank')}:
              </div>
              <div className="col-md-4 text-white">
                <div className="view-border-bottom pb-2">
                  {character.rank?.localizedName}
                </div>
              </div>
            </>
          ) : undefined}
        </div>

        <div className="row" style={{ alignItems: 'baseline' }}>
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.assignment')}:
          </div>
          <div className="col-md-10 text-white">
            <div className="view-border-bottom pb-2">{renderAssignment()}</div>
          </div>
        </div>

        <div className="row" style={{ alignItems: 'baseline' }}>
          <div className="col-md-2 view-field-label pb-2">
            {t('Construct.other.traits')}:
          </div>
          <div className="col-md-10 text-white">
            <div className="view-border-bottom pb-2">
              {character.getAllTraits()}
            </div>
          </div>
        </div>
      </>
    );
  }

  function renderKlingonFields() {
    if (character.isKlingonImperialCitizen) {
      return (
        <div className="row" style={{ alignItems: 'baseline' }}>
          <div className="col-md-2 view-field-label pb-2">Lineage:</div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom pb-2">{character.lineage}</div>
          </div>

          <div className="col-md-2 view-field-label pb-2">House:</div>
          <div className="col-md-4 text-white">
            <div className="view-border-bottom pb-2">{character.house}</div>
          </div>
        </div>
      );
    } else {
      return undefined;
    }
  }

  function renderAssignment() {
    return character.localizedAssignment;
  }

  function showExportDialog() {
    setLoadingExport(true);
    import(
      /* webpackChunkName: 'export' */ '../components/characterSheetDialog'
    ).then(({ CharacterSheetDialog }) => {
      import(/* webpackChunkName: 'export' */ '../exportpdf/sheets').then(
        ({ CharacterSheetRegistry }) => {
          setLoadingExport(false);
          CharacterSheetDialog.show(
            CharacterSheetRegistry.getCharacterSheets(character),
            'sta-character',
            character,
          );
        },
      );
    });
  }

  function showVttExportDialog() {
    VttSelectionDialog.instance.show(character);
  }

  function renderPastimes() {
    if (character.pastime) {
      const result = character.pastime.map((p, i) => (
        <div
          className="text-white view-border-bottom py-2"
          key={'pastime-' + i}
        >
          {p}
        </div>
      ));
      return (
        <div className="mt-4 mb-3">
          <Header level={2}>{t('Construct.other.pastimes')}</Header>
          {result}
        </div>
      );
    } else {
      return undefined;
    }
  }

  function deleteToken() {
    const hash = cyrb53(originalEncodedSheet());
    character.image = undefined;
    store.dispatch(saveCharacterToLocalStorage(character, hash));
    const value = marshaller.encodeCharacter(character);
    navigate('/view?s=' + value, { replace: true });

    Dialog.show(t('ViewPage.urlChanged'));
  }

  return (
    <main>
      {renderTopFields()}

      <div className="row">
        <div className="col-xl-6 mt-4">
          {renderStats()}

          <div className="my-4">
            <CharacterTokenImage
              character={character}
              marshalledCharacter={originalEncodedSheet()}
              onDeleteToken={deleteToken}
            />
          </div>

          <SpeciesAbilityBlockView character={character} />
          <TalentsBlockView construct={character} />
          <AwardsBlockView character={character} />
        </div>

        <div className="col-xl-6">
          <div className="row">
            <div className="col-xl-6 mt-4">
              <Header level={2}>{t('Construct.other.stress')}</Header>
              <StressOrShieldsView value={character.stress} />

              {renderPastimes()}
            </div>

            <div className="col-xl-6 mt-4">
              <Header level={2}>{t('Construct.other.focuses')}</Header>
              <FocusBlockView character={character} />
            </div>
          </div>

          <div>
            <ValuesBlockView character={character} />

            <WeaponBlockView construct={character} />

            <Header level={2} className="mt-4">
              {t('Construct.other.equipment')}
            </Header>
            <EquipmentBlockView character={character} />
          </div>
        </div>
      </div>

      <ReputationHistoryView character={character} />

      {character.logEntries?.length ? (
        <div className="row align-items-stretch">
          <div className="col-12">
            <Header level={2} className="mt-5">
              Log Entries
            </Header>
          </div>
          {character.logEntries?.map((l, i) => (
            <div className="col-12 col-md-6 my-3" key={'entry-' + i}>
              <div className="pb-3 view-border-bottom h-100">
                <Header level={3}>{l.adventureTitle}</Header>
                <Markdown className="markdown-sm">
                  {l.missionDescription}
                </Markdown>
                {l.notes?.length ? (
                  <Markdown className="markdown-sm mt-2">
                    {'**' + t('Common.text.notes') + ':** ' + l.notes}
                  </Markdown>
                ) : undefined}
                {l.valuesUsed?.length ? (
                  <ul className="mt-2">
                    {l.valuesUsed?.map((v, i) => (
                      <li key={'entry-value-' + i} className="small">
                        {v.prefix + v.value}
                      </li>
                    ))}
                  </ul>
                ) : undefined}
                {l.directivesUsed?.length ? (
                  <ul className="mt-2">
                    {l.directivesUsed?.map((d, i) => (
                      <li key={'entry-directive-' + i} className="small">
                        {d}
                      </li>
                    ))}
                  </ul>
                ) : undefined}
              </div>
            </div>
          ))}
        </div>
      ) : undefined}
      {showButtons == null || showButtons === true ? (
        <div className="d-flex justify-content-between">
          <div className="mt-5 mb-3">
            <LoadingButton
              loading={loadingExport}
              className="btn-sm me-3"
              onClick={() => showExportDialog()}
            >
              {t('Common.button.exportPdf')}
            </LoadingButton>
            <Button
              size="sm"
              className="me-3"
              onClick={() => showVttExportDialog()}
            >
              {t('Common.button.exportVtt')}
            </Button>
          </div>
          <div className="mt-5 mb-3">
            <Button size="sm" onClick={() => navigateToModification()}>
              {t('Common.button.modify')}
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  );
};
