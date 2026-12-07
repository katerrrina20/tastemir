import { API_URL } from '../api-url';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MusicSummary } from '../models/class.model';

/** Карточка тренера (то же, что отдаёт /api/trainers/) */
export interface TrainerCard {
  id: number;
  name: string;
  specialization: string;
  experience: string;
  bio: string;
  description: string;
}

export interface TrainerStats {
  classes_total: number;
  classes_upcoming: number;
  classes_this_month: number;
  clients_total: number;
  avg_fill_percent: number | null;
  attendance_percent: number | null;
  top_direction: string | null;
}

export interface TrainerMe extends TrainerCard {
  stats: TrainerStats;
}

export interface Attendee {
  booking_id: number;
  username: string;
  first_name: string;
  last_name: string;
  phone: string;
  fitness_level: string;
  goal: string;
  attended: boolean | null;
  created_at: string;
}

export interface TrainerClass {
  id: number;
  title: string;
  description: string;
  datetime: string;
  capacity: number;
  direction: string;
  hall: string;
  level: string;
  duration: number;
  booked_count: number;
  started: boolean;
  attended_count: number;
  marked_count: number;
  music: MusicSummary;
  attendees?: Attendee[];
}

/** Запросы кабинета тренера к backend (/api/trainer/...) */
@Injectable({ providedIn: 'root' })
export class TrainerService {
  private readonly API = API_URL;

  constructor(private http: HttpClient) {}

  /** Публичный список тренеров для страницы Trainers */
  getTrainers(): Observable<TrainerCard[]> {
    return this.http.get<TrainerCard[]>(`${this.API}/trainers/`);
  }

  getMe(): Observable<TrainerMe> {
    return this.http.get<TrainerMe>(`${this.API}/trainer/me/`);
  }

  updateMe(data: Partial<Pick<TrainerCard, 'specialization' | 'experience' | 'bio' | 'description'>>): Observable<TrainerMe> {
    return this.http.patch<TrainerMe>(`${this.API}/trainer/me/`, data);
  }

  getClasses(): Observable<TrainerClass[]> {
    return this.http.get<TrainerClass[]>(`${this.API}/trainer/classes/`);
  }

  getClass(id: number): Observable<TrainerClass> {
    return this.http.get<TrainerClass>(`${this.API}/trainer/classes/${id}/`);
  }

  /** Тренер рекомендует стиль музыки для своего занятия (null — убрать рекомендацию) */
  setMusicPick(classId: number, genre: string | null, note: string): Observable<MusicSummary> {
    return this.http.post<MusicSummary>(`${this.API}/trainer/classes/${classId}/music/`, { genre, note });
  }

  /** true — пришёл, false — не пришёл, null — снять отметку */
  markAttendance(bookingId: number, attended: boolean | null): Observable<Attendee> {
    return this.http.post<Attendee>(`${this.API}/trainer/bookings/${bookingId}/attendance/`, { attended });
  }
}
