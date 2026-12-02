import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject
} from '@angular/core';

import { canRentStands, isEventInPast, PopUpEvent } from '../../../models/event.model';
import { EventReviewsService } from '../../../services/event-reviews.service';
import { ParticipationService } from '../../../services/participation.service';

@Component({
  selector: 'app-event-card',
  standalone: true,
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventCardComponent implements OnChanges {
  @Input({ required: true }) event!: PopUpEvent;
  @Output() readonly selected = new EventEmitter<PopUpEvent>();

  readonly participation = inject(ParticipationService);
  readonly eventReviews = inject(EventReviewsService);
  saved = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['event'] && this.event && isEventInPast(this.event.dateIso)) {
      void this.eventReviews.loadReviews(this.event.id);
    }
  }

  isPast(event: PopUpEvent): boolean {
    return isEventInPast(event.dateIso);
  }

  filledStars(rating: number): string {
    return '★'.repeat(Math.max(0, Math.min(5, rating)));
  }

  emptyStars(rating: number): string {
    return '☆'.repeat(5 - Math.max(0, Math.min(5, rating)));
  }

  averageFilledStars(eventId: string): string {
    const average = Number(this.eventReviews.averageRating(eventId)?.replace(',', '.') ?? 0);
    return this.filledStars(Math.round(average));
  }

  averageEmptyStars(eventId: string): string {
    const average = Number(this.eventReviews.averageRating(eventId)?.replace(',', '.') ?? 0);
    return this.emptyStars(Math.round(average));
  }

  toggleSaved(event: MouseEvent): void {
    event.stopPropagation();
    this.saved = !this.saved;
  }

  formatEntryPrice(cents: number | null | undefined): string {
    if (!cents || cents <= 0) {
      return 'Entrée gratuite';
    }
    const formatted = new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2
    }).format(cents / 100);
    return `Entrée : ${formatted}`;
  }

  lowestStandPrice(event: PopUpEvent): number | null {
    if (!canRentStands(event) || !event.standOptions?.length) {
      return null;
    }
    return Math.min(...event.standOptions.map((s) => s.price));
  }
}
