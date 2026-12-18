# Back-office — données de démonstration

Le projet conserve le schéma Prisma fourni (`backend/prisma/schema.prisma`) et initialise désormais un jeu de démonstration riche couvrant les écrans Administrateur et Superviseur.

## Initialisation

Depuis le dossier `backend` :

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

Puis, depuis le dossier `backoffice` :

```bash
npm install
npm run dev
```

Configurez `DATABASE_URL` dans `backend/.env` avant la migration.

## Comptes de démonstration

Les 4 acteurs se connectent tous via `POST /v1/auth/login` (e-mail + mot de passe, vérifié
côté serveur par hash scrypt — cf. `backend/src/modules/auth.routes.ts`). Il n'existe plus
d'endpoint « dev token » non vérifié : `POST /v1/dev/token` a été supprimé (cf. `NEXT_STEPS.md`,
Phase 1).

| Profil | E-mail | Mot de passe | Variables d'environnement pour personnaliser |
|---|---|---|---|
| Administrateur | `admin@abonnements.local` | `Admin@12345` | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` |
| Superviseur | `superviseur@abonnements.local` | `Super@12345` | `SEED_SUPERVISOR_EMAIL` / `SEED_SUPERVISOR_PASSWORD` |
| Bénéficiaire | `beneficiaire-demo@abonnements.local` | `Beneficiaire@123` | `SEED_BENEFICIAIRE_EMAIL` / `SEED_BENEFICIAIRE_PASSWORD` |
| Gestionnaire | `gestionnaire-demo@abonnements.local` | `Gestionnaire@123` | `SEED_GESTIONNAIRE_EMAIL` / `SEED_GESTIONNAIRE_PASSWORD` |

Ces 4 comptes sont créés par `npm run prisma:seed` (section « 6bis » de `backend/prisma/seed.ts`),
rattachés respectivement à l'administrateur, au premier superviseur, au premier bénéficiaire
(`beneficiaire-demo-001`) et au premier gestionnaire (`gestionnaire-demo-01`, Hatem Mansour) du
jeu de données. Changez ces mots de passe après le premier accès, et ne les utilisez jamais en
production.

Pour créer d'autres comptes (y compris pendant une démo), `POST /v1/auth/register` accepte les
4 rôles :
- `Administrateur` : nécessite `adminInviteCode` (valeur de `ADMIN_SIGNUP_CODE`).
- `Superviseur` : ouvert, crée un nouveau superviseur.
- `Bénéficiaire` : ouvert, crée un nouveau bénéficiaire (aucun autre endpoint n'en crée —
  module Authentification/« inscription bénéficiaire » hors périmètre du rapport, §2.2.1).
- `Gestionnaire` : nécessite `gestionnaireId`, l'identifiant d'un gestionnaire déjà créé par
  un Administrateur (UC-05) ou issu d'une candidature acceptée (UC-11) — l'inscription pose
  uniquement un mot de passe sur ce compte existant, elle ne crée jamais de gestionnaire.

## Données créées par le seed

- 6 zones géographiques / secteurs
- 1 administrateur et 4 superviseurs (dont un inactif)
- 12 gestionnaires (actifs, stagiaires et inactifs), avec équipes et mentorat
- 5 offres et historique de tarifs
- 5 promotions
- 36 bénéficiaires avec zones, paliers et points de fidélité
- 12 candidatures avec notes détaillées et affectations
- 24 demandes, paiements et abonnements d'exemple
- 16 réconciliations, dont des écarts à examiner
- Pauses, codes et récompenses de parrainage, abonnements groupés
- 30 notifications et 10 entrées de journal d'audit

Les données sont fictives et servent uniquement à rendre les écrans de démonstration non vides. Le seed utilise des identifiants stables et peut être relancé sans dupliquer les lignes qu'il crée.
