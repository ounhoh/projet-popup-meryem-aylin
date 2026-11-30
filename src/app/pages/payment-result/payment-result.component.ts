import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-payment-result',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="result">
      <a routerLink="/">← Retour à l’accueil</a>
      <h1>Paiement test</h1>
      <p role="status">{{ message() }}</p>
      <p><a routerLink="/mes-evenements">Voir mes événements</a></p>
      <a routerLink="/participant">Voir les événements</a>
    </main>
  `,
  styles: [`.result { max-width: 720px; margin: 4rem auto; padding: 1.5rem; }`]
})
export class PaymentResultComponent {
  readonly message = signal('Vérification du paiement auprès de Stripe…');
  private readonly route = inject(ActivatedRoute);
  private readonly client = inject(SupabaseService).client;

  constructor() {
    void this.verify();
  }

  private async verify(): Promise<void> {
    if (this.route.snapshot.queryParamMap.get('annule') === '1') {
      this.message.set('Paiement annulé. Aucun paiement n’a été confirmé.');
      return;
    }
    const sessionId = this.route.snapshot.queryParamMap.get('session_id');
    if (!sessionId) {
      this.message.set('Impossible de vérifier le paiement : identifiant de session manquant.');
      return;
    }
    try {
      const { data, error } = await this.client.functions.invoke<{ paid: boolean }>('checkout', {
        body: { sessionId }
      });
      if (error || !data) throw new Error('Impossible de vérifier le paiement. Reconnecte-toi et réessaie.');
      this.message.set(data.paid
        ? 'Paiement test confirmé par Stripe. Aucun argent réel n’a été débité. Aucun billet n’est encore émis.'
        : 'Le paiement n’est pas encore confirmé. Aucun billet n’a été émis.');
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'Impossible de vérifier le paiement.');
    }
  }
}
