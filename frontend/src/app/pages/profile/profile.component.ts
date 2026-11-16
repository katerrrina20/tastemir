import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ClassesService } from '../../core/services/classes.service';
import { UserProfile } from '../../core/models/class.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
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

  readonly genderLabels: Record<string, string> = {
    male: 'Male', female: 'Female', other: 'Other', not_specified: 'Not specified'
  };
  readonly levelLabels: Record<string, string> = {
    beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced'
  };
  readonly goalLabels: Record<string, string> = {
    weight_loss: 'Weight loss', muscle_gain: 'Muscle gain', endurance: 'Endurance',
    flexibility: 'Flexibility', general_fitness: 'General fitness'
  };

  constructor(
    public auth: AuthService,
    private classesService: ClassesService,
    private cdr: ChangeDetectorRef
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
        this.loadError = 'Could not load your profile. Please try again.';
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
          : 'Could not save changes.';
        this.saving = false;
        this.cdr.detectChanges();
      }
    });
  }

  label(map: Record<string, string>, key: string | null | undefined): string {
    return key ? (map[key] ?? key) : '—';
  }
}
