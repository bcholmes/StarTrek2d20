import i18next from 'i18next';
import type { PDFForm } from '@cantoo/pdf-lib';
import type { Character } from '../common/character';
import { AwardsHelper } from '../helpers/awards';

// Sheets that list talents by name list awards by name too, after the
// talents, under an "Awards:" heading.

export const awardsHeading = () => i18next.t('Construct.other.awards') + ':';

export const awardNames = (character: Character) =>
  AwardsHelper.summarize(character.awards ?? []).map((a) => a.displayName);

// Lines for a run of one-line boxes with `free` boxes left after the talents:
// the heading on its own line when there is room, otherwise on the same line
// as the first award, with any awards that still don't fit sharing the last
// box.
export const awardLines = (names: string[], free: number) => {
  if (!names.length || free <= 0) {
    return [];
  } else if (free > names.length) {
    return [awardsHeading(), ...names];
  }
  const lines = names.map((n, i) => (i === 0 ? awardsHeading() + ' ' + n : n));
  if (lines.length > free) {
    return [...lines.slice(0, free - 1), lines.slice(free - 1).join(', ')];
  }
  return lines;
};

const hasTextField = (form: PDFForm, name: string) => {
  try {
    return form.getTextField(name) != null;
  } catch {
    return false;
  }
};

// How many numbered boxes ("Talent 1", "Talent 2", ...) a form has.
export const countNumberedFields = (form: PDFForm, prefix: string) => {
  let count = 0;
  while (hasTextField(form, prefix + (count + 1))) {
    count++;
  }
  return count;
};

// Fills the boxes after the talents (starting at `next`) with the awards.
export const fillAwardFields = (
  form: PDFForm,
  character: Character,
  prefix: string,
  next: number,
  fill: (name: string, value: string) => void,
) => {
  const free = countNumberedFields(form, prefix) - (next - 1);
  awardLines(awardNames(character), free).forEach((line, i) =>
    fill(prefix + (next + i), line),
  );
};
