import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClassesService } from '../../core/services/classes.service';
import { ClassLocation, FitnessClass } from '../../core/models/class.model';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalDatePipe, TranslatePipe } from '../../core/i18n/translate.pipe';
import { AuthService } from '../../core/services/auth.service';
import { MusicRoomComponent } from '../../shared/music-room/music-room.component';

interface DateOption {
  value: string;
  label: string;
  dayLabel: string;
}

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, LocalDatePipe, MusicRoomComponent],
  templateUrl: './schedule.component.html',
  styleUrls: ['./schedule.component.css']
})
export class ScheduleComponent implements OnInit {
  classes: FitnessClass[] = [];
  filteredClasses: FitnessClass[] = [];
  loading = false;

  selectedDate = '';
  selectedDirection = 'All';
  selectedTrainer = 'All';
  selectedHall = 'All';
  selectedCity = 'All';
  locations: ClassLocation[] = [];
  selectedLevel = 'All';
  selectedTimeOfDay = 'all';
  searchText = '';
  onlyAvailable = false;
  onlyMyBookings = false;
  upcomingOnly = true;
  sortBy: 'time' | 'spots' | 'title' = 'time';

  levels: { value: string; label: string }[] = [];
  timesOfDay = [
    { value: 'all', labelKey: 'schedule.anyTime' },
    { value: 'morning', labelKey: 'schedule.morning' },
    { value: 'afternoon', labelKey: 'schedule.afternoon' },
    { value: 'evening', labelKey: 'schedule.evening' }
  ];
  halls: string[] = [];

  // какое занятие сейчас показывает «Музыкальную комнату»
  openMusicId: number | null = null;
  private trainerNames: string[] = [];

  dateOptions: DateOption[] = [];
  directions: string[] = [];
  trainers: string[] = [];
  pendingBookingIds = new Set<number>();

  constructor(
    public classesService: ClassesService,
    private cdr: ChangeDetectorRef,
    private i18n: I18nService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    this.directions = this.classesService.getDirections();
    this.levels = this.classesService.getLevels();
    this.classesService.getTrainerNames().subscribe({
      next: (names) => {
        this.trainerNames = names;
        this.trainers = this.buildTrainerOptions();
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.classesService.getLocations().subscribe({
      next: (locations) => {
        this.locations = locations;
        this.halls = this.hallOptions();
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.loadClasses();
    this.applyHomeCity();
  }

  /** Город из профиля клиента сразу ставится в фильтр расписания (его можно поменять вручную) */
  private applyHomeCity(): void {
    if (!this.auth.isLoggedIn()) return;
    this.classesService.getProfile().subscribe({
      next: (profile) => {
        const city = profile.city;
        const known = ['Almaty', 'Astana', 'Shymkent'];
        // ставим только если город известен и клиент ещё не выбрал город сам
        if (city && known.includes(city) && this.selectedCity === 'All') {
          this.selectedCity = city;
          this.onCityChange();
        }
      },
      error: () => {}
    });
  }

  /** Город поменялся: зал сбрасываем (у каждого города свои залы) и просим сервер прислать занятия этого города */
  onCityChange(): void {
    this.selectedHall = 'All';
    this.halls = this.hallOptions();
    this.loadClasses(false);
  }

  onHallChange(): void {
    this.loadClasses(false);
  }

  /** Залы выбранного города (или всех городов) */
  private hallOptions(): string[] {
    const list = this.selectedCity === 'All'
      ? this.locations.flatMap((l) => l.halls)
      : this.locations.find((l) => l.city === this.selectedCity)?.halls ?? [];
    return ['All', ...[...new Set(list)].sort()];
  }

  loadError = '';

  loadClasses(showSpinner = true): void {
    if (showSpinner) {
      this.loading = true;
    }
    this.loadError = '';
    // город и зал фильтрует backend, остальные фильтры — здесь, в браузере
    this.classesService.getClasses({
      city: this.selectedCity !== 'All' ? this.selectedCity : undefined,
      hall: this.selectedHall !== 'All' ? this.selectedHall : undefined
    }).subscribe({
      next: (data) => {
        this.classes = [...data].sort(
          (a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime()
        );
        this.trainers = this.buildTrainerOptions();
        this.halls = this.hallOptions();
        this.buildDateOptions();
        this.applyFilters();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        if (showSpinner) {
          this.classes = [];
          this.filteredClasses = [];
          this.dateOptions = [];
        }
        this.loadError = 'schedule.loadError';  // ключ перевода
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  buildDateOptions(): void {
    const seen = new Set<string>();
    this.dateOptions = this.classes
      .filter(item => {
        if (seen.has(item.dateKey)) {
          return false;
        }
        seen.add(item.dateKey);
        return true;
      })
      .map(item => ({
        value: item.dateKey,
        label: item.dateLabel,
        dayLabel: item.dayLabel
      }));

    // '' means "All dates"; keep the chosen date only if it still exists
    if (this.selectedDate && !this.dateOptions.some(option => option.value === this.selectedDate)) {
      this.selectedDate = '';
    }
  }

  setDate(date: string): void {
    this.selectedDate = date;
    this.applyFilters();
  }

  applyFilters(): void {
    const query = this.searchText.trim().toLowerCase();
    const now = Date.now();

    this.filteredClasses = this.classes
      .filter(item => !this.selectedDate || item.dateKey === this.selectedDate)
      .filter(item => this.selectedDirection === 'All' || item.direction === this.selectedDirection)
      .filter(item => this.selectedTrainer === 'All' || item.trainer === this.selectedTrainer)
      .filter(item => this.selectedLevel === 'All' || item.level === this.selectedLevel || item.level === 'all')
      .filter(item => this.matchesTimeOfDay(item))
      .filter(item => !this.onlyAvailable || this.freeSpots(item) > 0)
      .filter(item => !this.onlyMyBookings || this.isBooked(item.id))
      .filter(item => !this.upcomingOnly || new Date(item.datetime).getTime() >= now)
      .filter(item => !query || [item.title, item.description, item.trainer, item.direction, this.i18n.t('dir.' + item.direction), item.hall, item.city, this.i18n.t('city.' + item.city)]
        .some(value => (value ?? '').toLowerCase().includes(query)));

    this.filteredClasses.sort((a, b) => {
      if (this.sortBy === 'spots') {
        return this.freeSpots(b) - this.freeSpots(a);
      }
      if (this.sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return new Date(a.datetime).getTime() - new Date(b.datetime).getTime();
    });
    this.cdr.detectChanges();
  }

  get activeFiltersCount(): number {
    return [
      this.selectedDirection !== 'All',
      this.selectedTrainer !== 'All',
      this.selectedHall !== 'All',
      this.selectedCity !== 'All',
      this.selectedLevel !== 'All',
      this.selectedTimeOfDay !== 'all',
      !!this.searchText.trim(),
      this.onlyAvailable,
      this.onlyMyBookings,
      !!this.selectedDate
    ].filter(Boolean).length;
  }

  resetFilters(): void {
    this.selectedDirection = 'All';
    this.selectedTrainer = 'All';
    const reloadNeeded = this.selectedCity !== 'All' || this.selectedHall !== 'All';
    this.selectedHall = 'All';
    this.selectedCity = 'All';
    this.halls = this.hallOptions();
    if (reloadNeeded) {
      this.loadClasses(false);
    }
    this.selectedLevel = 'All';
    this.selectedTimeOfDay = 'all';
    this.searchText = '';
    this.onlyAvailable = false;
    this.onlyMyBookings = false;
    this.upcomingOnly = true;
    this.sortBy = 'time';
    this.selectedDate = '';
    this.applyFilters();
  }

  private buildTrainerOptions(): string[] {
    const fromClasses = this.classesService.getTrainers().filter(name => name !== 'All');
    const all = [...new Set([...this.trainerNames, ...fromClasses])]
      .sort((a, b) => a.localeCompare(b));
    return ['All', ...all];
  }

  levelLabel(level: string): string {
    return this.levels.find(item => item.value === level)?.label ?? 'All levels';
  }

  private matchesTimeOfDay(item: FitnessClass): boolean {
    switch (this.selectedTimeOfDay) {
      case 'morning': return item.hour < 12;
      case 'afternoon': return item.hour >= 12 && item.hour < 17;
      case 'evening': return item.hour >= 17;
      default: return true;
    }
  }

  // ---- booking / cancelling -------------------------------------------------

  /** class id waiting for the "Are you sure?" answer */
  confirmCancelId: number | null = null;
  /** last error message per class, shown on the card */
  actionErrors: Record<number, string> = {};

  book(id: number): void {
    if (this.isPending(id)) {
      return;
    }

    delete this.actionErrors[id];
    this.pendingBookingIds.add(id);
    this.cdr.detectChanges();

    this.classesService.bookClass(id).subscribe({
      next: () => {
        this.pendingBookingIds.delete(id);          // must happen BEFORE the redraw
        this.updateLocalClass(id, 1);
        this.applyFilters();
      },
      error: (err) => {
        this.pendingBookingIds.delete(id);
        this.actionErrors[id] = this.errorText(err, this.i18n.t('schedule.bookError'));
        this.loadClasses(false);                     // refresh counts silently, keeps the message
      }
    });
  }

  askCancel(id: number): void {
    this.confirmCancelId = id;
    delete this.actionErrors[id];
  }

  dismissCancel(): void {
    this.confirmCancelId = null;
  }

  cancel(id: number): void {
    if (this.isPending(id)) {
      return;
    }

    this.confirmCancelId = null;
    delete this.actionErrors[id];
    this.pendingBookingIds.add(id);
    this.cdr.detectChanges();

    this.classesService.cancelBooking(id).subscribe({
      next: () => {
        this.pendingBookingIds.delete(id);          // must happen BEFORE the redraw
        if (this.openMusicId === id) { this.openMusicId = null; }
        this.updateLocalClass(id, -1);
        this.applyFilters();
      },
      error: (err) => {
        this.pendingBookingIds.delete(id);
        this.actionErrors[id] = this.errorText(err, this.i18n.t('schedule.cancelError'));
        this.loadClasses(false);
      }
    });
  }

  private errorText(err: any, fallback: string): string {
    if (err?.status === 0) {
      return this.i18n.t('schedule.noConnection');
    }
    if (err?.status === 401) {
      return this.i18n.t('schedule.sessionExpired');
    }
    if (err?.message === 'NO_ACTIVE_BOOKING') {
      return this.i18n.t('schedule.noActiveBooking');
    }
    const serverText: string | undefined = err?.error?.error;
    // известные ответы сервера показываем на выбранном языке
    const known: Record<string, string> = {
      'Already booked.': 'schedule.srv.alreadyBooked',
      'No slots available.': 'schedule.srv.noSlots',
      'This class has already started.': 'schedule.srv.started',
      'The class has already started, it can no longer be cancelled.': 'schedule.srv.startedCancel',
      'Class not found.': 'schedule.srv.notFound',
      'Booking not found.': 'schedule.srv.bookingNotFound',
      'Monthly membership limit reached.': 'schedule.srv.membershipLimit'
    };
    if (serverText && known[serverText]) {
      return this.i18n.t(known[serverText]);
    }
    return serverText ?? err?.message ?? fallback;
  }

  /** открыть / закрыть «Музыкальную комнату» занятия */
  toggleMusic(item: FitnessClass): void {
    this.openMusicId = this.openMusicId === item.id ? null : item.id;
  }

  isBooked(id: number): boolean {
    return this.classesService.isBooked(id);
  }

  isPending(id: number): boolean {
    return this.pendingBookingIds.has(id);
  }

  freeSpots(item: FitnessClass): number {
    return item.capacity - item.bookedCount;
  }

  private updateLocalClass(id: number, diff: number): void {
    this.classes = this.classes.map((item) => {
      if (item.id !== id) {
        return item;
      }

      return {
        ...item,
        bookedCount: Math.max(0, item.bookedCount + diff)
      };
    });
  }
}
