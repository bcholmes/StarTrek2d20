import i18next from 'i18next';

export class WorldAttribute {
  readonly key: string;
  readonly value: string;

  constructor(key: string, value: string) {
    this.key = key;
    this.value = value;
  }

  get name() {
    return i18next.t(this.key);
  }
}
