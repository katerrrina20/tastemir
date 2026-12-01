import { ApplicationRef, Injectable, signal } from '@angular/core';
import { DICTIONARY, Lang } from './translations';

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'ru', label: 'RU' },
  { code: 'kk', label: 'KZ' },
  { code: 'en', label: 'EN' }
];

const STORAGE_KEY = 'lang';

/**
 * Хранит текущий язык сайта и переводит тексты по ключу.
 * Язык — это signal, поэтому всё, что его читает (пайпы t и ldate),
 * перерисовывается сразу после переключения.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.initialLang());

  constructor(private appRef: ApplicationRef) {
    document.documentElement.lang = this.lang();
  }

  setLang(lang: Lang): void {
    if (lang === this.lang()) {
      return;
    }
    this.lang.set(lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // браузер может запретить localStorage — тогда просто не запоминаем
    }
    this.appRef.tick();
  }

  /** Перевод по ключу. {name} в тексте заменяется на params.name. */
  t(key: string, params?: Record<string, string | number>): string {
    const lang = this.lang();
    let text = DICTIONARY[lang][key] ?? DICTIONARY.en[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.split(`{${name}}`).join(String(value));
      }
    }
    return text;
  }

  /** Локаль для дат: ru-RU, kk-KZ, en-GB. */
  locale(): string {
    return { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[this.lang()];
  }

  private initialLang(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'ru' || saved === 'kk' || saved === 'en') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'ru';
  }
}
