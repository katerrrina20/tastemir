import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ClassesService } from '../../core/services/classes.service';
import { UserProfile } from '../../core/models/class.model';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalDatePipe, TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, LocalDatePipe],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  profile: UserProfile | null = null;
  form: Partial<UserProfile> = {};
  editing = false;
  loading = true;
  saving = false;
  loadError = '';
  saveError = '';
  saveSuccess = false;
  today = new Date().toISOString().split('T')[0];

  constructor(
    public auth: AuthService,
    private classesService: ClassesService,
    private cdr: ChangeDetectorRef,
    private i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading = true;
    this.loadError = '';
    this.classesService.getProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadError = this.i18n.t('profile.loadError');
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  get initials(): string {
    const p = this.profile;
    if (p?.first_name || p?.last_name) {
      return `${p.first_name?.[0] ?? ''}${p.last_name?.[0] ?? ''}`.toUpperCase();
    }
    return (p?.username ?? this.auth.getUsername() ?? 'U').slice(0, 2).toUpperCase();
  }

  get fullName(): string {
    const p = this.profile;
    const name = `${p?.first_name ?? ''} ${p?.last_name ?? ''}`.trim();
    return name || p?.username || 'User';
  }

  startEdit(): void {
    if (!this.profile) { return; }
    this.form = { ...this.profile };
    this.saveError = '';
    this.saveSuccess = false;
    this.editing = true;
  }

  cancelEdit(): void {
    this.editing = false;
    this.saveError = '';
  }

  save(): void {
    if (this.saving) { return; }
    this.saving = true;
    this.saveError = '';

    const payload: Partial<UserProfile> = {
      email: this.form.email ?? '',
      first_name: this.form.first_name ?? '',
      last_name: this.form.last_name ?? '',
      phone: this.form.phone ?? '',
      gender: this.form.gender,
      birth_date: this.form.birth_date || null,
      city: this.form.city ?? '',
      fitness_level: this.form.fitness_level ?? '',
      goal: this.form.goal ?? ''
    };

    this.classesService.updateProfile(payload).subscribe({
      next: (profile) => {
        this.profile = profile;
        this.editing = false;
        this.saving = false;
        this.saveSuccess = true;
        this.cdr.detectChanges();
      },
      error: (err) => {
        const errors = err?.error;
        this.saveError = errors && typeof errors === 'object'
          ? Object.entries(errors).map(([k, v]) => `${k}: ${([] as unknown[]).concat(v).join(' ')}`).join(' ')
          : this.i18n.t('profile.saveError');
        this.saving = false;
        this.cdr.detectChanges();
      }
    });
  }

  /** label('gender', 'female') → 'Женский' */
  label(group: 'gender' | 'level' | 'goal', key: string | null | undefined): string {
    return key ? this.i18n.t(`${group}.${key}`) : '—';
  }
}
