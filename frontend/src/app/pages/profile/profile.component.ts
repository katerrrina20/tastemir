import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ClassesService, MembershipPlan } from '../../core/services/classes.service';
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
  plans: MembershipPlan[] = [];
  selectedPlan: MembershipPlan | null = null;
  purchaseStep: 'plans' | 'topup' | 'confirm' = 'plans';
  topUpAmount = 0;
  paymentBusy = false;
  paymentError = '';
  paymentSuccess = '';

  constructor(
    public auth: AuthService,
    private classesService: ClassesService,
    private cdr: ChangeDetectorRef,
    private i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
    this.classesService.getMembershipPlans().subscribe({ next: plans => this.plans = plans });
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

  selectPlan(plan: MembershipPlan): void {
    this.selectedPlan = plan;
    const balance = Number(this.profile?.wallet_balance ?? 0);
    this.purchaseStep = balance >= plan.price ? 'confirm' : 'topup';
    this.paymentError = '';
    this.paymentSuccess = '';
    this.topUpAmount = Math.max(0, plan.price - balance);
  }

  topUp(): void {
    if (!this.selectedPlan || this.paymentBusy || this.topUpAmount <= 0) { return; }
    this.paymentBusy = true;
    this.paymentError = '';
    this.classesService.topUpWallet(this.topUpAmount).subscribe({
      next: (result) => {
        if (this.profile) { this.profile.wallet_balance = result.wallet_balance; }
        this.paymentBusy = false;
        this.paymentSuccess = 'Баланс успешно пополнен. Теперь можно купить абонемент.';
        this.purchaseStep = 'confirm';
        this.loadProfile();
        this.cdr.detectChanges();
      },
      error: err => {
        this.paymentBusy = false;
        this.paymentError = err?.error?.error || 'Не удалось пополнить баланс.';
        this.cdr.detectChanges();
      }
    });
  }

  buyMembership(): void {
    if (!this.selectedPlan || this.paymentBusy) { return; }
    this.paymentBusy = true;
    this.paymentError = '';
    this.classesService.purchaseMembership(this.selectedPlan.id).subscribe({
      next: () => {
        this.paymentBusy = false;
        this.paymentSuccess = 'Абонемент успешно приобретён!';
        this.purchaseStep = 'plans';
        this.selectedPlan = null;
        this.loadProfile();
        this.cdr.detectChanges();
      },
      error: err => {
        this.paymentBusy = false;
        this.paymentError = err?.error?.error || 'Не удалось купить абонемент.';
        this.cdr.detectChanges();
      }
    });
  }

  backToPlans(): void {
    this.purchaseStep = 'plans';
    this.selectedPlan = null;
    this.paymentError = '';
    this.paymentSuccess = '';
  }

  get requiredTopUp(): number {
    return Math.max(0, (this.selectedPlan?.price ?? 0) - Number(this.profile?.wallet_balance ?? 0));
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

  /** Город на текущем языке; старое значение, введённое текстом, показываем как есть */
  cityLabel(city: string | null | undefined): string {
    if (!city) return '—';
    return ['Almaty', 'Astana', 'Shymkent'].includes(city) ? this.i18n.t('city.' + city) : city;
  }

  /** label('gender', 'female') → 'Женский' */
  label(group: 'gender' | 'level' | 'goal', key: string | null | undefined): string {
    return key ? this.i18n.t(`${group}.${key}`) : '—';
  }
}
