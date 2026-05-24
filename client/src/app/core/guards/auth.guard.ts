import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { UserRole } from '../models/user.models';
import { SessionService } from '../services/session.service';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  constructor(
    private readonly router: Router,
    private readonly sessionService: SessionService,
  ) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    const user = this.sessionService.currentUser;
    if (!user) {
      return this.router.createUrlTree(['/login'], {
        queryParams: { redirect: state.url },
      });
    }

    const allowedRoles = route.data['roles'] as UserRole[] | undefined;
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return this.router.createUrlTree(['/dashboard']);
    }

    return true;
  }
}