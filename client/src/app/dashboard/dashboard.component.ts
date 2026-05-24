import { Component, OnInit } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { DashboardProfile, DashboardRecord, UserAccount } from '../core/models/user.models';
import { SessionService } from '../core/services/session.service';
import { UserService } from '../core/services/user.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  readonly displayedColumns = ['recordCode', 'title', 'accessLevel', 'status', 'updatedAt'];
  readonly delayControl = new FormControl(this.sessionService.currentDelayMs, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(0), Validators.max(10000)],
  });

  profile: DashboardProfile | null = null;
  records: DashboardRecord[] = [];
  currentUser: UserAccount | null = this.sessionService.currentUser;
  loading = false;
  errorMessage = '';
  lastLoadedAt: Date | null = null;

  constructor(
    private readonly router: Router,
    private readonly sessionService: SessionService,
    private readonly userService: UserService,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    const user = this.sessionService.currentUser;
    if (!user) {
      void this.router.navigate(['/login']);
      return;
    }

    const delayMs = this.delayControl.value;
    this.loading = true;
    this.errorMessage = '';
    this.sessionService.updateDelay(delayMs);

    forkJoin({
      profile: this.userService.getProfile(user.userId, delayMs),
      records: this.userService.getRecords(user.userId, user.role, delayMs),
    })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (response) => {
          this.profile = response.profile;
          this.records = response.records;
          this.currentUser = response.profile.user;
          this.lastLoadedAt = new Date();
        },
        error: (error) => {
          this.errorMessage = error?.error?.message ?? 'The dashboard data could not be loaded.';
        },
      });
  }

  logout(): void {
    this.sessionService.clear();
    void this.router.navigate(['/login']);
  }

  goToAdmin(): void {
    void this.router.navigate(['/admin']);
  }
}