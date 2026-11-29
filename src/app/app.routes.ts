import { Routes } from '@angular/router';

import { AuthPageComponent } from './pages/auth/auth-page.component';
import { MapPageComponent } from './pages/map/map-page.component';
import { HomeComponent } from './pages/home/home.component';
import { OrganizerPageComponent } from './pages/organizer/organizer-page.component';
import { ParticipantPageComponent } from './pages/participant/participant-page.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'auth', component: AuthPageComponent },
  { path: 'map', component: MapPageComponent },
  { path: 'participant', component: ParticipantPageComponent },
  { path: 'organizer', component: OrganizerPageComponent },
  { path: '**', redirectTo: '' }
];
