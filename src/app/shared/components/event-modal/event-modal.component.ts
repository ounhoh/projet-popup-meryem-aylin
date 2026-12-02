import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { canRentStands as eventCanRentStands, isEventInPast, PopUpEvent, StandOption } from '../../../models/event.model';
import { AuthService } from '../../../services/auth.service';
import { EventReviewsService } from '../../../services/event-reviews.service';
import { ParticipationService } from '../../../services/participation.service';
import { PaymentsService } from '../../../services/payments.service';
import { SupabaseService } from '../../../services/supabase.service';

@Component({
  selector: 'app-event-modal',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './event-modal.component.html',
  styleUrl: './event-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventModalComponent {
  private readonly selectedEvent = signal<PopUpEvent | null>(null);
  @Input() set event(value: PopUpEvent | null) {
    if (value !== this.selectedEvent()) {
      this.errorMessage.set('');
      this.confirmationMessage.set('');
      this.standErrorMessage.set('');
      this.standConfirmationMessage.set('');
      this.selectedStand.set(null);
      this.paymentStatus.set('loading');
      this.reviewRating.set(5);
      this.reviewComment = '';
      this.reviewErrorMessage.set('');
      this.reviewConfirmationMessage.set('');
      this.prefillContactFields();
    }
    this.selectedEvent.set(value);
  }
  get event(): PopUpEvent | null {
    return this.selectedEvent();
  }
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly registrationUpdated = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  readonly participation = inject(ParticipationService);
  readonly paying = signal(false);
  readonly submittingParticipation = signal(false);
  readonly submittingStand = signal(false);
  readonly errorMessage = signal('');
  readonly confirmationMessage = signal('');
  readonly standErrorMessage = signal('');
  readonly standConfirmationMessage = signal('');
  readonly reviewSubmitting = signal(false);
  readonly reviewRating = signal(5);
  readonly reviewErrorMessage = signal('');
  readonly reviewConfirmationMessage = signal('');
  readonly selectedStand = signal<StandOption | null>(null);
  readonly paymentStatus = signal<'loading' | 'paid' | 'cancelled' | 'unpaid' | 'error'>('loading');
  readonly ratingOptions = [1, 2, 3, 4, 5];

  participantName = '';
  participantEmail = '';
  standRenterName = '';
  standRenterEmail = '';
  reviewComment = '';

  private paymentCheck = 0;
  private readonly client = inject(SupabaseService).client;
  private readonly payments = inject(PaymentsService);
  readonly eventReviews = inject(EventReviewsService);

  constructor() {
    void this.participation.loadState();

    effect(() => {
      const event = this.selectedEvent();
      const user = this.auth.user();
      this.prefillContactFields();
      this.paymentCheck++;
      if (event) {
        void this.eventReviews.loadReviews(event.id);
        void this.eventReviews.checkAccess(event, user);
      }
      if (event?.paymentEventId && user && event.ticketPriceCents && event.ticketPriceCents > 0) {
        void this.checkPayment(user.id, event.paymentEventId);
      }
    });
  }

  private prefillContactFields(): void {
    const user = this.auth.user();
    if (!user) {
      return;
    }
    const name = this.auth.firstName() || '';
    const email = user.email || '';
    if (!this.participantName) this.participantName = name;
    if (!this.participantEmail) this.participantEmail = email;
    if (!this.standRenterName) this.standRenterName = name;
    if (!this.standRenterEmail) this.standRenterEmail = email;
  }

  async checkPayment(userId: string, eventId?: string): Promise<void> {
    if (!eventId || this.event?.paymentEventId !== eventId) {
      return;
    }

    const check = ++this.paymentCheck;
    this.errorMessage.set('');
    this.paymentStatus.set('loading');
    try {
      const status = await this.payments.participationStatus(userId, eventId);
      if (check === this.paymentCheck && this.auth.user()?.id === userId && this.event?.paymentEventId === eventId) {
        this.paymentStatus.set(status);
      }
    } catch (error) {
      if (check === this.paymentCheck && this.auth.user()?.id === userId && this.event?.paymentEventId === eventId) {
        this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de vérifier ta participation.');
        this.paymentStatus.set('error');
      }
    }
  }

  formatPrice(cents: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  }

  stars(rating: number): string {
    return '★'.repeat(Math.max(0, Math.min(5, rating)));
  }

  emptyStars(rating: number): string {
    return '☆'.repeat(5 - Math.max(0, Math.min(5, rating)));
  }

  averageFilledStars(eventId: string): string {
    const average = Number(this.eventReviews.averageRating(eventId)?.replace(',', '.') ?? 0);
    return this.stars(Math.round(average));
  }

  averageEmptyStars(eventId: string): string {
    const average = Number(this.eventReviews.averageRating(eventId)?.replace(',', '.') ?? 0);
    return this.emptyStars(Math.round(average));
  }

  isPast(event: PopUpEvent): boolean {
    return isEventInPast(event.dateIso);
  }

  canRentStands(event: PopUpEvent): boolean {
    return !this.isPast(event) && eventCanRentStands(event) && !!event.standOptions?.length;
  }

  async submitReview(event: PopUpEvent): Promise<void> {
    if (this.reviewSubmitting()) {
      return;
    }

    this.reviewErrorMessage.set('');
    this.reviewConfirmationMessage.set('');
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
      this.reviewConfirmationMessage.set('Merci, ton avis a bien été publié.');
    } catch (error) {
      this.reviewErrorMessage.set(
        error instanceof Error ? error.message : 'Impossible d’enregistrer ton avis.'
      );
    } finally {
      this.reviewSubmitting.set(false);
    }
  }

  async registerFree(event: PopUpEvent): Promise<void> {
    if (this.submittingParticipation() || this.participation.isFull(event)) {
      return;
    }
    this.errorMessage.set('');
    this.confirmationMessage.set('');
    this.submittingParticipation.set(true);
    try {
      await this.participation.registerForEvent(event, this.participantName, this.participantEmail);
      this.confirmationMessage.set(`Inscription confirmée pour « ${event.title} » ! Ta place est réservée.`);
      this.registrationUpdated.emit();
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de finaliser ton inscription.');
    } finally {
      this.submittingParticipation.set(false);
    }
  }

  async joinWaitlist(event: PopUpEvent): Promise<void> {
    if (this.submittingParticipation()) {
      return;
    }
    this.errorMessage.set('');
    this.confirmationMessage.set('');
    this.submittingParticipation.set(true);
    try {
      await this.participation.joinWaitlist(event, this.participantName, this.participantEmail);
      this.confirmationMessage.set(`Tu es bien sur la liste d’attente pour « ${event.title} ».`);
      this.registrationUpdated.emit();
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de rejoindre la liste d’attente.');
    } finally {
      this.submittingParticipation.set(false);
    }
  }

  chooseStand(event: PopUpEvent, stand: StandOption): void {
    if (this.participation.getStandAvailable(event.id, stand) <= 0) {
      return;
    }
    this.standErrorMessage.set('');
    this.standConfirmationMessage.set('');
    this.selectedStand.set(stand);
  }

  cancelStandSelection(): void {
    this.selectedStand.set(null);
    this.standErrorMessage.set('');
  }

  async confirmStandReservation(event: PopUpEvent): Promise<void> {
    const stand = this.selectedStand();
    if (!stand || this.submittingStand()) {
      return;
    }
    this.standErrorMessage.set('');
    this.standConfirmationMessage.set('');
    this.submittingStand.set(true);
    try {
      await this.participation.reserveStand(
        event,
        stand,
        this.standRenterName,
        this.standRenterEmail
      );
      this.standConfirmationMessage.set(
        `Stand « ${stand.label} » (${stand.size}, ${stand.price} €) réservé pour ${this.standRenterName.trim()} !`
      );
      this.selectedStand.set(null);
    } catch (error) {
      this.standErrorMessage.set(error instanceof Error ? error.message : 'Impossible de réserver ce stand.');
    } finally {
      this.submittingStand.set(false);
    }
  }

  async pay(event: PopUpEvent): Promise<void> {
    if (
      this.paying() ||
      this.paymentStatus() !== 'unpaid' ||
      !event.paymentEventId ||
      this.participation.isFull(event) ||
      !event.ticketPriceCents ||
      event.ticketPriceCents <= 0
    ) {
      return;
    }
    this.errorMessage.set('');
    this.paying.set(true);
    try {
      const { data, error } = await this.client.functions.invoke<{ url: string }>('checkout', {
        body: { eventId: event.paymentEventId }
      });
      if (error || !data?.url) {
        const user = this.auth.user();
        if (user) await this.checkPayment(user.id, event.paymentEventId);
        throw new Error('Impossible de démarrer le paiement. Vérifie ta participation ou réessaie.');
      }
      const url = new URL(data.url);
      if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') {
        throw new Error('Adresse de paiement invalide.');
      }
      window.location.assign(url.href);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de démarrer le paiement.');
      this.paying.set(false);
    }
  }

  closeFromBackdrop(target: EventTarget | null, currentTarget: EventTarget | null): void {
    if (target === currentTarget) {
      this.closed.emit();
    }
  }
}
