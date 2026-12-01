import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { EVENT_CITIES, EventCategory, EventCity } from '../../models/event.model';
import { AuthService } from '../../services/auth.service';
import { EventsService } from '../../services/events.service';

interface OrganizerEventDraft {
  title: string;
  organizerName: string;
  category: EventCategory | '';
  city: EventCity | '';
  location: string;
  date: string;
  time: string;
  description: string;
  ticketPrice: number | null;
  offersSellerSpaces: boolean;
  sellerSpaceCount: number | null;
}

@Component({
  selector: 'app-organizer-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './organizer-page.component.html',
  styleUrl: './organizer-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrganizerPageComponent {
  readonly auth = inject(AuthService);
  readonly cities = EVENT_CITIES;

  readonly draft: OrganizerEventDraft = {
    title: '',
    organizerName: '',
    category: '',
    city: '',
    location: '',
    date: '',
    time: '',
    description: '',
    ticketPrice: null,
    offersSellerSpaces: false,
    sellerSpaceCount: null
  };

  readonly created = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  private readonly eventsService = inject(EventsService);

  async createEvent(form: NgForm): Promise<void> {
    this.errorMessage.set('');
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    const title = this.draft.title.trim();
    const organizerName = this.draft.organizerName.trim();
    const category = this.draft.category;
    const city = this.draft.city;
    const location = this.draft.location.trim();
    const date = this.draft.date;
    const time = this.draft.time.trim();
    const description = this.draft.description.trim();
    const price = this.draft.ticketPrice;
    const cents = price === null ? NaN : Math.round(price * 100);

    if (!title || !organizerName || !category || !city || !location || !date || !time || !description) {
      this.errorMessage.set('Complète tous les champs obligatoires avant de publier.');
      return;
    }
    if (price === null || !Number.isFinite(price) || Math.abs(price * 100 - cents) > 0.000001 ||
        (cents !== 0 && (cents < 50 || cents > 99999999))) {
      this.errorMessage.set('Le prix doit être de 0 € ou compris entre 0,50 € et 999 999,99 €, avec deux décimales maximum.');
      return;
    }
    const spaces = category === 'seconde-main' && this.draft.offersSellerSpaces ? this.draft.sellerSpaceCount : 0;
    if (spaces === null || !Number.isInteger(spaces) || spaces < 0 || spaces > 10000 ||
        (this.draft.offersSellerSpaces && category === 'seconde-main' && spaces === 0)) {
      this.errorMessage.set('Indique un nombre entier de stands entre 1 et 10 000.');
      return;
    }

    this.saving.set(true);
    try {
      await this.eventsService.createEvent({
        title,
        organizerName,
        category,
        city,
        location,
        date,
        time,
        description,
        ticketPriceCents: cents,
        sellerSpaceCount: spaces
      });
      this.created.set(true);
    } catch (error) {
      this.errorMessage.set(error instanceof Error
        ? error.message
        : 'Une erreur inattendue a empêché la publication de l’événement.');
    } finally {
      this.saving.set(false);
    }
  }
}
