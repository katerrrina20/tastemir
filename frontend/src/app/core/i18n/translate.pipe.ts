import { Pipe, PipeTransform } from '@angular/core';
import { I18nService } from './i18n.service';

/**
 * {{ 'nav.about' | t }}  или  {{ 'schedule.found' | t: { n: 5 } }}
 * pure: false — чтобы текст менялся сразу при смене языка.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

/**
 * Дата на текущем языке.
 *   {{ item.datetime | ldate }}          → 03 нояб. 2026 г.
 *   {{ item.datetime | ldate:'weekday' }} → Вт
 *   {{ item.dateKey  | ldate:'dayMonth' }} → 3 нояб.
 */
@Pipe({ name: 'ldate', standalone: true, pure: false })
export class LocalDatePipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(value: string | Date | null | undefined, format: 'date' | 'weekday' | 'dayMonth' = 'date'): string {
    if (!value) {
      return '—';
    }
    const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)))
      : new Date(value);
    if (isNaN(date.getTime())) {
      return String(value);
    }

    const options: Intl.DateTimeFormatOptions =
      format === 'weekday' ? { weekday: 'short' }
      : format === 'dayMonth' ? { day: 'numeric', month: 'short' }
      : { day: '2-digit', month: 'short', year: 'numeric' };

    const text = new Intl.DateTimeFormat(this.i18n.locale(), options).format(date);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}
