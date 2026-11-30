import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthOverlayComponent } from '../../common/auth-overlay/auth-overlay.component';

// No self-service reset yet: auth-service only emails reset links to superadmins (other tenants
// need notification-service and a reset page here). An admin can set a password in Admin > Users.
@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [RouterLink, AuthOverlayComponent],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css',
})
export class ForgotPasswordComponent {}
