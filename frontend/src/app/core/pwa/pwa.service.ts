import { Injectable, NgZone, signal } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Регистрирует service worker (нужен, чтобы сайт можно было установить как приложение)
 * и ловит событие beforeinstallprompt, чтобы показать свою кнопку «Установить».
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  /** true, когда браузер разрешает установку и приложение ещё не установлено */
  readonly canInstall = signal(false);
  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  constructor(private zone: NgZone) {}

  init(): void {
    if ('serviceWorker' in navigator) {
      const register = () =>
        navigator.serviceWorker.register('sw.js').catch((err) =>
          console.warn('Service worker registration failed:', err)
        );
      if (document.readyState === 'complete') {
        register();
      } else {
        window.addEventListener('load', register, { once: true });
      }
    }

    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.zone.run(() => this.canInstall.set(true));
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.zone.run(() => this.canInstall.set(false));
    });
  }

  async install(): Promise<void> {
    if (!this.deferredPrompt) {
      return;
    }
    await this.deferredPrompt.prompt();
    await this.deferredPrompt.userChoice;
    this.deferredPrompt = null;
    this.canInstall.set(false);
  }
}
