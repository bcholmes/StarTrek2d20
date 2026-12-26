import type { TFunction } from 'i18next';
import type { ReputationSpend } from '../../common/character';
import { makeKey } from '../../common/translationKey';
import { AwardsHelper } from '../../helpers/awards';
import { AcclaimOption, ReprimandOption } from '../../helpers/reputation';

export const describeReputationSpend = (s: ReputationSpend, t: TFunction) => {
  const name =
    s.kind === 'acclaim'
      ? t(makeKey('ReputationRoll.acclaim.', AcclaimOption[s.option]))
      : t(makeKey('ReputationRoll.reprimand.', ReprimandOption[s.option]));
  // An award's detail is part of its name ("Palm Leaf of Axanar Peace
  // Mission"), so it isn't repeated after it.
  const award =
    s.award != null
      ? AwardsHelper.summarize([{ award: s.award, detail: s.detail }])[0]
      : undefined;
  const extras = [
    award?.displayName ?? '',
    s.rank != null ? s.rank.localizedName : '',
    award == null ? (s.detail ?? '') : '',
  ].filter((x) => x?.length);
  const label = extras.length ? `${name}: ${extras.join(' — ')}` : name;
  return `${label} (${t('ReputationRoll.cost', { count: s.cost })})`;
};
