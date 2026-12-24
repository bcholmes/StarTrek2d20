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
  const extras = [
    s.award != null ? AwardsHelper.getAward(s.award)?.localizedName : '',
    s.rank != null ? s.rank.localizedName : '',
    s.detail ?? '',
  ].filter((x) => x?.length);
  const label = extras.length ? `${name}: ${extras.join(' — ')}` : name;
  return `${label} (${t('ReputationRoll.cost', { count: s.cost })})`;
};
