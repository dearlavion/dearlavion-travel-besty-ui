import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthOverlayComponent } from '../../common/auth-overlay/auth-overlay.component';
import { AuthService } from '../auth.service';
import { environment } from '../../../environments/environment';

// Real-backend mode: auth-service emails a link to /reset-password. Mock mode: no backend, just
// simulates a short request.
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthOverlayComponent],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css',
})
export class ForgotPasswordComponent {
  email = '';
  protected readonly submitting = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  private readonly authService = inject(AuthService);

  protected submit(form: NgForm): void {
    if (!form.valid) {
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const done = () => {
      this.submitting.set(false);
      this.sent.set(true);
    };

    if (environment.useMockData) {
      setTimeout(done, 500);
      return;
    }
    this.authService.forgotPassword(this.email.trim()).subscribe({
      next: done,
      error: () => {
        this.submitting.set(false);
        this.error.set('Could not send the reset link. Please try again in a few minutes.');
      },
    });
  }
}
