import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { UserAccount, UserRole, UserStatus } from '../core/models/user.models';
import { SessionService } from '../core/services/session.service';
import { UserService } from '../core/services/user.service';

@Component({
  selector: 'app-admin-users',
  templateUrl: './admin-users.component.html',
  styleUrl: './admin-users.component.scss',
})
export class AdminUsersComponent implements OnInit {
  readonly displayedColumns = ['userId', 'fullName', 'role', 'department', 'status', 'lastLoginAt', 'actions'];
  readonly roles: UserRole[] = ['General User', 'Admin'];
  readonly statuses: UserStatus[] = ['Active', 'Inactive'];

  readonly form = this.formBuilder.group({
    userId: ['', [Validators.required, Validators.minLength(3)]],
    password: [''],
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    department: ['', [Validators.required]],
    role: ['General User' as UserRole, Validators.required],
    status: ['Active' as UserStatus, Validators.required],
  });

  users: UserAccount[] = [];
  loading = false;
  errorMessage = '';
  selectedUserId: string | null = null;

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly sessionService: SessionService,
    private readonly userService: UserService,
  ) {}

  ngOnInit(): void {
    this.reloadUsers();
  }

  reloadUsers(): void {
    this.loading = true;
    this.errorMessage = '';

    this.userService
      .getAdminUsers(this.sessionService.currentDelayMs)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (users) => {
          this.users = users;
        },
        error: (error) => {
          this.errorMessage = error?.error?.message ?? 'Unable to load users from the API.';
        },
      });
  }

  selectUser(user: UserAccount): void {
    this.selectedUserId = user.userId;
    this.form.patchValue({
      userId: user.userId,
      password: '',
      fullName: user.fullName,
      email: user.email,
      department: user.department,
      role: user.role,
      status: user.status,
    });
  }

  resetForm(): void {
    this.selectedUserId = null;
    this.form.reset({
      userId: '',
      password: '',
      fullName: '',
      email: '',
      department: '',
      role: 'General User',
      status: 'Active',
    });
  }

  saveUser(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      userId: raw.userId ?? '',
      password: raw.password ?? '',
      fullName: raw.fullName ?? '',
      email: raw.email ?? '',
      department: raw.department ?? '',
      role: (raw.role ?? 'General User') as UserRole,
      status: (raw.status ?? 'Active') as UserStatus,
    };

    if (!this.selectedUserId && !payload.password) {
      this.errorMessage = 'Password is required when creating a new user.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const request$ = this.selectedUserId
      ? this.userService.updateUser(this.selectedUserId, payload)
      : this.userService.createUser(payload as never);

    request$
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: () => {
          this.resetForm();
          this.reloadUsers();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message ?? 'Unable to save the user record.';
        },
      });
  }

  deleteUser(user: UserAccount): void {
    this.loading = true;
    this.errorMessage = '';

    this.userService
      .deleteUser(user.userId)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: () => {
          if (this.selectedUserId === user.userId) {
            this.resetForm();
          }
          this.reloadUsers();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message ?? 'Unable to delete the user.';
        },
      });
  }
}