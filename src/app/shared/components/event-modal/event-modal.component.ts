import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { PopUpEvent, StandOption } from '../../../models/event.model';
import { AuthService } from '../../../services/auth.service';
import { ParticipationService } from '../../../services/participation.service';
import { PaymentsService } from '../../../services/payments.service';
import { SellerSpacesService } from '../../../services/seller-spaces.service';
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
      this.sellerStatus.set('loading');
      this.prefillContactFields();
    }
    this.selectedEvent.set(value);
  }
  get event(): PopUpEvent | null {
    return this.selectedEvent();
  }
  @Output() readonly closed = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  readonly participation = inject(ParticipationService);
  readonly paying = signal(false);
  readonly submittingParticipation = signal(false);
  readonly submittingStand = signal(false);
  readonly errorMessage = signal('');
  readonly confirmationMessage = signal('');
  readonly standErrorMessage = signal('');
  readonly standConfirmationMessage = signal('');
  readonly selectedStand = signal<StandOption | null>(null);
  readonly paymentStatus = signal<'loading' | 'paid' | 'unpaid' | 'error'>('loading');
  readonly sellerStatus = signal<'loading' | 'pending' | 'paid' | 'available' | 'error'>('loading');
  readonly sellerAvailable = signal(0);

  participantName = '';
  participantEmail = '';
  exhibitorName = '';
  exhibitorEmail = '';
  exhibitorBrand = '';

  private paymentCheck = 0;
  private sellerCheck = 0;
  private lastUserId: string | null | undefined;
  private readonly client = inject(SupabaseService).client;
  private readonly payments = inject(PaymentsService);
  private readonly sellerSpaces = inject(SellerSpacesService);

  constructor() {
    void this.participation.loadState();

    effect(() => {
      const event = this.selectedEvent();
      const user = this.auth.user();
      if ((user?.id ?? null) !== this.lastUserId) {
        this.lastUserId = user?.id ?? null;
        this.participantName = '';
        this.participantEmail = '';
        this.exhibitorName = '';
        this.exhibitorEmail = '';
        this.exhibitorBrand = '';
      }
      this.prefillContactFields();
      this.paymentCheck++;
      this.sellerCheck++;
      if (event?.createdBy && event.sellerSpaceCount) {
        void this.checkSeller(event.id, user?.id ?? null);
      }
      if (event?.createdBy && user && event.ticketPriceCents && event.ticketPriceCents > 0) {
        void this.checkPayment(user.id, event.id);
      }
    });
  }

  async checkSeller(eventId: string, userId: string | null): Promise<void> {
    const check = ++this.sellerCheck;
    this.sellerStatus.set('loading');
    try {
      const state = await this.sellerSpaces.status(eventId, userId);
      if (check !== this.sellerCheck || this.event?.id !== eventId || (this.auth.user()?.id ?? null) !== userId) return;
      this.sellerAvailable.set(state.available);
      this.sellerStatus.set(state.status === 'paid' || state.status === 'pending' ? state.status : 'available');
    } catch (error) {
      if (check !== this.sellerCheck || this.event?.id !== eventId || (this.auth.user()?.id ?? null) !== userId) return;
      this.standErrorMessage.set(error instanceof Error ? error.message : 'Impossible de vérifier les stands.');
      this.sellerStatus.set('error');
    }
  }

  async rentSpace(event: PopUpEvent): Promise<void> {
    if (this.paying() || !this.auth.user() || !event.createdBy || !event.sellerSpaceCount ||
        (this.sellerStatus() !== 'available' && this.sellerStatus() !== 'pending')) return;
    this.paying.set(true);
    this.standErrorMessage.set('');
    try {
      const { data, error } = await this.client.functions.invoke<{ url: string }>('seller-checkout', {
        body: { eventId: event.id }
      });
      if (error instanceof FunctionsHttpError) {
        const details: unknown = await error.context.json();
        if (typeof details === 'object' && details !== null && 'error' in details && typeof details.error === 'string') {
          throw new Error(details.error);
        }
      }
      if (error || !data?.url) throw new Error('Impossible de démarrer la location. Actualise les disponibilités et réessaie.');
      const url = new URL(data.url);
      if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') throw new Error('Adresse de paiement invalide.');
      window.location.assign(url.href);
    } catch (error) {
      this.standErrorMessage.set(error instanceof Error ? error.message : 'Impossible de louer ce stand.');
      this.paying.set(false);
    }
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
    if (!this.exhibitorName) this.exhibitorName = name;
    if (!this.exhibitorEmail) this.exhibitorEmail = email;
  }

  async checkPayment(userId: string, eventId: string): Promise<void> {
    const check = ++this.paymentCheck;
    this.errorMessage.set('');
    this.paymentStatus.set('loading');
    try {
      const paid = await this.payments.hasPaid(userId, eventId);
      if (check === this.paymentCheck && this.auth.user()?.id === userId && this.event?.id === eventId) {
        this.paymentStatus.set(paid ? 'paid' : 'unpaid');
      }
    } catch (error) {
      if (check === this.paymentCheck && this.auth.user()?.id === userId && this.event?.id === eventId) {
        this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de vérifier ta participation.');
        this.paymentStatus.set('error');
      }
    }
  }

  formatPrice(cents: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  }

  averageRating(event: PopUpEvent): string | null {
    if (!event.reviews?.length) {
      return null;
    }
    const sum = event.reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / event.reviews.length).toFixed(1).replace('.', ',');
  }

  stars(rating: number): string {
    return '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
  }

  async registerFree(event: PopUpEvent): Promise<void> {
    if (event.ticketPriceCents !== 0 || this.submittingParticipation() || (event.capacity && this.participation.isFull(event))) {
      return;
    }
    this.errorMessage.set('');
    this.confirmationMessage.set('');
    this.submittingParticipation.set(true);
    try {
      await this.participation.registerForEvent(event, this.participantName, this.participantEmail);
      this.confirmationMessage.set(`Inscription confirmée pour « ${event.title} » ! Ta place est réservée.`);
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
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de rejoindre la liste d’attente.');
    } finally {
      this.submittingParticipation.set(false);
    }
  }

  chooseStand(event: PopUpEvent, stand: StandOption): void {
    if (!event.createdBy || this.participation.getStandAvailable(event.id, stand) <= 0) {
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
    if (!event.createdBy || !stand || this.submittingStand()) {
      return;
    }
    this.standErrorMessage.set('');
    this.standConfirmationMessage.set('');
    this.submittingStand.set(true);
    try {
      await this.participation.reserveStand(
        event,
        stand,
        this.exhibitorName,
        this.exhibitorEmail,
        this.exhibitorBrand
      );
      this.standConfirmationMessage.set(
        `Stand « ${stand.label} » (${stand.size}, ${stand.price} €) réservé pour ${this.exhibitorBrand.trim()} !`
      );
      this.selectedStand.set(null);
      this.exhibitorBrand = '';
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
      !event.createdBy ||
      !event.ticketPriceCents ||
      event.ticketPriceCents <= 0
    ) {
      return;
    }
    this.errorMessage.set('');
    this.paying.set(true);
    try {
      const { data, error } = await this.client.functions.invoke<{ url: string }>('checkout', {
        body: { eventId: event.id }
      });
      if (error || !data?.url) {
        const user = this.auth.user();
        if (user) await this.checkPayment(user.id, event.id);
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
