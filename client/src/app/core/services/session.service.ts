import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { UserAccount } from '../models/user.models';

interface SessionPayload {
  user: UserAccount;
  delayMs: number;
}

const STORAGE_KEY = 'mploychek-session';

@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly userSubject = new BehaviorSubject<UserAccount | null>(null);
  private readonly delaySubject = new BehaviorSubject<number>(1200);

  readonly user$ = this.userSubject.asObservable();
  readonly delayMs$ = this.delaySubject.asObservable();

  get currentUser(): UserAccount | null {
    return this.userSubject.value;
  }

  get currentDelayMs(): number {
    return this.delaySubject.value;
  }

  restore(): void {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return;
    }

    try {
      const payload = JSON.parse(stored) as SessionPayload;
      this.userSubject.next(payload.user);
      this.delaySubject.next(payload.delayMs ?? 1200);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  setSession(user: UserAccount, delayMs: number): void {
    this.userSubject.next(user);
    this.delaySubject.next(delayMs);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, delayMs }));
  }

  updateDelay(delayMs: number): void {
    this.delaySubject.next(delayMs);
    if (this.currentUser) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: this.currentUser, delayMs }));
    }
  }

  clear(): void {
    this.userSubject.next(null);
    this.delaySubject.next(1200);
    localStorage.removeItem(STORAGE_KEY);
  }
}