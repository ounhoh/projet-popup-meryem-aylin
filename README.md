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

L'organisateur indique le prix du billet à la création : 0 € pour une entrée gratuite, ou de 0,50 € à 999 999,99 € pour un paiement test. Les événements fictifs sans enregistrement Supabase ne sont pas payables. Pour rendre l'événement de démonstration PAALM payable à 8 € en mode test, exécuter manuellement `supabase/paalm_event.sql` après `events.sql` et `registrations_and_stands.sql`. Le visiteur doit être connecté ; le montant est relu depuis Supabase par la fonction serveur et le paiement est effectué sur Stripe Checkout, au bénéfice du compte Stripe de la plateforme.

Pour activer le parcours :

1. Dans le SQL Editor de Supabase, exécuter `supabase/events.sql`, puis `supabase/payments.sql`. Le premier ajoute la colonne de prix sans modifier les événements existants ; leur prix reste inconnu. Il remet également en place les politiques d'accès aux événements définies dans ce fichier.
2. Créer un compte Stripe et activer les données de test. Dans les secrets des Edge Functions Supabase, renseigner `STRIPE_SECRET_KEY` avec la clé secrète **de test** (`sk_test_…`) et `SITE_URL` avec l'origine exacte du site, par exemple `http://localhost:4200`, sans chemin. Ne jamais placer ces secrets dans le code ou les partager dans le chat. Les variables Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournies aux fonctions par Supabase.
3. Installer la CLI Supabase, lier le projet, puis déployer les deux fonctions :

   ```bash
   supabase functions deploy checkout --no-verify-jwt
   supabase functions deploy stripe-webhook --no-verify-jwt
   ```

   La fonction `checkout` vérifie elle-même la session Supabase ; le webhook vérifie la signature Stripe. Ne pas désactiver ces vérifications dans le code.
4. Dans le tableau de bord Stripe **en mode test**, ajouter un webhook vers `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`, avec les événements `checkout.session.completed` et `checkout.session.async_payment_succeeded`. Copier son secret de signature dans le secret Supabase `STRIPE_WEBHOOK_SECRET`.
5. Créer un événement payant, se connecter comme visiteur et tester avec la carte Stripe `4242 4242 4242 4242`, une date future et un CVC quelconque. Vérifier également l'annulation et, après le webhook, la présence du paiement dans `payment_orders`. Les anciennes fiches peuvent recevoir un prix via Supabase, en centimes, dans `ticket_price_cents`.

Le retour du navigateur vérifie le statut auprès de Stripe. Le webhook signé ou cette vérification serveur enregistre la confirmation dans `payment_orders` ; elle peut arriver après le retour. Les événements gratuits ne déclenchent pas de paiement ni d'inscription. Une participation payée peut être annulée depuis « Mes événements », mais aucun remboursement automatique n'est effectué et l'historique du paiement est conservé. Cette version ne délivre pas de billet, ne gère ni places limitées ni remboursements, et interdit les clés Stripe réelles : elle n'est pas prête pour encaisser de l'argent réel.

## Avis des participants et location de stands

Pour activer les avis, exécuter dans le SQL Editor Supabase, dans cet ordre, `supabase/events.sql`, `supabase/registrations_and_stands.sql`, `supabase/payments.sql`, puis `supabase/event_reviews.sql`. La dernière migration crée les avis, leurs politiques RLS, la relation avec les événements et la vérification d’éligibilité. Un participant doit avoir une inscription confirmée ou un paiement enregistré, ne pas avoir annulé une participation payée, et l’événement doit être passé ; chaque compte ne peut publier qu’un avis par événement. Les événements futurs affichent uniquement « Les avis seront disponibles après l’événement. »

Les avis de démonstration sont séparés des avis réels dans `event_review_demos`, lisibles publiquement et signalés dans l’interface. Pour ajouter les deux événements passés et leurs vingt avis d’exemple (dix par événement), exécuter manuellement `supabase/event_reviews_demo.sql` après les migrations ci-dessus. Ces événements sont publics, sans compte créateur et apparaissent sous le nom POP UP ; le profil existant recherché (`aylin-danistekin@outlook.fr`, avec repli sur `aylindanistekin@outlook.fr`) est seulement inscrit aux événements pour pouvoir publier ses propres avis. Le script s’arrête clairement si le profil est absent ou ambigu, et ne crée jamais de compte dans `auth.users`. Les événements et avis de démonstration ne sont pas des participations ou avis réels.

La location de stands est contrôlée par le champ `stand_rental_enabled` de l’événement et par sa catégorie. Elle n’est présentée que lorsque l’organisateur l’a activée pour un événement de mode, seconde main ou vente d’objets. Les réservations sont ouvertes aux particuliers et demandent uniquement un nom et une adresse e-mail personnelle. Réexécuter `supabase/registrations_and_stands.sql` sur une base existante rend facultatif l’ancien champ `brand_name`.

Dans « Mes événements », les inscriptions en liste d’attente sont lues depuis `event_registrations`. Le rang et le nombre de personnes sont calculés selon `created_at` dans Supabase ; actualiser la page recalcule les positions et retire les inscriptions supprimées ou confirmées. Une inscription gratuite ou une place en liste d’attente peut être annulée depuis cette page. L’annulation d’une participation payée est définitive, n'entraîne aucun remboursement automatique et est enregistrée séparément sans supprimer le paiement.

Sur une base déjà configurée, réexécuter `supabase/registrations_and_stands.sql`, `supabase/payments.sql` et `supabase/event_reviews.sql` dans cet ordre pour activer les fonctions d’annulation et empêcher la publication d’un avis après l’annulation d’une participation payée.

### Mes événements et protection contre les paiements répétés

L'espace « Mes événements » affiche les événements créés par le compte connecté et les participations dont le paiement a été confirmé. Pour appliquer cette évolution à un projet Supabase existant, réexécuter `supabase/payments.sql` (les paiements existants sont conservés), puis redéployer **les deux** fonctions `checkout` et `stripe-webhook` avec les commandes ci-dessus.

Le serveur refuse un achat déjà enregistré et réutilise la même session Checkout pour les demandes simultanées d'un même compte et événement. Une session ouverte avant le déploiement de cette protection ne peut pas être contrôlée par ce nouveau mécanisme : attendre son expiration avant de tester de nouveaux paiements. En cas d'échec du webhook ou de fermeture de la page, l'enregistrement peut être retardé ; vérifier les journaux Stripe et Supabase si la participation n'apparaît pas. Les paiements gratuits ne créent pas de participation.

## Push GitHub

Depuis le dossier du projet déjà cloné :

```bash
git add .
git commit -m "feat: add POP UP Angular homepage"
git push origin main
```
