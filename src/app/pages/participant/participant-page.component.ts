import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { POP_UP_EVENTS } from '../../data/events.data';
import { PopUpEvent } from '../../models/event.model';
import { EventCardComponent } from '../../shared/components/event-card/event-card.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { SiteFooterComponent } from '../../shared/components/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

@Component({
  selector: 'app-participant-page',
  standalone: true,
  imports: [EventCardComponent, EventModalComponent, RouterLink, SiteFooterComponent, SiteHeaderComponent],
  templateUrl: './participant-page.component.html',
  styleUrl: './participant-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ParticipantPageComponent {
  readonly events = POP_UP_EVENTS;
  selectedEvent: PopUpEvent | null = null;


  openEvent(event: PopUpEvent): void { this.selectedEvent = event; }
  closeEvent(): void { this.selectedEvent = null; }
}
