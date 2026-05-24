import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  AuthSession,
  DashboardProfile,
  DashboardRecord,
  LoginRequest,
  UserAccount,
  UserRole,
} from '../models/user.models';
import { SessionService } from './session.service';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  constructor(
    private readonly http: HttpClient,
    private readonly sessionService: SessionService,
  ) {}

  login(payload: LoginRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>('/api/auth/login', payload).pipe(
      tap((response) => {
        this.sessionService.setSession(response.user, payload.delayMs);
      }),
    );
  }

  getProfile(userId: string, delayMs: number): Observable<DashboardProfile> {
    return this.http.get<DashboardProfile>(`/api/users/${encodeURIComponent(userId)}/profile`, {
      params: this.params({ delayMs }),
    });
  }

  getRecords(userId: string, role: UserRole, delayMs: number): Observable<DashboardRecord[]> {
    return this.http.get<DashboardRecord[]>('/api/records', {
      params: this.params({ userId, role, delayMs }),
    });
  }

  getAdminUsers(delayMs: number): Observable<UserAccount[]> {
    return this.http.get<UserAccount[]>('/api/admin/users', {
      params: this.params({ delayMs }),
    });
  }

  createUser(user: Partial<UserAccount> & { password: string; userId: string; role: UserRole }): Observable<UserAccount> {
    return this.http.post<UserAccount>('/api/admin/users', user);
  }

  updateUser(userId: string, user: Partial<UserAccount>): Observable<UserAccount> {
    return this.http.patch<UserAccount>(`/api/admin/users/${encodeURIComponent(userId)}`, user);
  }

  deleteUser(userId: string): Observable<void> {
    return this.http.delete<void>(`/api/admin/users/${encodeURIComponent(userId)}`);
  }

  private params(values: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(values).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}