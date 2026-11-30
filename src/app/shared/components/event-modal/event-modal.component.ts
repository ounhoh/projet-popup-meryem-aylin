import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PopUpEvent } from '../../../models/event.model';
import { AuthService } from '../../../services/auth.service';
import { SupabaseService } from '../../../services/supabase.service';
import { PaymentsService } from '../../../services/payments.service';

@Component({
  selector: 'app-event-modal',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './event-modal.component.html',
  styleUrl: './event-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventModalComponent {
  private readonly selectedEvent = signal<PopUpEvent | null>(null);
  @Input() set event(value: PopUpEvent | null) {
    if (value !== this.selectedEvent()) {
      this.errorMessage.set('');
      this.paymentStatus.set('loading');
    }
    this.selectedEvent.set(value);
  }
  get event(): PopUpEvent | null {
    return this.selectedEvent();
  }
  @Output() readonly closed = new EventEmitter<void>();
  readonly auth = inject(AuthService);
  readonly paying = signal(false);
  readonly errorMessage = signal('');
  readonly paymentStatus = signal<'loading' | 'paid' | 'unpaid' | 'error'>('loading');
  private paymentCheck = 0;
  private readonly client = inject(SupabaseService).client;
  private readonly payments = inject(PaymentsService);

  constructor() {
    effect(() => {
      const event = this.selectedEvent();
      const user = this.auth.user();
      this.paymentCheck++;
      if (event && user && event.ticketPriceCents && event.ticketPriceCents > 0) {
        void this.checkPayment(user.id, event.id);
      }
    });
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

  async pay(event: PopUpEvent): Promise<void> {
    if (this.paying() || this.paymentStatus() !== 'unpaid' || !event.ticketPriceCents || event.ticketPriceCents <= 0) return;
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
