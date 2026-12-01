import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, inject, OnDestroy } from '@angular/core';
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
export class HomeComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly previousScrollRestoration = this.browserWindow?.history.scrollRestoration ?? 'auto';
  readonly eventStore = inject(EventsService);

  readonly events = this.eventStore.events;
  selectedEvent: PopUpEvent | null = null;
  organizerModalOpen = false;

  constructor() {
    if (this.browserWindow) {
      this.browserWindow.history.scrollRestoration = 'manual';
      afterNextRender(() => this.browserWindow?.scrollTo(0, 0));
    }

    void this.eventStore.loadEvents();
  }

  openEvent(event: PopUpEvent): void {
    this.selectedEvent = event;
  }

  openFeaturedEvent(): void {
    const event = this.events().find(({ id }) => id === 'curly-mood-paris');
    if (event) {
      this.openEvent(event);
    }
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

  ngOnDestroy(): void {
    if (this.browserWindow) {
      this.browserWindow.history.scrollRestoration = this.previousScrollRestoration;
    }
  }
}
