import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AuthService, LoginPayload } from '../../core/services/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  form: LoginPayload = { username: '', password: '' };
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
    this.loading = true;

    this.auth.login(this.form).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(this.auth.homeRoute());
      },
      error: err => {
        this.loading = false;
        this.errorMessage = err?.status === 0
          ? this.i18n.t('common.serverDown')
          : (err.status === 401 ? this.i18n.t('login.invalid') : (err.error?.detail ?? this.i18n.t('login.invalid')));
        this.cdr.detectChanges();
      }
    });
  }
}