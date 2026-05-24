import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { UserRole } from '../../core/models/user.models';
import { SessionService } from '../../core/services/session.service';
import { UserService } from '../../core/services/user.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  readonly demoAccounts = [
    { userId: 'admin01', password: 'admin123', role: 'Admin' as UserRole },
    { userId: 'user01', password: 'user123', role: 'General User' as UserRole },
  ];

  readonly roles: UserRole[] = ['General User', 'Admin'];

  readonly form = this.formBuilder.group({
    userId: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(4)]],
    role: ['General User' as UserRole, Validators.required],
    delayMs: [1200, [Validators.required, Validators.min(0), Validators.max(10000)]],
  });

  loading = false;
  errorMessage = '';

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly router: Router,
    private readonly sessionService: SessionService,
    private readonly userService: UserService,
  ) {}

  ngOnInit(): void {
    if (this.sessionService.currentUser) {
      void this.router.navigate(['/dashboard']);
    }
  }

  login(): void {
    if (this.form.invalid || this.loading) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const payload = this.form.getRawValue();
    this.userService
      .login({
        userId: payload.userId ?? '',
        password: payload.password ?? '',
        role: (payload.role ?? 'General User') as UserRole,
        delayMs: Number(payload.delayMs ?? 0),
      })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (response) => {
          this.sessionService.updateDelay(response.delayMs);
          void this.router.navigate(['/dashboard']);
        },
        error: (error) => {
          this.errorMessage = error?.error?.message ?? 'Unable to authenticate the supplied user.';
        },
      });
  }

  fillDemoAccount(account: (typeof this.demoAccounts)[number]): void {
    this.form.patchValue({
      userId: account.userId,
      password: account.password,
      role: account.role,
    });
  }
}