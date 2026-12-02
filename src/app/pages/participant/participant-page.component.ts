import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  EVENT_CATEGORY_LABELS,
  EventCategory,
  isEventInPast,
  PopUpEvent
} from '../../models/event.model';
import { EventsService } from '../../services/events.service';
import { ParticipationService } from '../../services/participation.service';
import { EventCardComponent } from '../../shared/components/event-card/event-card.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { SiteFooterComponent } from '../../shared/components/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

type CategoryFilter = EventCategory | 'all';
type PriceFilter = 'all' | 'free' | 'paid';
type AvailabilityFilter = 'all' | 'available' | 'waitlist';

@Component({
  selector: 'app-participant-page',
  standalone: true,
  imports: [EventCardComponent, EventModalComponent, RouterLink, SiteFooterComponent, SiteHeaderComponent],
  templateUrl: './participant-page.component.html',
  styleUrl: './participant-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ParticipantPageComponent {
  readonly eventStore = inject(EventsService);
  readonly participation = inject(ParticipationService);
  readonly events = this.eventStore.events;

  readonly categoryFilter = signal<CategoryFilter>('all');
  readonly priceFilter = signal<PriceFilter>('all');
  readonly availabilityFilter = signal<AvailabilityFilter>('all');

  readonly categoryOptions: { value: CategoryFilter; label: string }[] = [
    { value: 'all', label: 'Tout voir' },
    { value: 'beaute', label: EVENT_CATEGORY_LABELS.beaute },
    { value: 'matcha', label: EVENT_CATEGORY_LABELS.matcha },
    { value: 'mode', label: EVENT_CATEGORY_LABELS.mode },
    { value: 'seconde-main', label: EVENT_CATEGORY_LABELS['seconde-main'] },
    { value: 'autre', label: EVENT_CATEGORY_LABELS.autre }
  ];

  readonly filteredEvents = computed(() => {
    const category = this.categoryFilter();
    const price = this.priceFilter();
    const availability = this.availabilityFilter();

    return this.events().filter((event) => {
      if (isEventInPast(event.dateIso)) {
        return false;
      }
      if (category !== 'all' && event.category !== category) {
        return false;
      }
      const isPaid = (event.ticketPriceCents ?? 0) > 0;
      if (price === 'free' && isPaid) {
        return false;
      }
      if (price === 'paid' && !isPaid) {
        return false;
      }
      const full = this.participation.isFull(event);
      if (availability === 'available' && full) {
        return false;
      }
      if (availability === 'waitlist' && !full) {
        return false;
      }
      return true;
    });
  });

  readonly pastEvents = computed(() =>
    this.events().filter((event) => isEventInPast(event.dateIso))
  );

  selectedEvent: PopUpEvent | null = null;

  constructor() {
    void this.eventStore.loadEvents();
    void this.participation.loadState();
  }

  openEvent(event: PopUpEvent): void {
    this.selectedEvent = event;
  }

  closeEvent(): void {
    this.selectedEvent = null;
  }
}
