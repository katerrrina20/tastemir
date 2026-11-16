import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ClassesService } from '../../core/services/classes.service';
import { FitnessClass, MusicSummary } from '../../core/models/class.model';

interface DateOption {
  value: string;
  label: string;
  dayLabel: string;
}

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule],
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
  selectedLevel = 'All';
  selectedTimeOfDay = 'all';
  searchText = '';
  onlyAvailable = false;
  onlyMyBookings = false;
  upcomingOnly = true;
  sortBy: 'time' | 'spots' | 'title' = 'time';

  levels: { value: string; label: string }[] = [];
  timesOfDay = [
    { value: 'all', label: 'Any time' },
    { value: 'morning', label: 'Morning (before 12:00)' },
    { value: 'afternoon', label: 'Afternoon (12:00–17:00)' },
    { value: 'evening', label: 'Evening (after 17:00)' }
  ];
  halls: string[] = [];

  // music voting
  openMusicId: number | null = null;
  musicByClass: Record<number, MusicSummary> = {};
  musicLoadingId: number | null = null;
  musicError = '';
  readonly genreIcons: Record<string, string> = {
    pop: '🎤', rock: '🎸', electronic: '🎧', hiphop: '🎙️', lofi: '🌙', latin: '💃'
  };
  private trainerNames: string[] = [];

  dateOptions: DateOption[] = [];
  directions: string[] = [];
  trainers: string[] = [];
  pendingBookingIds = new Set<number>();

  constructor(public classesService: ClassesService, private cdr: ChangeDetectorRef) {}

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
    this.loadClasses();
  }

  loadClasses(): void {
    this.loading = true;
    this.classesService.getClasses().subscribe({
      next: (data) => {
        this.classes = [...data].sort(
          (a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime()
        );
        this.trainers = this.buildTrainerOptions();
        this.halls = this.classesService.getHalls();
        this.buildDateOptions();
        this.applyFilters();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.classes = [];
        this.filteredClasses = [];
        this.dateOptions = [];
        this.loading = false;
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
      .filter(item => this.selectedHall === 'All' || item.hall === this.selectedHall)
      .filter(item => this.selectedLevel === 'All' || item.level === this.selectedLevel || item.level === 'all')
      .filter(item => this.matchesTimeOfDay(item))
      .filter(item => !this.onlyAvailable || this.freeSpots(item) > 0)
      .filter(item => !this.onlyMyBookings || this.isBooked(item.id))
      .filter(item => !this.upcomingOnly || new Date(item.datetime).getTime() >= now)
      .filter(item => !query || [item.title, item.description, item.trainer, item.direction, item.hall]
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
    this.selectedHall = 'All';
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

  book(id: number): void {
    if (this.isPending(id)) {
      return;
    }

    this.pendingBookingIds.add(id);
    this.classesService.bookClass(id)
      .pipe(finalize(() => this.pendingBookingIds.delete(id)))
      .subscribe({
        next: () => {
          this.updateLocalClass(id, 1);
          this.applyFilters();
        },
        error: () => {
          this.loadClasses();
        }
      });
  }

  cancel(id: number): void {
    if (this.isPending(id)) {
      return;
    }

    this.pendingBookingIds.add(id);
    this.classesService.cancelBooking(id)
      .pipe(finalize(() => this.pendingBookingIds.delete(id)))
      .subscribe({
        next: () => {
          if (this.openMusicId === id) { this.openMusicId = null; }
          delete this.musicByClass[id];
          this.updateLocalClass(id, -1);
          this.applyFilters();
        },
        error: () => {
          this.loadClasses();
        }
      });
  }

  canVote(item: FitnessClass): boolean {
    return this.isBooked(item.id) && new Date(item.datetime).getTime() > Date.now();
  }

  toggleMusic(item: FitnessClass): void {
    if (this.openMusicId === item.id) {
      this.openMusicId = null;
      return;
    }
    this.openMusicId = item.id;
    this.musicError = '';
    this.musicLoadingId = item.id;
    this.classesService.getMusic(item.id)
      .pipe(finalize(() => { this.musicLoadingId = null; this.cdr.detectChanges(); }))
      .subscribe({
        next: (summary) => { this.musicByClass[item.id] = summary; },
        error: () => { this.musicError = 'Could not load the vote. Please try again.'; }
      });
  }

  vote(item: FitnessClass, genre: string): void {
    const current = this.musicByClass[item.id];
    const request = current?.my_vote === genre
      ? this.classesService.removeMusicVote(item.id)   // click the same style again = take the vote back
      : this.classesService.voteMusic(item.id, genre);
    this.musicError = '';
    request.subscribe({
      next: (summary) => { this.musicByClass[item.id] = summary; this.cdr.detectChanges(); },
      error: (err) => {
        this.musicError = err?.error?.error ?? 'Could not save your vote.';
        this.cdr.detectChanges();
      }
    });
  }

  votePercent(summary: MusicSummary, votes: number): number {
    return summary.total_votes ? Math.round((votes / summary.total_votes) * 100) : 0;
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
