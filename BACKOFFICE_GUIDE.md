# Back-office — Administrateur & Superviseur

Cette livraison ajoute `backoffice/` (React + TypeScript + Vite) et des endpoints de lecture `GET /v1/backoffice/*` dans le backend existant. Les opérations d'écriture réutilisent les services métier et routes déjà présents.

## Démarrage local

1. Démarrer PostgreSQL et Redis selon la configuration du backend.
2. Dans `backend/`, vérifier `.env` (`DATABASE_URL`, `JWT_SECRET`) puis exécuter si nécessaire :
   - `npm install`
   - `npx prisma generate`
   - `npx prisma migrate dev`
   - `npm run prisma:seed`
   - `npm run dev`
3. Dans `backoffice/` :
   - `npm install`
   - `npm run dev`
4. Ouvrir `http://localhost:5173`.

La variable `VITE_API_URL` peut remplacer `http://localhost:4000/v1`.

## Connexion de démonstration

L'écran de connexion appelle réellement `POST /v1/auth/login` (e-mail + mot de passe vérifiés
côté serveur par hash scrypt, cf. `backend/src/modules/auth.routes.ts`) — il n'y a pas, et il
n'y a jamais eu, d'endpoint dev-token pour le back-office. Identifiants seed (cf.
`DEMO_DATA_GUIDE.md`) :

- Administrateur : `admin@abonnements.local` / `Admin@12345`
- Superviseur : `superviseur@abonnements.local` / `Super@12345`

Changez ces mots de passe après le premier accès ; ne les utilisez jamais en production.

## Fonctionnalités de l'interface

- Administrateur : tableau de bord, catalogue et archivage des offres, création de promotions, création de comptes gestionnaires, création et consultation des superviseurs, candidatures, demandes, arbitrage des affectations exceptionnelles, zones, journal d'audit.
- Superviseur : tableau de bord de périmètre, équipe, candidatures, demandes de l'équipe, affectations exceptionnelles, zones et signalement de saturation, réconciliation quotidienne des encaissements hors ligne (UC-17).
- Les droits sont aussi contrôlés par les middlewares de l'API : masquer un menu ne remplace jamais le contrôle serveur.

## Limites à connaître avant la soutenance

- L'authentification réelle est explicitement hors périmètre du rapport et n'est pas incluse dans ce dépôt. Les boutons de connexion sont donc réservés à la démonstration locale.
- Le schéma métier ne contient pas d'adresse e-mail/mot de passe pour les gestionnaires et superviseurs : la création d'un compte métier ne crée pas à elle seule un compte d'identité.
- Les interfaces réutilisent les opérations métier déjà disponibles. Certaines fonctions décrites par le rapport restent des points d'extension dans le backend (passerelle de paiement réelle, wallet/commissions, notifications externes, etc.).
- La création de zone (Administrateur, bouton « Nouvelle zone ») et la scission de zone (Administrateur/Superviseur, bouton « Scinder » sur chaque ligne) sont toutes les deux disponibles directement depuis l'écran « Zones & saturation », en plus de l'analyse de saturation.

## Améliorations de l'interface — version enrichie

L'interface a été complétée sans modifier les règles métier ni contourner les contrôles d'accès du backend :

- Tableaux de bord différenciés Administrateur / Superviseur avec les indicateurs renvoyés par l'API, les demandes récentes et l'activité des encaissements.
- Recherche instantanée dans les tableaux, compteurs de résultats et affichage plus lisible sur mobile.
- Offres : modification des paramètres commerciaux (UC-02), création, archivage et ajout d'un nouveau tarif avec conservation de l'historique.
- Gestionnaires : affichage des rattachements et du mentor, consultation des indicateurs de mentorat, mise à jour de région, certification des stagiaires et réaffectation du portefeuille (actions réservées à l'Administrateur selon les routes API).
- Superviseurs : vue détaillée de la composition des équipes, suivi des indicateurs de mentorat et écran de réconciliation quotidienne des encaissements hors ligne (UC-17).
- Candidatures : ouverture du dossier, récupération du score détaillé et des avis, puis saisie du mentor et de la durée de mentorat lors de l'acceptation.
- Demandes : visibilité des paiements associés et réaffectation individualisée par demande.
- Harmonisation visuelle : typographie, cartes, tableaux, formulaires, états, responsive mobile et hiérarchie des informations.

Les fonctions qui relèvent d'autres modules ou qui ne disposent pas d'une route d'écriture dans le backend fourni restent hors de cette interface (notamment l'authentification de production, le prestataire de paiement réel, le wallet/commissions et les notifications externes). Le rapport identifie également plusieurs parcours destinés au bénéficiaire ou au gestionnaire mobile : ils ne sont pas des écrans Administrateur/Superviseur.


## Connexion sécurisée (mise à jour)
- La connexion exige une adresse e-mail et un mot de passe vérifiés dans `compte_acces`.
- Aucun clic sur un rôle ne permet d'ouvrir directement le tableau de bord.
- Exécuter `npx prisma migrate deploy` puis `npm run prisma:seed` dans `backend`.
- Comptes initiaux (à changer après installation) : `admin@abonnements.local` / `Admin@12345` et `superviseur@abonnements.local` / `Super@12345`.
- Pour créer un compte Administrateur depuis l'écran d'inscription, configurer `ADMIN_SIGNUP_CODE` côté serveur. Sans ce code, seule l'inscription Superviseur est autorisée.
- Les mots de passe sont stockés sous forme dérivée avec scrypt, jamais en clair.
