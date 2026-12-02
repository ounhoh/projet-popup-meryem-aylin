import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  EVENT_CITIES,
  EventCategory,
  EventCity,
  EventCoordinates,
  supportsStandRentalCategory
} from '../../models/event.model';
import { AuthService } from '../../services/auth.service';
import { EventsService } from '../../services/events.service';
import { LocationPickerComponent } from '../../shared/components/location-picker/location-picker.component';

interface OrganizerEventDraft {
  title: string;
  organizerName: string;
  category: EventCategory | '';
  city: EventCity | '';
  location: string;
  coordinates: EventCoordinates | null;
  standRentalEnabled: boolean;
  date: string;
  time: string;
  description: string;
  ticketPrice: number | null;
}

@Component({
  selector: 'app-organizer-page',
  standalone: true,
  imports: [FormsModule, LocationPickerComponent, RouterLink],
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
    coordinates: null,
    standRentalEnabled: false,
    date: '',
    time: '',
    description: '',
    ticketPrice: null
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
    const coordinates = this.draft.coordinates;
    const date = this.draft.date;
    const time = this.draft.time.trim();
    const description = this.draft.description.trim();
    const price = this.draft.ticketPrice;
    const cents = price === null ? NaN : Math.round(price * 100);

    if (!title || !organizerName || !category || !city || !location || !coordinates || !date || !time || !description) {
      this.errorMessage.set('Complète tous les champs obligatoires avant de publier.');
      return;
    }
    if (date < '2026-12-05') {
      this.errorMessage.set('La date de l’événement doit être à partir du 5 décembre 2026.');
      return;
    }
    if (price === null || !Number.isFinite(price) || Math.abs(price * 100 - cents) > 0.000001 ||
        (cents !== 0 && (cents < 50 || cents > 1000))) {
      this.errorMessage.set('Le prix d’entrée doit être de 0 € (gratuit) ou compris entre 0,50 € et 10,00 € maximum.');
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
        coordinates,
        standRentalEnabled: this.draft.standRentalEnabled && supportsStandRentalCategory(category),
        date,
        time,
        description,
        ticketPriceCents: cents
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

  onCityChanged(city: EventCity | ''): void {
    this.draft.city = city;
    this.draft.coordinates = null;
  }

  onCategoryChanged(category: EventCategory | ''): void {
    this.draft.category = category;
    if (!category || !supportsStandRentalCategory(category)) {
      this.draft.standRentalEnabled = false;
    }
  }

  canOfferStands(): boolean {
    return !!this.draft.category && supportsStandRentalCategory(this.draft.category);
  }
}
