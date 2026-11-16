export type FitnessDirection = 'Boxing' | 'Yoga' | 'Strength' | 'Cycling' | 'Pilates' | 'Dance Fit';
export type FitnessLevel = 'all' | 'beginner' | 'intermediate' | 'advanced';
export type FitnessDayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface FitnessClass {
  id: number;
  title: string;
  direction: FitnessDirection;
  trainer: string;
  hall: string;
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
}

export interface MusicOption {
  genre: string;
  label: string;
  votes: number;
}

export interface MusicSummary {
  options: MusicOption[];
  my_vote: string | null;
  total_votes: number;
  leading: string | null;
  voting_open: boolean;
}
