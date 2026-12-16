import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {Router, RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {AuthService} from '../core/auth.service';
import {ProfileService} from '../core/profile.service';

/** App shell for signed-in pages: sidebar navigation + routed content. */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  /** Sections from the design that are not built yet; shown but not navigable. */
  readonly upcoming = ['Verification requests', 'Company', 'Settings'];

  readonly profile = toSignal(inject(ProfileService).summary(), {initialValue: null});

  /** No returnUrl here: the user left on purpose, and someone else may sign in next. */
  signOut(): void {
    this.authService.signOut();
    this.router.navigate(['/login']);
  }
}
