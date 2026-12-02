import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { isEventInPast, PopUpEvent } from '../../models/event.model';
import { AuthService } from '../../services/auth.service';
import { EventReviewsService } from '../../services/event-reviews.service';
import { EventsService } from '../../services/events.service';
import { PaymentsService } from '../../services/payments.service';
import { MyEventRegistration, ParticipationService } from '../../services/participation.service';
import { EventCardComponent } from '../../shared/components/event-card/event-card.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

@Component({
  selector: 'app-my-events',
  standalone: true,
  imports: [FormsModule, RouterLink, EventCardComponent, EventModalComponent, SiteHeaderComponent],
  templateUrl: './my-events.component.html',
  styleUrl: './my-events.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyEventsComponent {
  readonly auth = inject(AuthService);
  readonly events = inject(EventsService);
  readonly eventReviews = inject(EventReviewsService);
  private readonly payments = inject(PaymentsService);
  readonly cancellationSchemaAvailable = this.payments.cancellationSchemaAvailable;
  private readonly participation = inject(ParticipationService);
  readonly paidIds = signal<Set<string>>(new Set());
  readonly registrations = signal<MyEventRegistration[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly cancellationError = signal('');
  readonly cancellationConfirmation = signal('');
  readonly cancellingEventId = signal<string | null>(null);
  readonly selectedEvent = signal<PopUpEvent | null>(null);
  readonly reviewEventId = signal<string | null>(null);
  readonly reviewRating = signal(0);
  readonly reviewSubmitting = signal(false);
  readonly reviewError = signal('');
  readonly reviewConfirmation = signal('');
  readonly reviewStars = [1, 2, 3, 4, 5];
  reviewComment = '';
  readonly created = computed(() => this.events.events().filter(event => event.createdBy === this.auth.user()?.id && !!event.createdBy));
  readonly participating = computed(() => {
    const confirmedIds = new Set(
      this.registrations()
        .filter((registration) => registration.status === 'confirmed')
        .map((registration) => registration.eventId)
    );
    return this.events.events().filter((event) =>
      this.paidIds().has(event.id) || confirmedIds.has(event.id)
    );
  });
  readonly waitingEntries = computed(() => {
    const eventsById = new Map(this.events.events().map((event) => [event.id, event]));
    return this.registrations().flatMap((registration) => {
      if (registration.status !== 'waitlist') {
        return [];
      }
      const event = eventsById.get(registration.eventId);
      return event ? [{ event, registration }] : [];
    });
  });
  private request = 0;

  isPast(event: PopUpEvent): boolean {
    return isEventInPast(event.dateIso);
  }

  openReview(event: PopUpEvent): void {
    if (this.reviewEventId() === event.id) {
      this.reviewEventId.set(null);
      return;
    }

    this.reviewEventId.set(event.id);
    this.reviewRating.set(0);
    this.reviewComment = '';
    this.reviewError.set('');
    this.reviewConfirmation.set('');
    void this.eventReviews.checkAccess(event, this.auth.user());
  }

  async submitReview(event: PopUpEvent): Promise<void> {
    if (this.reviewSubmitting()) {
      return;
    }

    this.reviewError.set('');
    this.reviewConfirmation.set('');
    this.reviewSubmitting.set(true);
    try {
      await this.eventReviews.submitReview(
        event,
        this.auth.user(),
        this.auth.firstName(),
        this.reviewRating(),
        this.reviewComment
      );
      this.reviewComment = '';
      this.reviewConfirmation.set('Merci, ton avis a bien été publié.');
    } catch (error) {
      this.reviewError.set(
        error instanceof Error ? error.message : 'Impossible de publier ton avis pour le moment.'
      );
    } finally {
      this.reviewSubmitting.set(false);
    }
  }

  constructor() {
    effect(() => {
      const user = this.auth.user();
      this.paidIds.set(new Set());
      this.registrations.set([]);
      this.selectedEvent.set(null);
      this.error.set('');
      this.cancellationError.set('');
      this.cancellationConfirmation.set('');
      this.cancellingEventId.set(null);
      this.request++;
      if (user) void this.load(user.id);
    });
  }

  async load(userId: string): Promise<void> {
    const user = this.auth.user();
    if (!user || user.id !== userId) {
      return;
    }

    const request = ++this.request;
    this.error.set('');
    this.loading.set(true);
    try {
      const [, ids, registrations] = await Promise.all([
        this.events.loadEvents(),
        this.payments.paidEventIds(userId),
        this.participation.loadMyRegistrations(userId, user.email ?? null)
      ]);
      if (request !== this.request) return;
      if (this.events.loadError()) throw new Error(this.events.loadError()!);
      this.paidIds.set(ids);
      this.registrations.set(registrations);
    } catch (error) {
      if (request === this.request) this.error.set(error instanceof Error ? error.message : 'Impossible de charger tes événements.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  async cancelParticipation(event: PopUpEvent): Promise<void> {
    const user = this.auth.user();
    if (!user || this.cancellingEventId() || this.isPast(event)) {
      return;
    }

    const isPaid = this.paidIds().has(event.id);
    const confirmation = isPaid
      ? `Annuler ta participation à « ${event.title} » ? Ton paiement de ${this.formatPrice(event.ticketPriceCents ?? 0)} ne sera pas remboursé automatiquement. Cette annulation est définitive.`
      : `Annuler ton inscription à « ${event.title} » ?`;
    if (!globalThis.confirm(confirmation)) {
      return;
    }

    this.cancellingEventId.set(event.id);
    this.cancellationError.set('');
    this.cancellationConfirmation.set('');
    try {
      if (isPaid) {
        if (!event.paymentEventId) {
          throw new Error('Impossible de retrouver le paiement associé à cet événement.');
        }
        await this.payments.cancelPaidParticipation(event.paymentEventId);
      } else {
        await this.participation.cancelRegistration(event.id);
      }

      this.cancellationConfirmation.set(
        isPaid
          ? 'Ta participation est annulée. Ton paiement a été conservé et aucun remboursement automatique n’a été effectué.'
          : 'Ton inscription a bien été annulée.'
      );
      await this.load(user.id);
    } catch (error) {
      this.cancellationError.set(
        error instanceof Error ? error.message : 'Impossible d’annuler ta participation pour le moment.'
      );
    } finally {
      this.cancellingEventId.set(null);
    }
  }

  formatPrice(cents: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  }

  participationStatus(eventId: string): string {
    return this.registrations().some(
      (registration) => registration.eventId === eventId && registration.status === 'confirmed'
    )
      ? 'Inscription confirmée'
      : 'Participation confirmée';
  }

  rankLabel(rank: number): string {
    return `${rank}${rank === 1 ? 're' : 'e'}`;
  }

  refreshForCurrentUser(): void {
    const user = this.auth.user();
    if (user) {
      void this.load(user.id);
    }
  }

  closeEventModal(): void {
    this.selectedEvent.set(null);
    this.refreshForCurrentUser();
  }
}
