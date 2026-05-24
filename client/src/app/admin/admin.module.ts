import { NgModule } from '@angular/core';
import { AdminRoutingModule } from './admin-routing.module';
import { AdminUsersComponent } from './admin-users.component';
import { SharedModule } from '../shared/shared.module';

@NgModule({
  declarations: [AdminUsersComponent],
  imports: [SharedModule, AdminRoutingModule],
})
export class AdminModule {}