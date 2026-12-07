import { API_URL } from '../api-url';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { BookingItem, ClassLocation, FitnessClass, MusicSummary, UserProfile } from '../models/class.model';

interface ApiFitnessClass {
  id: number;
  title: string;
  description: string;
  datetime: string;
  capacity: number;
  direction: string;
  hall?: string;
  city?: string;
  level?: string;
  duration?: number;
  trainer: number;
  trainer_name: string;
  booked_count: number;
}

interface ApiBooking {
  id: number;
  fitness_class: number;
  status: 'booked' | 'cancelled';
  created_at: string;
  class_title: string;
  class_direction: string;
  class_datetime: string;
  class_hall: string;
  class_trainer: string;
  class_description: string;
}

interface ApiTrainer {
  id: number;
  name: string;
}

export interface MembershipPlan { id: string; name: string; sessions: number; price: number; }

@Injectable({
  providedIn: 'root'
})
export class ClassesService {
  private readonly API = API_URL;
  private bookingIdByClassId = new Map<number, number>();
  private bookedClassIds = new Set<number>();
  private lastLoadedClasses: FitnessClass[] = [];

  constructor(private http: HttpClient) {}

  /**
   * Расписание. Город и зал фильтруются на сервере: /api/classes/?city=Almaty&hall=Main%20Hall
   */
  getClasses(filters: { city?: string; hall?: string } = {}): Observable<FitnessClass[]> {
    const params: Record<string, string> = {};
    if (filters.city) params['city'] = filters.city;
    if (filters.hall) params['hall'] = filters.hall;

    return forkJoin({
      classes: this.http.get<ApiFitnessClass[]>(`${this.API}/classes/`, { params }),
      bookings: this.http.get<ApiBooking[]>(`${this.API}/my-bookings/`).pipe(catchError(() => of([])))
    }).pipe(
      map(({ classes, bookings }) => {
        this.syncBookings(bookings);

        const mapped = classes
          .map((item) => this.mapApiClass(item))
          .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());
        this.lastLoadedClasses = mapped;
        return mapped;
      })
    );
  }

  getDirections(): string[] {
    return ['All', 'Boxing', 'Yoga', 'Strength', 'Cycling', 'Pilates', 'Dance Fit'];
  }

  getDirectionOptions(): string[] {
    return ['Boxing', 'Yoga', 'Strength', 'Cycling', 'Pilates', 'Dance Fit'];
  }

  getLevels(): { value: string; label: string }[] {
    return [
      { value: 'All', label: 'All levels' },
      { value: 'beginner', label: 'Beginner' },
      { value: 'intermediate', label: 'Intermediate' },
      { value: 'advanced', label: 'Advanced' }
    ];
  }

  /** Города и залы, где есть занятия (для выпадающих списков) */
  getLocations(): Observable<ClassLocation[]> {
    return this.http.get<ClassLocation[]>(`${this.API}/classes/locations/`);
  }

  getHalls(): string[] {
    const halls = [...new Set(this.lastLoadedClasses.map((item) => item.hall))].sort();
    return ['All', ...halls];
  }

  getMusic(classId: number): Observable<MusicSummary> {
    return this.http.get<MusicSummary>(`${this.API}/classes/${classId}/music/`);
  }

  voteMusic(classId: number, genre: string): Observable<MusicSummary> {
    return this.http.post<MusicSummary>(`${this.API}/classes/${classId}/music/`, { genre });
  }

  removeMusicVote(classId: number): Observable<MusicSummary> {
    return this.http.delete<MusicSummary>(`${this.API}/classes/${classId}/music/`);
  }

  /** DJ занятия выбирает стиль (null — отдать решение голосованию) */
  djPick(classId: number, genre: string | null): Observable<MusicSummary> {
    return this.http.post<MusicSummary>(`${this.API}/classes/${classId}/music/dj/`, { genre });
  }

  addTrack(classId: number, artist: string, title: string): Observable<MusicSummary> {
    return this.http.post<MusicSummary>(`${this.API}/classes/${classId}/music/tracks/`, { artist, title });
  }

  likeTrack(classId: number, trackId: number, like: boolean): Observable<MusicSummary> {
    const url = `${this.API}/classes/${classId}/music/tracks/${trackId}/like/`;
    return like ? this.http.post<MusicSummary>(url, {}) : this.http.delete<MusicSummary>(url);
  }

  removeTrack(classId: number, trackId: number): Observable<MusicSummary> {
    return this.http.delete<MusicSummary>(`${this.API}/classes/${classId}/music/tracks/${trackId}/`);
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.API}/profile/`);
  }

  updateProfile(data: Partial<UserProfile>): Observable<UserProfile> {
    return this.http.patch<UserProfile>(`${this.API}/profile/`, data);
  }

  getMembershipPlans(): Observable<MembershipPlan[]> {
    return this.http.get<MembershipPlan[]>(`${this.API}/membership/plans/`);
  }

  topUpWallet(amount: number): Observable<{ wallet_balance: string; message: string }> {
    return this.http.post<{ wallet_balance: string; message: string }>(`${this.API}/wallet/top-up/`, { amount });
  }

  purchaseMembership(planId: string): Observable<{ wallet_balance: string; sessions_remaining: number; membership_plan_name: string }> {
    return this.http.post<{ wallet_balance: string; sessions_remaining: number; membership_plan_name: string }>(
      `${this.API}/membership/purchase/`, { plan_id: planId }
    );
  }

  getTrainers(): string[] {
    const trainers = [...new Set(this.lastLoadedClasses.map((item) => item.trainer))];
    return ['All', ...trainers];
  }

  getTrainerNames(): Observable<string[]> {
    return this.http.get<ApiTrainer[]>(`${this.API}/trainers/`).pipe(
      map((trainers) => trainers.map((trainer) => trainer.name))
    );
  }

  getMyBookings(): Observable<BookingItem[]> {
    return this.http.get<ApiBooking[]>(`${this.API}/my-bookings/`).pipe(
      map((bookings) => {
        this.syncBookings(bookings);
        return bookings
          .map((booking) => ({
            id: booking.id,
            fitnessClassId: booking.fitness_class,
            status: booking.status,
            createdAt: booking.created_at,
            classTitle: booking.class_title,
            classDirection: booking.class_direction,
            classDatetime: booking.class_datetime,
            classHall: booking.class_hall || '—',
            classTrainer: booking.class_trainer || '—',
            classDescription: booking.class_description || ''
          }))
          .sort((a, b) => new Date(a.classDatetime).getTime() - new Date(b.classDatetime).getTime());
      })
    );
  }

  bookClass(classId: number): Observable<void> {
    return this.http.post<ApiBooking>(`${this.API}/book/`, { fitness_class: classId }).pipe(
      map((booking) => {
        if (booking?.status === 'booked') {
          this.bookingIdByClassId.set(booking.fitness_class, booking.id);
          this.bookedClassIds.add(booking.fitness_class);
          this.updateLocalBookedCount(booking.fitness_class, 1);
        }
        return void 0;
      })
    );
  }

  cancelBooking(classId: number): Observable<void> {
    const knownId = this.bookingIdByClassId.get(classId);

    // If the booking id is not in memory (page was opened a while ago, another tab changed
    // something, the first load of bookings failed...), ask the server instead of giving up.
    const bookingId$: Observable<number> = knownId
      ? of(knownId)
      : this.http.get<ApiBooking[]>(`${this.API}/my-bookings/`).pipe(
          map((bookings) => {
            this.syncBookings(bookings);
            const id = this.bookingIdByClassId.get(classId);
            if (!id) {
              throw new Error('NO_ACTIVE_BOOKING');
            }
            return id;
          })
        );

    return bookingId$.pipe(
      switchMap((bookingId) => this.http.post(`${this.API}/cancel/${bookingId}/`, {})),
      map(() => {
        this.bookingIdByClassId.delete(classId);
        this.bookedClassIds.delete(classId);
        this.updateLocalBookedCount(classId, -1);
        return void 0;
      })
    );
  }

  isBooked(classId: number): boolean {
    return this.bookedClassIds.has(classId);
  }

  addClass(newClass: Omit<FitnessClass, 'id' | 'bookedCount' | 'datetime' | 'dateKey'> & { date: string }): Observable<FitnessClass> {
    return this.http.get<ApiTrainer[]>(`${this.API}/trainers/`).pipe(
      switchMap((trainers) => {
        const trainer = trainers.find(
          (item) => item.name.toLowerCase() === newClass.trainer.trim().toLowerCase()
        );

        if (!trainer) {
          return throwError(() => new Error('TRAINER_NOT_FOUND'));
        }

        const datetime = this.combineDateAndTime(newClass.date, newClass.time);

        return this.http.post<ApiFitnessClass>(`${this.API}/admin/classes/`, {
          title: newClass.title,
          description: newClass.description,
          datetime,
          capacity: newClass.capacity,
          direction: newClass.direction,
          hall: newClass.hall.trim(),
          city: newClass.city,
          level: newClass.level,
          duration: newClass.duration,
          trainer: trainer.id
        });
      }),
      map((createdClass) => {
        const mappedClass = this.mapApiClass(createdClass);
        this.lastLoadedClasses = [...this.lastLoadedClasses, mappedClass].sort(
          (a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime()
        );
        return mappedClass;
      })
    );
  }

  deleteClass(id: number): Observable<void> {
    return this.http.delete(`${this.API}/admin/classes/${id}/`).pipe(
      map(() => {
        this.lastLoadedClasses = this.lastLoadedClasses.filter((item) => item.id !== id);
        return void 0;
      })
    );
  }

  mapApiClass(item: ApiFitnessClass): FitnessClass {
    const rawDate = new Date(item.datetime);
    const localDate = new Date(rawDate);
    const dayIndex = localDate.getDay();
    const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as FitnessClass['day'];
    const dayLabel = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIndex];
    const dateKey = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`;
    const dateLabel = localDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const time = localDate.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });

    return {
      id: item.id,
      title: item.title,
      direction: item.direction as FitnessClass['direction'],
      trainer: item.trainer_name,
      hall: item.hall || 'Main hall',
      city: item.city || 'Almaty',
      level: (item.level || 'all') as FitnessClass['level'],
      day,
      dayLabel,
      dateLabel,
      dateKey,
      datetime: item.datetime,
      time,
      duration: item.duration || 50,
      capacity: item.capacity,
      bookedCount: item.booked_count,
      description: item.description,
      hour: localDate.getHours()
    };
  }

  private combineDateAndTime(date: string, time: string): string {
    const safeDate = date || new Date().toISOString().split('T')[0];
    const safeTime = time || '07:00';
    // Админ вводит местное время. Переводим его в UTC с явной зоной (…Z),
    // чтобы сервер точно понял, какое это время.
    return new Date(`${safeDate}T${safeTime}:00`).toISOString();
  }

  private syncBookings(bookings: ApiBooking[]): void {
    this.bookingIdByClassId.clear();
    this.bookedClassIds.clear();
    bookings
      .filter((booking) => booking.status === 'booked')
      .forEach((booking) => {
        this.bookingIdByClassId.set(booking.fitness_class, booking.id);
        this.bookedClassIds.add(booking.fitness_class);
      });
  }

  private updateLocalBookedCount(classId: number, diff: number): void {
    this.lastLoadedClasses = this.lastLoadedClasses.map((item) => {
      if (item.id !== classId) {
        return item;
      }

      return {
        ...item,
        bookedCount: Math.max(0, item.bookedCount + diff)
      };
    });
  }
}
