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
    description: ''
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

    if (!title || !organizerName || !category || !city || !location || !date || !time || !description) {
      this.errorMessage.set('Complète tous les champs obligatoires avant de publier.');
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
        description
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
