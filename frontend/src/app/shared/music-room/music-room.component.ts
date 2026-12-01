import { Component, Input, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { MusicSummary, PlaylistTrack } from '../../core/models/class.model';
import { ClassesService } from '../../core/services/classes.service';
import { TrainerService } from '../../core/services/trainer.service';

/** Подсказка по темпу для каждого направления */
const TEMPO: Record<string, { bpm: string; genres: string[] }> = {
  Boxing: { bpm: '130–150', genres: ['hiphop', 'rock'] },
  Cycling: { bpm: '120–140', genres: ['electronic', 'pop'] },
  Yoga: { bpm: '60–90', genres: ['lofi'] },
  Pilates: { bpm: '90–110', genres: ['lofi', 'pop'] },
  Strength: { bpm: '110–130', genres: ['rock', 'hiphop'] },
  'Dance Fit': { bpm: '120–135', genres: ['latin', 'pop'] }
};

/**
 * «Музыкальная комната» занятия.
 *  - голосование за стиль: голос весит ×1 / ×2 / ×3 в зависимости от уровня клиента;
 *  - «DJ занятия» — самый активный записавшийся клиент — может выбрать стиль сам;
 *  - тренер рекомендует стиль (в режиме mode="trainer" — может его задать);
 *  - плейлист: клиенты предлагают треки, остальные ставят ❤.
 */
@Component({
  selector: 'app-music-room',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  templateUrl: './music-room.component.html',
  styleUrl: './music-room.component.css'
})
export class MusicRoomComponent implements OnInit {
  @Input({ required: true }) classId!: number;
  @Input() direction = '';
  @Input() mode: 'client' | 'trainer' = 'client';

  readonly genreIcons: Record<string, string> = {
    pop: '🎤', rock: '🎸', electronic: '🎧', hiphop: '🎙️', lofi: '☕', latin: '💃'
  };
  readonly levelIcons: Record<string, string> = { rookie: '🌱', athlete: '💪', legend: '🏆' };
  readonly levels = [
    { key: 'rookie', weight: 1, range: '0–2' },
    { key: 'athlete', weight: 2, range: '3–9' },
    { key: 'legend', weight: 3, range: '10+' }
  ];

  summary = signal<MusicSummary | null>(null);
  loading = signal(true);
  busy = signal(false);
  error = signal('');

  // форма трека
  artist = '';
  title = '';

  // форма рекомендации тренера
  trainerGenre: string | null = null;
  trainerNote = '';
  trainerSaved = signal(false);

  tempo = computed(() => TEMPO[this.direction] ?? null);
  sortedOptions = computed(() => [...(this.summary()?.options ?? [])].sort((a, b) => b.points - a.points));

  constructor(
    private classes: ClassesService,
    private trainers: TrainerService,
    private i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.classes.getMusic(this.classId).subscribe({
      next: (s) => this.setSummary(s),
      error: () => {
        this.error.set(this.i18n.t('schedule.musicLoadError'));
        this.loading.set(false);
      }
    });
  }

  // ------------------------------------------------------------ действия клиента

  vote(genre: string): void {
    const s = this.summary();
    if (!s?.is_booked || !s.voting_open) return;
    this.run(s.my_vote === genre ? this.classes.removeMusicVote(this.classId) : this.classes.voteMusic(this.classId, genre));
  }

  djPick(genre: string | null): void {
    const s = this.summary();
    const next = s?.dj?.genre === genre ? null : genre; // повторное нажатие — отдать решение голосованию
    this.run(this.classes.djPick(this.classId, next));
  }

  addTrack(): void {
    const artist = this.artist.trim();
    const title = this.title.trim();
    if (!artist || !title) {
      this.error.set(this.i18n.t('music.trackEmpty'));
      return;
    }
    this.run(this.classes.addTrack(this.classId, artist, title), () => {
      this.artist = '';
      this.title = '';
    });
  }

  toggleLike(track: PlaylistTrack): void {
    this.run(this.classes.likeTrack(this.classId, track.id, !track.liked_by_me));
  }

  removeTrack(track: PlaylistTrack): void {
    this.run(this.classes.removeTrack(this.classId, track.id));
  }

  // ------------------------------------------------------------ действия тренера

  saveTrainerPick(): void {
    this.trainerSaved.set(false);
    this.run(this.trainers.setMusicPick(this.classId, this.trainerGenre, this.trainerNote.trim()), () =>
      this.trainerSaved.set(true)
    );
  }

  clearTrainerPick(): void {
    this.trainerGenre = null;
    this.trainerNote = '';
    this.saveTrainerPick();
  }

  // ------------------------------------------------------------ помощники

  canRemove(track: PlaylistTrack): boolean {
    return track.mine || this.mode === 'trainer';
  }

  percent(points: number): number {
    const total = this.summary()?.total_points ?? 0;
    return total ? Math.round((100 * points) / total) : 0;
  }

  spotifyUrl(t: PlaylistTrack): string {
    return `https://open.spotify.com/search/${encodeURIComponent(`${t.artist} ${t.title}`)}`;
  }

  youtubeUrl(t: PlaylistTrack): string {
    return `https://music.youtube.com/search?q=${encodeURIComponent(`${t.artist} ${t.title}`)}`;
  }

  /** До следующего уровня осталось N посещений */
  toNext(): number | null {
    const level = this.summary()?.my_level;
    return level?.next_at != null ? level.next_at - level.visits : null;
  }

  private setSummary(s: MusicSummary): void {
    this.summary.set(s);
    this.loading.set(false);
    if (this.mode === 'trainer') {
      this.trainerGenre = s.trainer_pick.genre;
      this.trainerNote = s.trainer_pick.note ?? '';
    }
  }

  private run(request: Observable<MusicSummary>, onSuccess?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: (s) => {
        this.setSummary(s);
        this.busy.set(false);
        onSuccess?.();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(this.serverError(err));
      }
    });
  }

  private serverError(err: any): string {
    if (err?.status === 0) return this.i18n.t('common.serverDown');
    const known: Record<string, string> = {
      'Voting is closed: the class has already started.': 'music.err.closed',
      'Only people signed up for this class can vote.': 'music.err.notBooked',
      'Only the DJ of this class can choose the music.': 'music.err.notDj',
      'You can suggest up to 2 tracks for one class.': 'music.err.maxTracks',
      'This track is already in the playlist.': 'music.err.duplicate',
      'Enter the artist and the song title.': 'music.trackEmpty'
    };
    const text: string | undefined = err?.error?.error;
    return text && known[text] ? this.i18n.t(known[text]) : (text ?? this.i18n.t('schedule.voteError'));
  }
}
