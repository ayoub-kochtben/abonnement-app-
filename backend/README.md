# Module « Gestion des Abonnements » — Backend

API REST (Node.js / Express / TypeScript) implémentant le module autonome et
réutilisable de gestion d'abonnements décrit dans le rapport de stage, selon une
architecture en couches inspirée du pattern Ports-et-Adaptateurs (hexagonale).

## Prérequis

- Node.js ≥ 18
- PostgreSQL ≥ 14
- Redis ≥ 6 (pour l'ordonnanceur de tâches BullMQ)

## Installation

```bash
npm install
cp .env.example .env     # puis ajuster DATABASE_URL / JWT_SECRET / REDIS_URL
npm run prisma:generate
npm run prisma:migrate   # crée les tables en base
```

## Démarrage en développement

```bash
npm run dev
```

Le serveur démarre par défaut sur `http://localhost:4000`, toutes les routes
métier étant exposées sous le préfixe `/v1` (cf. `GET /v1/health` pour vérifier
la disponibilité).

## Build et exécution en production

```bash
npm run build
npm start
```

## Tests

```bash
npm test
```

## Structure du code

```
src/
  app.ts                 # Assemblage de l'application Express (couche Présentation)
  index.ts               # Point d'entrée (démarre le serveur + l'ordonnanceur)
  prisma.ts              # Client Prisma partagé (couche Accès aux Données)
  common/
    middleware/           # Authentification JWT, contrôle de rôles, gestion d'erreurs
    utils/                # Pagination, etc.
  modules/
    offres/               # Service Offres & Tarification (UC-01 à UC-04)
    gestionnaires/         # Service Gestionnaires & Candidatures (UC-05 à UC-13, UC-23, UC-24)
    demandes/              # Service Demandes & Paiements (UC-14 à UC-22)
    fidelite/              # Service Fidélisation & Avantages (UC-25 à UC-31)
    notifications/         # Service transverse de Notifications (UC-32)
  jobs/
    scheduler.ts          # Ordonnanceur de tâches planifiées (cf. §3.8 du rapport)
prisma/
  schema.prisma           # Modèle de données complet (cf. dictionnaire de données §3.3.3)
```

## Authentification — `POST /v1/auth/register` et `POST /v1/auth/login`

Le module Authentification complet (IdP tiers, SSO...) reste hors périmètre (cf. §2.2.1 et
section ci-dessous), mais ce dépôt gère désormais un mécanisme réel et vérifié côté serveur
pour les 4 acteurs (`Administrateur`, `Superviseur`, `Gestionnaire`, `Beneficiaire`) :
`CompteAcces` (email + mot de passe hashé scrypt, comparaison en temps constant) relié à
l'acteur métier correspondant (`acteurId`).

```
POST /v1/auth/login
Content-Type: application/json

{ "email": "beneficiaire-demo@abonnements.local", "password": "Beneficiaire@123" }
```

Réponse : `{ "token", "role", "name", "email", "acteurId" }` — `token` est un JWT signé avec
`JWT_SECRET` (valable 8h), `acteurId` est l'identifiant métier réel (`Beneficiaire.id` /
`Gestionnaire.id` / ...).

```
POST /v1/auth/register
Content-Type: application/json

{ "name": "...", "email": "...", "password": "...", "role": "Beneficiaire" }
```

- `role: "Administrateur"` exige `adminInviteCode` (= `ADMIN_SIGNUP_CODE`).
- `role: "Superviseur"` et `role: "Beneficiaire"` sont ouverts (un `Beneficiaire` n'a par
  ailleurs aucun autre point d'entrée dans ce dépôt pour être créé).
- `role: "Gestionnaire"` exige `gestionnaireId` : un compte `Gestionnaire` n'est jamais créé
  par cet endpoint, seulement par un Administrateur (UC-05) ou via une candidature acceptée
  (UC-11) — l'inscription pose uniquement un mot de passe sur ce compte déjà existant.

L'ancien endpoint strictement dev-only `POST /v1/dev/token` (JWT signé à partir d'un
`{sub, role}` arbitraire, sans aucune vérification) a été **supprimé** : `src/modules/dev/`
n'existe plus et n'est plus monté dans `app.ts`.

## Points hors périmètre (délégués à des modules externes)

Conformément au périmètre défini dans le rapport (§2.2.1), ce module ne gère pas :
- l'authentification et les rôles applicatifs (module Authentification externe) ;
- l'intégration technique bas niveau avec le prestataire de paiement ;
- la gestion du portefeuille interne (wallet) et la répartition des commissions.

Ces éléments sont simulés ou laissés en points d'extension explicites dans le code : la
couche de fournisseurs de notifications (`modules/notifications/providers.ts`) porte des
commentaires `// Point d'extension` à brancher un vrai service ; les points d'extension côté
paiement/wallet (`modules/demandes/demandes.service.ts`) sont, eux, signalés par des
commentaires « hors périmètre » / « NB : » à proximité du calcul métier concerné.
