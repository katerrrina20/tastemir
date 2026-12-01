import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalDatePipe, TranslatePipe } from '../../core/i18n/translate.pipe';
import { Attendee, TrainerClass, TrainerMe, TrainerService } from '../../core/services/trainer.service';
import { MusicRoomComponent } from '../../shared/music-room/music-room.component';

type Tab = 'classes' | 'card';
type Period = 'upcoming' | 'past';

/**
 * Кабинет тренера:
 *  - свои занятия (будущие / прошедшие) со списком записавшихся;
 *  - отметка посещаемости после начала занятия;
 *  - итоги голосования за музыку;
 *  - редактирование своей карточки и небольшая статистика.
 * Состояние хранится в signal-ах, поэтому экран обновляется сам (проект без zone.js).
 */
@Component({
  selector: 'app-trainer-dashboard',
  standalone: true,
  imports: [FormsModule, TranslatePipe, LocalDatePipe, MusicRoomComponent],
  templateUrl: './trainer-dashboard.component.html',
  styleUrl: './trainer-dashboard.component.css'
})
export class TrainerDashboardComponent implements OnInit {
  readonly genreIcons: Record<string, string> = {
    pop: '🎤', rock: '🎸', electronic: '🎧', hiphop: '🎙️', lofi: '☕', latin: '💃'
  };

  tab = signal<Tab>('classes');
  period = signal<Period>('upcoming');

  me = signal<TrainerMe | null>(null);
  classes = signal<TrainerClass[]>([]);
  loading = signal(true);
  loadError = signal('');

  /** открытое занятие и его подробности (со списком клиентов) */
  openId = signal<number | null>(null);
  details = signal<Record<number, TrainerClass>>({});
  detailLoading = signal<number | null>(null);
  pendingBookings = signal<Set<number>>(new Set());
  actionError = signal('');

  /** форма «Моя карточка» */
  form = { specialization: '', experience: '', bio: '', description: '' };
  saving = signal(false);
  saveMessage = signal('');
  saveError = signal('');

  upcoming = computed(() => this.classes().filter((c) => !c.started));
  past = computed(() => this.classes().filter((c) => c.started).reverse());
  visible = computed(() => (this.period() === 'upcoming' ? this.upcoming() : this.past()));

  constructor(private trainerService: TrainerService, private i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');

    this.trainerService.getMe().subscribe({
      next: (me) => {
        this.me.set(me);
        this.fillForm(me);
      },
      error: (err) => this.loadError.set(this.errorKey(err))
    });

    this.trainerService.getClasses().subscribe({
      next: (list) => {
        this.classes.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(this.errorKey(err));
        this.loading.set(false);
      }
    });
  }

  // ---------------------------------------------------------------- занятия

  toggleClass(item: TrainerClass): void {
    if (this.openId() === item.id) {
      this.openId.set(null);
      return;
    }
    this.openId.set(item.id);
    this.actionError.set('');
    this.loadDetails(item.id);
  }

  private loadDetails(id: number): void {
    this.detailLoading.set(id);
    this.trainerService.getClass(id).subscribe({
      next: (full) => {
        this.details.update((d) => ({ ...d, [id]: full }));
        this.detailLoading.set(null);
      },
      error: (err) => {
        this.actionError.set(this.i18n.t(this.errorKey(err)));
        this.detailLoading.set(null);
      }
    });
  }

  /** Нажатие на «Пришёл» / «Не пришёл». Повторное нажатие снимает отметку. */
  mark(item: TrainerClass, person: Attendee, value: boolean): void {
    const next = person.attended === value ? null : value;
    if (this.pendingBookings().has(person.booking_id)) {
      return;
    }
    this.actionError.set('');
    this.setPending(person.booking_id, true);

    this.trainerService.markAttendance(person.booking_id, next).subscribe({
      next: (saved) => {
        this.details.update((d) => {
          const full = d[item.id];
          if (!full?.attendees) return d;
          const attendees = full.attendees.map((a) => (a.booking_id === saved.booking_id ? { ...a, attended: saved.attended } : a));
          return {
            ...d,
            [item.id]: {
              ...full,
              attendees,
              attended_count: attendees.filter((a) => a.attended === true).length,
              marked_count: attendees.filter((a) => a.attended !== null).length
            }
          };
        });
        // счётчики в списке и статистика
        const updated = this.details()[item.id];
        this.classes.update((list) => list.map((c) => (c.id === item.id
          ? { ...c, attended_count: updated.attended_count, marked_count: updated.marked_count }
          : c)));
        this.refreshStats();
        this.setPending(person.booking_id, false);
      },
      error: (err) => {
        this.actionError.set(err?.error?.error ?? this.i18n.t(this.errorKey(err)));
        this.setPending(person.booking_id, false);
      }
    });
  }

  /** Отметить всех записавшихся как пришедших */
  markAll(item: TrainerClass): void {
    const people = this.details()[item.id]?.attendees ?? [];
    people.filter((p) => p.attended !== true).forEach((p) => this.mark(item, p, true));
  }

  isPending(bookingId: number): boolean {
    return this.pendingBookings().has(bookingId);
  }

  private setPending(id: number, on: boolean): void {
    this.pendingBookings.update((set) => {
      const copy = new Set(set);
      if (on) copy.add(id); else copy.delete(id);
      return copy;
    });
  }

  private refreshStats(): void {
    this.trainerService.getMe().subscribe({ next: (me) => this.me.set(me), error: () => {} });
  }

  // ---------------------------------------------------------------- карточка

  private fillForm(me: TrainerMe): void {
    this.form = {
      specialization: me.specialization ?? '',
      experience: me.experience ?? '',
      bio: me.bio ?? '',
      description: me.description ?? ''
    };
  }

  saveCard(): void {
    this.saveMessage.set('');
    this.saveError.set('');
    if (!this.form.specialization.trim()) {
      this.saveError.set(this.i18n.t('trainerPanel.specRequired'));
      return;
    }
    this.saving.set(true);
    this.trainerService.updateMe({
      specialization: this.form.specialization.trim(),
      experience: this.form.experience.trim(),
      bio: this.form.bio.trim(),
      description: this.form.description.trim()
    }).subscribe({
      next: (me) => {
        this.me.set(me);
        this.fillForm(me);
        this.saving.set(false);
        this.saveMessage.set(this.i18n.t('trainerPanel.saved'));
      },
      error: (err) => {
        this.saving.set(false);
        this.saveError.set(this.i18n.t(this.errorKey(err)));
      }
    });
  }

  resetCard(): void {
    const me = this.me();
    if (me) this.fillForm(me);
    this.saveMessage.set('');
    this.saveError.set('');
  }

  // ---------------------------------------------------------------- помощники

  time(datetime: string): string {
    return new Date(datetime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  fullName(p: Attendee): string {
    const name = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim();
    return name || p.username;
  }

  initials(p: Attendee): string {
    const name = this.fullName(p);
    return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }

  fillPercent(item: TrainerClass): number {
    return item.capacity ? Math.min(100, Math.round((100 * item.booked_count) / item.capacity)) : 0;
  }

  private errorKey(err: any): string {
    if (err?.status === 0) return 'common.serverDown';
    if (err?.status === 401) return 'schedule.sessionExpired';
    if (err?.status === 403) return 'trainerPanel.notLinked';
    return 'trainerPanel.loadError';
  }
}
