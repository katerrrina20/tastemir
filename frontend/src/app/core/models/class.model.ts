export type FitnessDirection = 'Boxing' | 'Yoga' | 'Strength' | 'Cycling' | 'Pilates' | 'Dance Fit';
export type FitnessLevel = 'all' | 'beginner' | 'intermediate' | 'advanced';
/** Города, где есть филиалы клуба (как CITY_CHOICES в backend) */
export const CITIES = ['Almaty', 'Astana', 'Shymkent'];

/** Город и его залы — для фильтров расписания */
export interface ClassLocation {
  city: string;
  halls: string[];
}

export type FitnessDayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface FitnessClass {
  id: number;
  title: string;
  direction: FitnessDirection;
  trainer: string;
  hall: string;
  city: string;
  level: FitnessLevel;
  day: FitnessDayKey;
  dayLabel: string;
  dateLabel: string;
  dateKey: string;
  datetime: string;
  time: string;
  duration: number;
  capacity: number;
  bookedCount: number;
  description: string;
  hour: number;
}

export interface BookingItem {
  id: number;
  fitnessClassId: number;
  status: 'booked' | 'cancelled';
  createdAt: string;
  classTitle: string;
  classDirection: string;
  classDatetime: string;
  classHall: string;
  classTrainer: string;
  classDescription: string;
}

export interface UserProfile {
  username: string;
  role: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  gender: 'male' | 'female' | 'other' | 'not_specified';
  birth_date: string | null;
  age: number | null;
  city: string;
  fitness_level: '' | 'beginner' | 'intermediate' | 'advanced';
  goal: '' | 'weight_loss' | 'muscle_gain' | 'endurance' | 'flexibility' | 'general_fitness';
  date_joined: string;
  bookings_total: number;
  bookings_active: number;
  bookings_cancelled: number;
  bookings_attended?: number;
  monthly_sessions: number;
  sessions_used: number;
  sessions_remaining: number;
  membership_month: string;
  wallet_balance: string;
  membership_plan_name: string;
  membership_price: number;
  membership_purchased_at: string | null;
}

export interface MusicOption {
  genre: string;
  label: string;
  votes: number;    // сколько человек проголосовало
  points: number;   // сумма голосов с учётом веса уровня
}

/** Уровень клиента по числу посещений: rookie ×1, athlete ×2, legend ×3 */
export interface AthleteLevel {
  key: 'rookie' | 'athlete' | 'legend';
  visits: number;
  weight: number;
  next_at: number | null;
}

export interface PlaylistTrack {
  id: number;
  artist: string;
  title: string;
  likes: number;
  liked_by_me: boolean;
  mine: boolean;
  by: string;
}

/** Всё о музыке занятия («Музыкальная комната») */
export interface MusicSummary {
  options: MusicOption[];
  my_vote: string | null;
  total_votes: number;
  total_points: number;
  leading: string | null;
  voting_open: boolean;
  is_booked: boolean;
  my_level: AthleteLevel;
  trainer_pick: { genre: string | null; note: string };
  dj: { name: string; visits: number; level: AthleteLevel['key']; is_me: boolean; genre: string | null } | null;
  final: { genre: string | null; source: 'dj' | 'vote' | 'trainer' | null };
  playlist: PlaylistTrack[];
  can_suggest: boolean;
  max_tracks: number;
}
