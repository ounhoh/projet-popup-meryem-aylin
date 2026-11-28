import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { POP_UP_EVENTS } from '../../data/events.data';
import { PopUpEvent } from '../../models/event.model';
import { EventExplorerComponent } from '../../shared/components/event-explorer/event-explorer.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { HeroSectionComponent } from '../../shared/components/hero-section/hero-section.component';
import { NewsletterComponent } from '../../shared/components/newsletter/newsletter.component';
import { SiteFooterComponent } from '../../shared/components/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    EventExplorerComponent,
    EventModalComponent,
    HeroSectionComponent,
    NewsletterComponent,
    SiteFooterComponent,
    SiteHeaderComponent
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeComponent {
  private readonly router = inject(Router);

  readonly events = POP_UP_EVENTS;
  selectedEvent: PopUpEvent | null = null;

  openEvent(event: PopUpEvent): void {
    this.selectedEvent = event;
  }

  closeEvent(): void {
    this.selectedEvent = null;
  }

  openAccount(): void {
    void this.router.navigateByUrl('/auth');
  }

}
