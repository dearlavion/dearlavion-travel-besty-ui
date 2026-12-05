import { afterNextRender, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthOverlayComponent } from '../../common/auth-overlay/auth-overlay.component';
import { AuthService } from '../auth.service';
import { environment } from '../../../environments/environment';

// Where the emailed link lands: /reset-password#token=...
@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthOverlayComponent],
  templateUrl: './reset-password.component.html',
  styleUrl: '../forgot-password/forgot-password.component.css',
})
export class ResetPasswordComponent {
  password = '';
  confirm = '';
  /** null until the browser has read the link; '' when the link carries no token. */
  protected readonly token = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal('');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  constructor() {
    // Browser only: a URL fragment is never sent to the server.
    afterNextRender(() => {
      const fragment = this.route.snapshot.fragment ?? '';
      this.token.set(new URLSearchParams(fragment).get('token') ?? '');
      // Keep the token out of the address bar and history once it has been read.
      if (fragment) this.router.navigate([], { relativeTo: this.route, replaceUrl: true });
    });
  }

  protected submit(form: NgForm): void {
    if (!form.valid) {
      return;
    }
    if (this.password !== this.confirm) {
      this.error.set("The passwords don't match.");
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const succeeded = () => {
      // A login stored in this browser belongs to the old password.
      this.authService.logout();
      this.submitting.set(false);
      this.done.set(true);
    };

    if (environment.useMockData) {
      setTimeout(succeeded, 500);
      return;
    }
    this.authService.resetPassword(this.token()!, this.password).subscribe({
      next: succeeded,
      error: (err) => {
        this.submitting.set(false);
        this.error.set(
          err?.status === 400 && err.error?.message
            ? err.error.message
            : 'Could not reset the password. Please try again in a few minutes.',
        );
      },
    });
  }
}
