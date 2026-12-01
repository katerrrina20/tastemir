import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, LANGUAGES } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Lang } from '../../core/i18n/translations';
import { PwaService } from '../../core/pwa/pwa.service';
import { ThemeService } from '../../core/theme/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent {
  readonly languages = LANGUAGES;

  constructor(
    public auth: AuthService,
    public i18n: I18nService,
    public pwa: PwaService,
    public theme: ThemeService
  ) {}

  setLang(lang: Lang): void {
    this.i18n.setLang(lang);
  }

  logout(): void {
    this.auth.logout();
  }
}
