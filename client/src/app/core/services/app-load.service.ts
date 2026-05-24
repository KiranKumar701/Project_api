import { Injectable } from '@angular/core';
import { SessionService } from './session.service';

@Injectable({
  providedIn: 'root',
})
export class AppLoadService {
  constructor(private readonly sessionService: SessionService) {}

  initialize(): Promise<void> {
    this.sessionService.restore();
    return Promise.resolve();
  }
}