import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PopUpEvent } from '../../models/event.model';
import { AuthService } from '../../services/auth.service';
import { EventsService } from '../../services/events.service';
import { PaymentsService } from '../../services/payments.service';
import { SellerSpacesService } from '../../services/seller-spaces.service';
import { EventCardComponent } from '../../shared/components/event-card/event-card.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';
import { SiteHeaderComponent } from '../../shared/components/site-header/site-header.component';

@Component({
  selector: 'app-my-events',
  standalone: true,
  imports: [RouterLink, EventCardComponent, EventModalComponent, SiteHeaderComponent],
  templateUrl: './my-events.component.html',
  styleUrl: './my-events.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyEventsComponent {
  readonly auth = inject(AuthService);
  readonly events = inject(EventsService);
  private readonly payments = inject(PaymentsService);
  private readonly sellerSpaces = inject(SellerSpacesService);
  readonly paidIds = signal<Set<string>>(new Set());
  readonly sellerIds = signal<Set<string>>(new Set());
  readonly loading = signal(false);
  readonly error = signal('');
  readonly selectedEvent = signal<PopUpEvent | null>(null);
  readonly created = computed(() => this.events.events().filter(event => event.createdBy === this.auth.user()?.id && !!event.createdBy));
  readonly participating = computed(() => this.events.events().filter(event => this.paidIds().has(event.id)));
  readonly selling = computed(() => this.events.events().filter(event => this.sellerIds().has(event.id)));
  private request = 0;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      this.paidIds.set(new Set());
      this.sellerIds.set(new Set());
      this.selectedEvent.set(null);
      this.error.set('');
      this.request++;
      if (user) void this.load(user.id);
    });
  }

  async load(userId: string): Promise<void> {
    const request = ++this.request;
    this.error.set('');
    this.loading.set(true);
    try {
      const [, ids, sellerIds] = await Promise.all([
        this.events.loadEvents(), this.payments.paidEventIds(userId), this.sellerSpaces.paidEventIds(userId)
      ]);
      if (request !== this.request) return;
      if (this.events.loadError()) throw new Error(this.events.loadError()!);
      this.paidIds.set(ids);
      this.sellerIds.set(sellerIds);
    } catch (error) {
      if (request === this.request) this.error.set(error instanceof Error ? error.message : 'Impossible de charger tes événements.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }
}
