import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';

import { PopUpEvent } from '../../../models/event.model';
import { ParticipationService } from '../../../services/participation.service';

@Component({
  selector: 'app-event-card',
  standalone: true,
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventCardComponent {
  @Input({ required: true }) event!: PopUpEvent;
  @Output() readonly selected = new EventEmitter<PopUpEvent>();

  readonly participation = inject(ParticipationService);
  saved = false;

  toggleSaved(event: MouseEvent): void {
    event.stopPropagation();
    this.saved = !this.saved;
  }

  formatEntryPrice(cents: number | null | undefined): string {
    if (cents == null) return 'Prix non renseigné';
    if (cents <= 0) {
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
    if (!event.standOptions?.length) {
      return null;
    }
    return Math.min(...event.standOptions.map((s) => s.price));
  }

  averageRating(event: PopUpEvent): string | null {
    if (!event.reviews?.length) {
      return null;
    }
    const sum = event.reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / event.reviews.length).toFixed(1).replace('.', ',');
  }
}
