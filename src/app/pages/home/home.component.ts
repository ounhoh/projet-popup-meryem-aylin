import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { PopUpEvent } from '../../models/event.model';
import { EventsService } from '../../services/events.service';
import { AccountModalComponent } from '../../shared/components/account-modal/account-modal.component';
import { EventExplorerComponent } from '../../shared/components/event-explorer/event-explorer.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { ExperienceSectionComponent } from '../../shared/components/experience-section/experience-section.component';
import { HeroSectionComponent } from '../../shared/components/hero-section/hero-section.component';
import { NewsletterComponent } from '../../shared/components/newsletter/newsletter.component';
import { OrganizerCtaComponent } from '../../shared/components/organizer-cta/organizer-cta.component';
import { SiteFooterComponent } from '../../shared/components/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    AccountModalComponent,
    EventExplorerComponent,
    EventModalComponent,
    ExperienceSectionComponent,
    HeroSectionComponent,
    NewsletterComponent,
    OrganizerCtaComponent,
    SiteFooterComponent,
    SiteHeaderComponent
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeComponent {
  private readonly router = inject(Router);
  readonly eventStore = inject(EventsService);

  readonly events = this.eventStore.events;
  selectedEvent: PopUpEvent | null = null;
  organizerModalOpen = false;

  constructor() {
    void this.eventStore.loadEvents();
  }

  openEvent(event: PopUpEvent): void {
    this.selectedEvent = event;
  }

  closeEvent(): void {
    this.selectedEvent = null;
  }

  openAccount(): void {
    void this.router.navigateByUrl('/auth');
  }

  openOrganizer(): void {
    this.organizerModalOpen = true;
  }

  closeOrganizer(): void {
    this.organizerModalOpen = false;
  }
}
