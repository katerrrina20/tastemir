import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AuthService, RegisterPayload } from '../../core/services/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  form: RegisterPayload = {
    username: '', email: '', password: '',
    first_name: '', last_name: '', phone: '', gender: 'not_specified',
    birth_date: '', city: '', fitness_level: '', goal: ''
  };
  today = new Date().toISOString().split('T')[0];
  confirmPassword = '';
  errorMessage = '';
  loading = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private i18n: I18nService
  ) {}

  onSubmit() {
    this.errorMessage = '';

    if (this.form.password !== this.confirmPassword) {
      this.errorMessage = this.i18n.t('register.mismatch');
      return;
    }

    if (!this.form.first_name.trim() || !this.form.last_name.trim() || !this.form.phone.trim() || !this.form.birth_date) {
      this.errorMessage = this.i18n.t('register.requiredFields');
      return;
    }

    if (!/^\+?[0-9\s()-]{7,20}$/.test(this.form.phone)) {
      this.errorMessage = this.i18n.t('register.badPhone');
      return;
    }

    this.loading = true;
    const payload: RegisterPayload = { ...this.form, birth_date: this.form.birth_date || null };
    this.auth.register(payload).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.detectChanges();
        this.router.navigate(['/login']);
      },
      error: err => {
        this.loading = false;
        this.errorMessage = this.extractError(err);
        this.cdr.detectChanges();
      }
    });
  }

  private extractError(err: any): string {
    if (err?.status === 0) {
      return this.i18n.t('common.serverDown');
    }
    const body = err?.error;
    if (body && typeof body === 'object') {
      const text = Object.entries(body)
        .map(([field, value]) => `${field}: ${([] as unknown[]).concat(value).join(' ')}`)
        .join(' ');
      if (text) { return text; }
    }
    if (err?.status >= 500) {
      return this.i18n.t('register.serverError');
    }
    return this.i18n.t('register.failed');
  }
}
