import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AuthService, RegisterPayload } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  form: RegisterPayload = {
    username: '', email: '', password: '', role: 'user',
    first_name: '', last_name: '', phone: '', gender: 'not_specified',
    birth_date: '', city: '', fitness_level: '', goal: ''
  };
  today = new Date().toISOString().split('T')[0];
  confirmPassword = '';
  errorMessage = '';
  loading = false;

  constructor(private auth: AuthService, private router: Router, private cdr: ChangeDetectorRef) {}

  onSubmit() {
    this.errorMessage = '';

    if (this.form.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    if (this.form.phone && !/^\+?[0-9\s()-]{7,20}$/.test(this.form.phone)) {
      this.errorMessage = 'Enter a valid phone number, e.g. +7 700 123 45 67.';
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
      return 'Cannot reach the server. Make sure the backend is running on http://127.0.0.1:8000.';
    }
    const body = err?.error;
    if (body && typeof body === 'object') {
      const text = Object.entries(body)
        .map(([field, value]) => `${field}: ${([] as unknown[]).concat(value).join(' ')}`)
        .join(' ');
      if (text) { return text; }
    }
    if (err?.status >= 500) {
      return 'Server error. Check the backend terminal and make sure "python manage.py migrate" was run.';
    }
    return 'Registration failed.';
  }
}
