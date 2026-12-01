# POP UP — page d’accueil Angular

Prototype de la page d’accueil POP UP construit avec Angular standalone components.

## Lancer le projet

```bash
npm install
npm start
```

Puis ouvrir `http://localhost:4200`.


## Vérifier le build

```bash
npm run build:production
```

## Structure

```text
src/app/
├── core/data + models       # données de démonstration et types
├── pages/home               # composition de la page d’accueil
└── shared/components        # composants réutilisables
```

La liste comprend des événements fictifs de démonstration et ceux publiés sur Supabase. Certaines images utilisent des URLs Unsplash afin de garder le prototype léger.

## Authentification (Supabase)

L’inscription et la connexion reposent sur [Supabase Auth](https://supabase.com/docs/guides/auth).

- **Configuration** : renseigner `supabaseUrl` et `supabaseAnonKey` dans `src/environments/environment.ts`.
- **Service** : `src/app/services/auth.service.ts` gère connexion, inscription (avec prénom), réinitialisation du mot de passe, connexion Google et déconnexion, et expose l’utilisateur courant.
- **Page** : `src/app/pages/auth/` (formulaire connexion/inscription, bouton afficher/masquer le mot de passe, bouton « Continuer avec Google »).
- **En-tête** : une fois connecté, affiche « Bienvenue [prénom] » et un bouton Déconnexion.

### Mise en place côté Supabase

1. Exécuter `supabase/profiles.sql` dans **SQL Editor** : crée la table `profiles` (id, prénom, e-mail, date) protégée par RLS, et un trigger qui ajoute une ligne à chaque inscription.
2. Pour se connecter sans confirmation par e-mail : **Authentication → Sign In / Providers → Email**, désactiver **Confirm email**.
3. **Authentication → URL Configuration** : ajouter `http://localhost:4200` (et `/auth`) aux Redirect URLs.

### Connexion Google

1. Dans Google Cloud Console, créer un **OAuth client ID** (Web application) avec :
   - origine JavaScript autorisée : `http://localhost:4200`
   - URI de redirection : `https://<ton-projet>.supabase.co/auth/v1/callback`
2. Dans Supabase, **Authentication → Sign In / Providers → Google** : activer et renseigner Client ID et Client Secret.

## Paiement visiteur en mode test

L'organisateur indique le prix du billet à la création : 0 € pour une entrée gratuite, ou de 0,50 € à 999 999,99 € pour un paiement test. Les événements existants et fictifs sans prix ne sont pas payables. Le visiteur doit être connecté ; le montant est relu depuis Supabase par la fonction serveur et le paiement est effectué sur Stripe Checkout, au bénéfice du compte Stripe de la plateforme.

Pour activer le parcours :

1. Dans le SQL Editor de Supabase, exécuter `supabase/events.sql`, puis `supabase/payments.sql`. Le premier ajoute la colonne de prix sans modifier les événements existants ; leur prix reste inconnu. Il remet également en place les politiques d'accès aux événements définies dans ce fichier.
2. Créer un compte Stripe et activer les données de test. Dans les secrets des Edge Functions Supabase, renseigner `STRIPE_SECRET_KEY` avec la clé secrète **de test** (`sk_test_…`) et `SITE_URL` avec l'origine exacte du site, par exemple `http://localhost:4200`, sans chemin. Ne jamais placer ces secrets dans le code ou les partager dans le chat. Les variables Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournies aux fonctions par Supabase.
3. Installer la CLI Supabase, lier le projet, puis déployer les fonctions :

   ```bash
   supabase functions deploy checkout --no-verify-jwt --use-api
   supabase functions deploy stripe-webhook --no-verify-jwt --use-api
   supabase functions deploy seller-checkout --no-verify-jwt --use-api
   ```

   Les fonctions `checkout` et `seller-checkout` vérifient elles-mêmes la session Supabase ; le webhook vérifie la signature Stripe. Ne pas désactiver ces vérifications dans le code.
4. Dans le tableau de bord Stripe **en mode test**, ajouter un webhook vers `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`, avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded` et `checkout.session.expired`. Copier son secret de signature dans le secret Supabase `STRIPE_WEBHOOK_SECRET`.
5. Créer un événement payant, se connecter comme visiteur et tester avec la carte Stripe `4242 4242 4242 4242`, une date future et un CVC quelconque. Vérifier également l'annulation et, après le webhook, la présence du paiement dans `payment_orders`. Les anciennes fiches peuvent recevoir un prix via Supabase, en centimes, dans `ticket_price_cents`.

Le retour du navigateur vérifie le statut auprès de Stripe. Le webhook signé ou cette vérification serveur enregistre la confirmation dans `payment_orders` ; elle peut arriver après le retour. Les événements gratuits ne déclenchent pas de paiement. Cette version ne délivre pas de billet, ne gère pas les remboursements ni les jauges des événements publiés, et interdit les clés Stripe réelles : elle n'est pas prête pour encaisser de l'argent réel.

### Mes événements et protection contre les paiements répétés

L'espace « Mes événements » affiche les événements créés par le compte connecté, les participations payées et les stands dont le paiement a été confirmé.

Le serveur refuse un achat déjà enregistré et réutilise la même session Checkout pour les demandes simultanées d'un même compte et événement. Une session ouverte avant le déploiement de cette protection ne peut pas être contrôlée par ce nouveau mécanisme : attendre son expiration avant de tester de nouveaux paiements. En cas d'échec du webhook ou de fermeture de la page, l'enregistrement peut être retardé ; vérifier les journaux Stripe et Supabase si la participation n'apparaît pas.

### Inscriptions gratuites et démonstrations

Après `events.sql`, exécuter `supabase/registrations_and_stands.sql` dans le SQL Editor pour activer l'inscription gratuite aux événements publiés avec un prix de 0 €. Les noms et e-mails ne sont pas publiquement lisibles ; seuls des totaux sont exposés. Une inscription anonyme n'est pas liée à un compte et ne s'affiche pas dans « Mes événements ».

Les événements de démonstration, leurs places, stands et avis sont fictifs et ne peuvent pas être réservés. Les événements payants continuent d'utiliser uniquement Stripe Checkout en mode test.

### Location de stands vendeurs

Après `events.sql`, `payments.sql` et `registrations_and_stands.sql`, exécuter `supabase/seller-spaces.sql` dans le SQL Editor. La migration conserve les événements et les paiements existants ; les anciens événements n'ont pas de stands par défaut. Redéployer les trois fonctions ci-dessus et ajouter `checkout.session.expired` au webhook Stripe de test existant.

À la création d'un événement « Seconde main », l'organisateur peut proposer de 1 à 10 000 stands classiques de 2 m², à 30 € chacun en mode test. Un compte peut louer un seul stand par événement ; l'organisateur ne peut pas louer son propre stand. Le stand comprend l'entrée : un vendeur ne doit pas acheter de billet supplémentaire. Si un billet visiteur a déjà été acheté, le stand reste payable en plus à son prix complet. Une inscription gratuite anonyme n'est pas liée à un compte et ne peut pas être rapprochée automatiquement d'une réservation vendeur.

Une place est retenue pendant le paiement et libérée après confirmation de l'expiration par Stripe. Si le webhook échoue, vérifier ses journaux et relancer l'événement depuis Stripe. Si la création ou l'enregistrement de la session échoue, une réservation peut rester bloquée par précaution : vérifier les journaux Supabase et l'état de la session Stripe avant toute intervention manuelle. Ne pas libérer une place tant qu'un paiement reste possible ou non vérifié. Le parcours complet doit être testé avec le projet Supabase et le compte Stripe de test configurés.

## Push GitHub

Depuis le dossier du projet déjà cloné :

```bash
git add .
git commit -m "feat: add POP UP Angular homepage"
git push origin main
```
