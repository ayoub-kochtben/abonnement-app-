# État complet du projet & travail restant (pour la prochaine session Claude)

> **MISE À JOUR (Phase 4 — audit cohérence back-office) — à lire en premier**
>
> Audit comparant chaque affirmation de `BACKOFFICE_GUIDE.md`, `DEMO_DATA_GUIDE.md`,
> `README_BACKOFFICE.txt`, `backend/README.md` et `mobile/README.md` au code réel
> (`backoffice/src/App.tsx`, routes Express, `prisma/seed.ts`). Résultat :
>
> 1. **Point signalé (création/scission de zone)** : déjà correct dans le guide reçu pour
>    cette session — `BACKOFFICE_GUIDE.md` dit bien que la création de zone est réservée à
>    l'Administrateur (`POST /v1/zones` → `autoriser('Administrateur')`, bouton « Nouvelle
>    zone » conditionné par `admin&&` dans `App.tsx`) et que la scission est ouverte à
>    Administrateur **et** Superviseur (`POST /v1/zones/:id/scinder` →
>    `autoriser('Administrateur', 'Superviseur')`, bouton « Scinder » non conditionné par
>    `admin` dans `App.tsx`). Aucune correction nécessaire sur ce point précis.
> 2. ✅ **`BACKOFFICE_GUIDE.md` corrigé** : la liste rapide des fonctionnalités Administrateur
>    disait « consultation des superviseurs » alors que l'écran permet aussi d'en **créer**
>    (formulaire « Créer un superviseur » → `POST /backoffice/superviseurs`, admin-only) ; et
>    la liste Superviseur omettait la réconciliation des encaissements (UC-17), pourtant bien
>    présente dans son menu (`reconciliation`) et déjà documentée plus bas dans le même
>    fichier (section « Améliorations »).
> 3. ✅ **`mobile/README.md` corrigé** : la section « Structure du code » datait d'avant les
>    Phases 2 et 3 — il manquait, côté modèles, `abonnement_groupe.dart`,
>    `affectation_candidature.dart`, `candidature_gestionnaire.dart` ; côté écrans Bénéficiaire,
>    `abonnement_groupe_screen.dart` et `devenir_gestionnaire_screen.dart` ; côté écrans
>    Gestionnaire, `candidatures_screen.dart`, `coopter_candidat_screen.dart`,
>    `mentorat_screen.dart` (seuls `portefeuille_screen.dart` et `encaissement_screen.dart`
>    étaient listés) ; et le widget `tunisian_flag.dart`.
> 4. ✅ **`backend/README.md` précisé** : affirmait que « les services concernés » portent des
>    commentaires littéraux `// Point d'extension` — vrai uniquement pour
>    `modules/notifications/providers.ts` ; côté paiement/wallet
>    (`modules/demandes/demandes.service.ts`), les points d'extension existent bien mais sont
>    signalés par des commentaires « hors périmètre » / « NB : », pas par ce tag exact.
> 5. **Vérifié sans anomalie** : tous les comptes/mots de passe de démonstration, variables
>    d'environnement `SEED_*`, comptage des données du seed (6 zones, 4 superviseurs dont 1
>    inactif, 12 gestionnaires, 5 offres, 5 promotions, 36 bénéficiaires, 12 candidatures, 24
>    demandes, 16 réconciliations, 30 notifications, 10 entrées d'audit), suppression de
>    `POST /v1/dev/token`, règles d'inscription des 4 rôles (`ADMIN_SIGNUP_CODE`,
>    `gestionnaireId` requis pour Gestionnaire) — tout correspond exactement entre
>    `DEMO_DATA_GUIDE.md`, `README_BACKOFFICE.txt`, `backend/README.md` et le code.
>
> **Non vérifié** (pas d'environnement Node/PostgreSQL/Flutter disponible dans cette session) :
> exécution réelle du seed et de l'interface — audit fait uniquement par lecture de code. Cf.
> Phase 5, toujours valable pour la vérification d'exécution.
>
> **MISE À JOUR (Phase 3 — compléter l'app mobile Bénéficiaire) — à lire en premier**
>
> Audit du code reçu pour cette session : les deux points demandés pour la Phase 3 étaient
> **déjà entièrement implémentés** (très probablement livrés en fin de session Phase 2, sans
> que cette note de suivi n'ait été mise à jour en conséquence — voir la mention « Non traité »
> juste plus bas, désormais caduque pour ces deux points).
>
> 1. ✅ **UC-06 — `mobile/lib/screens/beneficiaire/devenir_gestionnaire_screen.dart`** :
>    formulaire de candidature spontanée complet (région + curseurs des 8 critères pondérés,
>    mêmes poids que `coopter_candidat_screen.dart`), `POST /v1/candidatures` avec
>    `voieAcces: 'Spontanee'` et `beneficiaireId` = le bénéficiaire connecté (pas de
>    `gestionnaireCooptantId`). Affiche le score global et la recevabilité (déclenche UC-08
>    côté serveur). Accessible depuis le menu « Profil » (icône personne) de
>    `offres_screen.dart`, via un `PopupMenuButton` → « Devenir gestionnaire ».
> 2. ✅ **UC-25 — bouton « Activer mon essai gratuit »** ajouté dans `offres_screen.dart`
>    (carte d'offre, sous le bouton « Choisir »), visible uniquement quand
>    `offre.essaiGratuitJours != null`. Appelle `POST /v1/abonnements/:id/essai`
>    (`beneficiaireId` + `typeAbonnementId` dans le corps), affiche une boîte de dialogue de
>    confirmation puis renvoie vers l'onglet « Abonnement » (`mon_abonnement_screen.dart`, qui
>    gère déjà le statut `Essai` avec son propre badge coloré). La route backend
>    (`fidelite.routes.ts`) et le service `activerEssaiGratuit` (`fidelite.service.ts`)
>    existaient déjà ; seule l'action mobile manquait, comme indiqué dans la consigne.
>
> Vérifications faites : cohérence des champs entre `CandidatureGestionnaire`/`TypeAbonnement`
> (Dart) et les réponses Prisma/Express correspondantes, présence de la route backend, prise en
> compte du statut `Essai` dans l'écran d'abonnement. **Non vérifiées** (pas d'outil disponible
> dans cette session) : compilation réelle (`flutter analyze`) et exécution bout en bout contre
> un vrai backend — cf. Phase 5 plus bas, toujours valable.
>
> **Phase 3 est donc considérée terminée.** Prochaine étape naturelle : Phase 4 (audit
> back-office) puis Phase 5 (Prisma, compilation Flutter, tests, rejeu des 32 UC).
>
> **MISE À JOUR (Phase 2 — compléter l'app mobile Gestionnaire) — à lire en premier**
>
> Traite le point laissé ouvert par la Phase 1 (« écrans mobile Gestionnaire
> Candidatures/Cooptation, Mentorat... encore incomplets »). L'app Gestionnaire passe de 2 à
> 5 écrans :
>
> 1. ✅ **Backend** — nouvelle fonction `listerAffectationsGestionnaire()`
>    (gestionnaires.service.ts) + route `GET /v1/candidatures/mes-affectations` (rôle
>    Gestionnaire, paginée comme les autres endpoints de lecture) : liste les
>    `AffectationCandidature` dont `gestionnaireTraitantId` est le gestionnaire connecté, avec
>    la candidature et ses notes incluses. Cette route n'existait pas — nécessaire pour que
>    l'écran mobile Candidatures ait des données réelles (UC-10).
> 2. ✅ **`mobile/lib/screens/gestionnaire/coopter_candidat_screen.dart`** (UC-07) : formulaire
>    identité (texte libre → `beneficiaireId`, aucune contrainte de relation Prisma dessus) +
>    région, curseurs pour les 8 critères pondérés (§3.3.3 des SFG), `POST /v1/candidatures`
>    avec `voieAcces: 'Cooptation'` et `gestionnaireCooptantId` = le gestionnaire connecté.
>    Affiche le score global et la recevabilité renvoyés (déclenche immédiatement UC-08 côté
>    serveur).
> 3. ✅ **`mobile/lib/screens/gestionnaire/candidatures_screen.dart`** (UC-10) : onglet listant
>    les dossiers affectés (`GET /candidatures/mes-affectations`), bouton « Coopter un
>    candidat » vers l'écran précédent, avis Favorable/Défavorable
>    (`POST /candidatures/:id/avis`) sur les dossiers encore `Recevable`.
> 4. ✅ **`mobile/lib/screens/gestionnaire/mentorat_screen.dart`** (UC-23) : appelle
>    `GET /v1/gestionnaires/:id/indicateurs-mentorat` avec l'id du gestionnaire connecté (seul
>    accès autorisé à un rôle Gestionnaire sur cet endpoint). Si `statut = 'Stagiaire'` : affiche
>    le mentor, l'échéance du mentorat et les indicateurs de progression
>    (tauxValidation/delaiMoyenHeures/ecartsReconciliation). Sinon, si
>    `recompenseMentoratTotale > 0` (seul signal exposé par cet endpoint pour détecter un rôle
>    de mentor — `Gestionnaire.filleuls` n'y est pas inclus), affiche le bilan en tant que
>    mentor. **Limite connue** : un mentor ne peut pas consulter les indicateurs de son
>    filleul depuis cet écran (l'API restreint un rôle Gestionnaire à ses propres indicateurs) ;
>    corriger l'autorisation côté backend serait nécessaire pour couvrir entièrement UC-23 du
>    point de vue du mentor.
> 5. ✅ **`mobile/lib/screens/gestionnaire/portefeuille_screen.dart`** devient le shell du
>    profil Gestionnaire avec une `NavigationBar` (Portefeuille / Candidatures / Mentorat),
>    même convention que `offres_screen.dart` côté Bénéficiaire. Au passage, corrigé un bug
>    préexistant qui faisait planter l'onglet Portefeuille : l'écran lisait encore
>    `GET /gestionnaires/mon-portefeuille` comme un tableau brut, alors que cet endpoint
>    renvoie `{ donnees, pagination }` depuis la correction de pagination déjà documentée plus
>    bas dans ce fichier.
> 6. ✅ **`mobile/lib/theme/app_theme.dart`** — ajout de `texteSecondaire`, `texteTertiaire` et
>    `bordureLegere` : `login_screen.dart` les référençait sans qu'elles existent, ce qui
>    empêchait toute compilation de l'app (bug préexistant, sans rapport avec cette phase,
>    corrigé au passage car bloquant).
> 7. ✅ Nouveaux modèles `mobile/lib/models/candidature_gestionnaire.dart` et
>    `affectation_candidature.dart`.
>
> **Non traité dans cette session (hors périmètre demandé — Phase 2 mobile Gestionnaire
> uniquement)** : Phase 3 (mobile Bénéficiaire — UC-06 devenir gestionnaire, UC-25 essai
> gratuit), Phase 4 (audit back-office), Phase 5 (régénération Prisma, `flutter create .`,
> tests, rejeu manuel des 32 UC). Le code n'a toujours pas pu être compilé/vérifié
> (`flutter analyze`), aucun SDK Flutter n'étant disponible dans cette session.
>
> **MISE À JOUR (Phase 1 — sécuriser le login pour les 4 acteurs) — à lire en premier**
>
> Corrige la limite documentée juste en dessous (« le mot de passe saisi n'est toujours pas
> vérifié côté serveur pour Bénéficiaire/Gestionnaire »). `POST /v1/dev/token` a été
> **supprimé** (`backend/src/modules/dev/dev.routes.ts` retiré, démonté de `app.ts`) : il n'y
> a donc plus de confusion possible entre les deux mécanismes.
>
> 1. `RoleCompte` (schema.prisma) étend désormais `CompteAcces` (email + mot de passe hashé
>    scrypt) à `Beneficiaire` et `Gestionnaire`, en plus d'`Administrateur`/`Superviseur`.
>    Nouvelle migration : `prisma/migrations/20261212000000_comptes_beneficiaire_gestionnaire/`
>    (`ALTER TYPE "RoleCompte" ADD VALUE ...` × 2) — **testée avec succès contre un vrai
>    PostgreSQL local dans cette session** (`service postgresql start` + `psql`), y compris
>    rejeu des deux migrations précédentes depuis zéro ; non appliquée via
>    `prisma migrate deploy` lui-même, faute d'accès réseau aux binaires moteur Prisma
>    (`binaries.prisma.sh` refusé par la politique réseau de la session — HTTP 403, non
>    contournable). À exécuter avec `npx prisma migrate deploy` dans un environnement normal.
> 2. `POST /v1/auth/register` et `POST /v1/auth/login` (`auth.routes.ts`) acceptent les 4
>    rôles. Pour `Beneficiaire` (dont la création n'a par ailleurs aucun autre point d'entrée
>    dans ce dépôt), l'inscription crée directement un nouveau `Beneficiaire`. Pour
>    `Gestionnaire`, l'inscription exige un `gestionnaireId` existant (créé via UC-05 ou
>    UC-11) : elle pose seulement un mot de passe dessus, pour ne pas court-circuiter le
>    parcours de recrutement. `login` renvoie désormais aussi `acteurId` dans sa réponse (utile
>    au client pour connaître l'identifiant métier réel, plutôt que de le deviner).
> 3. `mobile/lib/screens/login_screen.dart` appelle `POST /v1/auth/login` (email + mot de
>    passe réellement vérifiés) au lieu de `/v1/dev/token`, et utilise l'`acteurId` renvoyé par
>    le serveur comme identifiant de session (`SessionProvider.utilisateurId`) — avant cette
>    correction, c'était l'e-mail saisi qui tenait lieu d'identifiant métier dans les appels
>    API (`beneficiaireId`/`gestionnaireId` envoyés au serveur), ce qui ne correspondait à
>    aucune ligne réelle en base. Le bouton « Créer un compte », jusqu'ici sans action, ouvre
>    maintenant un formulaire d'inscription (`_DialogueInscription`) qui appelle
>    `POST /v1/auth/register`.
> 4. `prisma/seed.ts` crée deux comptes de démonstration supplémentaires (Bénéficiaire,
>    Gestionnaire) avec e-mail/mot de passe, rattachés aux premières lignes `beneficiaire-demo-001`
>    / `gestionnaire-demo-01` déjà créées par le seed.
> 5. `DEMO_DATA_GUIDE.md` réécrit : les 4 profils de démonstration se connectent désormais par
>    e-mail/mot de passe via `/v1/auth/login`, plus aucune mention du mécanisme dev-token.
>
> **Reste à faire pour la suite (Phases 2 à 5, non traitées dans cette session — hors
> périmètre demandé) :** écrans mobile Gestionnaire (Candidatures/Cooptation, Mentorat) et
> Bénéficiaire (devenir gestionnaire, activer l'essai gratuit) encore incomplets par rapport
> au rapport ; audit `BACKOFFICE_GUIDE.md` vs. code réel ; `flutter create .` jamais exécuté
> (mobile jamais compilé) ; tests d'intégration backend et `flutter_test` absents ; rejeu
> manuel des 32 cas d'utilisation acteur par acteur.

> **MISE À JOUR (session de vérification des 4 interfaces acteurs vs. rapport) — à lire
> ensuite**
>
> Demande traitée : vérifier que les interfaces des 4 acteurs (Administrateur, Superviseur,
> Gestionnaire, Bénéficiaire) sont complètes et conformes au rapport, qu'il y a des données
> d'exemple partout dès le départ, et que le login exige une vraie saisie (pas de connexion
> en un clic) pour tous les profils.
>
> **Back-office (Administrateur / Superviseur) — conforme.** `auth.routes.ts` fait une vraie
> vérification (scrypt + comparaison en temps constant), l'inscription Administrateur exige
> `ADMIN_SIGNUP_CODE`, et `backoffice.routes.ts` est protégé par JWT + rôle avec un scope
> Superviseur correctement filtré sur son équipe. Le formulaire de connexion React exige un
> e-mail et un mot de passe (bouton désactivé sinon) et n'affiche aucun identifiant de
> démonstration. `prisma/seed.ts` crée de vrais comptes de démonstration (mots de passe
> hachés) couvrant Administrateur et Superviseur — cf. `DEMO_DATA_GUIDE.md`.
>
> **Deux bugs réels trouvés et corrigés dans cette session :**
>
> 1. 🔴 **`POST /v1/dev/token` n'était jamais monté dans `app.ts`** — le fichier
>    `backend/src/modules/dev/dev.routes.ts` existait mais n'était importé nulle part : la
>    route répondait donc 404, et la connexion mobile Bénéficiaire/Gestionnaire échouait
>    systématiquement. Corrigé : `devRouter` est maintenant monté dans `creerApp()`, à
>    l'identique de ce que son propre commentaire prévoyait (`NODE_ENV !== 'production'`
>    uniquement).
> 2. 🔴 **Connexion mobile en un clic sans saisie, pour Bénéficiaire comme Gestionnaire** —
>    dans `mobile/lib/screens/login_screen.dart`, `_seConnecter()` acceptait un champ e-mail
>    vide (repli silencieux sur `demo-${profil}`) et n'exploitait jamais le contenu du champ
>    mot de passe : un utilisateur pouvait choisir un profil et appuyer sur « SE CONNECTER »
>    sans rien saisir. C'est exactement le point signalé : « le login doit exiger les champs,
>    pas de clic direct pour tous les users ». Corrigé : le bouton est désormais désactivé
>    tant que l'e-mail ET le mot de passe ne sont pas tous les deux renseignés (même logique
>    que pour Administrateur/Superviseur côté back-office), et `_seConnecter()` revérifie ce
>    garde-fou avant tout appel réseau.
>
>    **Limite restante, assumée et documentée dans le code** : comme le module
>    Authentification est explicitement hors périmètre du rapport (§2.2.1) et que
>    `Beneficiaire`/`Gestionnaire` n'ont pas de champ e-mail/mot de passe dans le schéma, le
>    mot de passe saisi n'est toujours pas vérifié côté serveur pour ces deux profils — on
>    empêche seulement la connexion « à vide ». Une vraie vérification nécessite le module
>    Authentification externe prévu par le rapport ; `POST /v1/dev/token` reste un
>    stand-in strictement dev-only à retirer quand ce module existera.
>
> **Non revérifié en détail dans cette session** (hérité des sessions précédentes, à
> recontrôler si besoin) : couverture exacte des 32 UC dans `backoffice/src/App.tsx` et dans
> les écrans mobile listés plus bas, contenu précis de `DEMO_DATA_GUIDE.md` /
> `BACKOFFICE_GUIDE.md`.

> **MISE À JOUR (session de correction — UC-13/UC-23/UC-24/UC-31 + conformité au rapport) —
> à lire ensuite**
>
> Corrigés dans cette session, après vérification directe du code (gaps confirmés, au-delà de
> ce que signalait ce fichier) puis confrontation au rapport de stage (`rapportfinal2eme.pdf`) :
>
> 1. ✅ **UC-23 orpheline** — `consulterIndicateursMentorat()` est désormais exposée en
>    `GET /v1/gestionnaires/:id/indicateurs-mentorat` (Gestionnaire sur lui-même, ou
>    Superviseur/Administrateur sur n'importe qui).
> 2. ✅ **UC-24 — indicateurs calculés sur de vraies données** — nouvelle fonction
>    `calculerIndicateursMentorat()` (tauxValidation, delaiMoyenHeures, ecartsReconciliation
>    calculés depuis `DemandeAbonnement`/`Paiement`/`Reconciliation`) ; `POST
>    /gestionnaires/:id/certifier` n'accepte plus ces valeurs depuis `req.body`.
> 3. ✅ **UC-23/24 — conformité au rapport (p.16) : 3 issues, pas 2** — le rapport prévoit
>    « certifié + le mentor reçoit une récompense », ou « prolongé une fois », ou « clos sans
>    récompense ». Ajout de `Gestionnaire.nbProlongationsMentorat` (compteur, limite à 1
>    prolongation) et `Gestionnaire.recompenseMentoratTotale` (créditée au mentor à la
>    certification, constante `RECOMPENSE_MENTORAT_PAR_DEFAUT`). Après une 2e évaluation
>    toujours insuffisante, le stagiaire passe `Inactif` (nouvelle action d'audit
>    `MentoratClosSansCertification`, nouveau type de notification du même nom).
> 4. ✅ **Job planifié de mentorat inerte** — `declencherEvaluationsMentorat()` (scheduler.ts)
>    appelle désormais réellement `certifierGestionnaireStagiaire()` pour chaque stagiaire
>    éligible, au lieu de se contenter de les lister.
> 5. ✅ **UC-13 — scission de zone** — `scinderZone()` (nouvelle fonction) crée une seconde
>    zone et y déplace la moitié des bénéficiaires ; appelée automatiquement depuis
>    `signalerZonesSaturees()` quand une zone dépasse son seuil, et exposée aussi en
>    `POST /v1/zones/:id/scinder` pour une scission manuelle préventive.
> 6. ✅ **UC-31 — écran mobile absent** — nouvel onglet « Groupe »
>    (`mobile/lib/screens/beneficiaire/abonnement_groupe_screen.dart`) : créer un abonnement
>    groupé, y ajouter des membres, consulter son état. Nouvelle route
>    `GET /v1/abonnements-groupes/:id` ajoutée côté backend (nécessaire à l'écran, absente
>    jusqu'ici).
>
> **⚠️ Nouveau changement de schéma Prisma à régénérer en migration** (`npx prisma migrate
> dev`) avant de relancer le backend : sur `Gestionnaire`, `nbProlongationsMentorat Int
> @default(0)` et `recompenseMentoratTotale Decimal @default(0)` (nouveaux champs) ; sur
> `TypeEvenementNotification`, 4 nouvelles valeurs (`CertificationGestionnaire`,
> `ProlongationMentorat`, `ZoneScindee`, `MentoratClosSansCertification`). Comme pour les
> migrations précédentes, pas pu être régénérée dans cette session (pas d'accès réseau aux
> binaires moteur Prisma, pas de base PostgreSQL connectée) : la migration `init` a été éditée
> directement à la main (SQL cohérent avec le schéma), le dépôt n'ayant encore jamais été
> déployé.
>
> **Toujours non couvert, à vérifier contre le rapport dans une prochaine session** : back-office
> web (§4.3/4.4, absent du dépôt), tests `flutter_test` et tests d'intégration API→services→DB
> (§4.6, le rapport affirme qu'ils existent avec Jest — seuls des tests unitaires purs sont
> présents), critère « autre région que le candidat » de l'aiguillage UC-09 (toujours simplifié).
>
> **MISE À JOUR (session de correction §3.7 — traçabilité/validation/pagination) — à lire en premier**
>
> Trois manques signalés après la session précédente ont été corrigés dans `backend/` :
>
> 1. ✅ **Validation des affectations exceptionnelles par un Superviseur (§3.7)** —
>    `validerAffectationExceptionnelle()` (gestionnaires.service.ts) : un Superviseur ou un
>    Administrateur peut désormais statuer sur une `AffectationCandidature` au statut
>    `Exceptionnelle` (créée notamment par `reaffecterPortefeuille`, UC-12). Décision
>    `Validee` → statut `Affectee`, `validationAdminId` renseigné. Décision `Rejetee` →
>    statut remis à `EnAttente`, `gestionnaireTraitantId` vidé (nouvel aiguillage à refaire).
>    Dans les deux cas, nouveaux champs `dateValidation` et `commentaireValidation`
>    (schema.prisma) renseignés. Exposé en `POST /v1/affectations/:id/valider`
>    (Superviseur/Administrateur), corps `{ decision: 'Validee'|'Rejetee', commentaire? }`.
>    Nouvelle route `GET /v1/affectations/exceptionnelles` (paginée) pour lister les dossiers
>    en attente de validation (`listerAffectationsExceptionnelles()`).
>
> 2. ✅ **Journal d'audit générique (§3.7 : « toute action de gestionnaire, superviseur ou
>    administrateur est historisée (auteur, horodatage, motif) »)** — nouveau modèle Prisma
>    `JournalAudit` (+ enum `TypeActeurAudit`) et nouveau service
>    `backend/src/common/audit/audit.service.ts` (`enregistrerAudit()`, `listerAudit()`,
>    constante `ACTEUR_SYSTEME` pour les tâches planifiées). Appelé désormais depuis :
>    `offres.service.ts` (`creerTypeAbonnement`, `modifierTypeAbonnement`,
>    `archiverTypeAbonnement`, `creerPromotion`), `gestionnaires.service.ts`
>    (`enregistrerAvisCandidature`, `validerCandidature`, `creerCompteGestionnaireDirect`,
>    `reaffecterPortefeuille`, `signalerZonesSaturees`, `certifierGestionnaireStagiaire`,
>    `validerAffectationExceptionnelle`), `demandes.service.ts` (`reaffecterDemande`,
>    `confirmerEncaissementHorsLigne`, `reconcilierEncaissements`). Les tâches planifiées
>    (`scheduler.ts`) passent `ACTEUR_SYSTEME` à `signalerZonesSaturees()` et
>    `reconcilierEncaissements()`. N'écrase pas les champs motif/date déjà portés par
>    certaines entités (AffectationCandidature, Reconciliation) : le journal est un
>    complément, pas un remplacement. Consultable (Administrateur) via
>    `GET /v1/audit?cibleType=&cibleId=&acteurId=` (paginé). **Non couvert** : les actions du
>    Bénéficiaire lui-même (hors périmètre de la citation §3.7) et les écritures issues de
>    `deposerCandidature`/`prefiltrerEtNoterCandidature`/`aiguillerCandidature` (déclenchées
>    par le Bénéficiaire ou automatiquement, pas par un gestionnaire/superviseur/admin).
>
> 3. ✅ **Pagination des 4 endpoints de lecture ajoutés en PARTIE C** — corrigée pour les 3
>    qui renvoient effectivement une collection : `GET /v1/abonnements/mine`,
>    `GET /v1/demandes-abonnement/mine` (`listerAbonnementsBeneficiaire`/
>    `listerDemandesBeneficiaire`, demandes.service.ts) et
>    `GET /v1/gestionnaires/mon-portefeuille` (`listerPortefeuilleGestionnaire`,
>    gestionnaires.service.ts) renvoient désormais `{ donnees, pagination }` via
>    `envelopperCollection`, comme `/types-abonnement` et `/notifications`.
>    **`GET /v1/fidelite/mon-solde` n'a pas été touché** : il renvoie un objet unique (solde +
>    palier + code de parrainage), pas un tableau — la pagination ne s'y applique pas ; le
>    signalement initial (« les 4 endpoints... renvoient des tableaux bruts ») était imprécis
>    sur ce point.
>
> **⚠️ Nouveau changement de schéma Prisma à régénérer en migration**
> (`npx prisma migrate dev`) avant de relancer le backend : modèle `JournalAudit` + enum
> `TypeActeurAudit` (nouveaux), et sur `AffectationCandidature` : `dateValidation DateTime?`
> et `commentaireValidation String?` (nouveaux champs, `validationAdminId` existait déjà).
> Comme pour les changements de schéma précédents, cette régénération n'a pas pu être
> exécutée dans cette session (pas d'accès réseau aux binaires moteur Prisma — échec
> confirmé sur `binaries.prisma.sh` —, pas de base PostgreSQL connectée) : `prisma/migrations/`
> reste vide.
>
> **Vérification effectuée malgré tout** : `npm install` a pu être exécuté (dépendances
> normales depuis npmjs), ce qui a permis de lancer `npx tsc --noEmit` sur l'ensemble du
> backend. Au-delà du bruit attendu (erreurs `TS7006` sur des callbacks Prisma, dues au
> client Prisma non régénéré contre le schéma actuel — même limitation que ci-dessus, pas de
> nouveaux bugs), aucune erreur de type réelle ne subsiste : tous les appelants des fonctions
> modifiées ont été recensés par recherche exhaustive (`grep`) et mis à jour en conséquence
> (routes de `offres`, `gestionnaires`, `demandes`, et `scheduler.ts`). À refaire après une
> vraie `prisma generate`/`migrate dev` dans un environnement avec accès réseau et base
> PostgreSQL, pour lever le doute sur les types réellement inférés par Prisma (ex. relations,
> enums).
>
> **MISE À JOUR (session de correction backend) — à lire ensuite**
>
> Les bugs suivants de la PARTIE B ont été corrigés dans `backend/` :
> 1. ✅ `reconcilierTousLesGestionnaires()` (scheduler.ts) appelle désormais réellement
>    `reconcilierEncaissements()` pour chaque gestionnaire actif, et notifie le
>    superviseur (`typeEvenement: 'EcartReconciliationDetecte'`, nouvel enum) en cas
>    d'écart détecté.
> 2. ✅ UC-22 (downgrade) est désormais persisté : champ `typeAbonnementIdPlanifie` ajouté
>    sur `Abonnement` (schema.prisma, relation nommée `AbonnementTypePlanifie`),
>    `downgraderAbonnement()` l'enregistre, et une nouvelle tâche planifiée
>    `appliquerDowngradesEchus()` (scheduler.ts, tous les jours à 00h00, avant
>    `basculerEnGrace()` à 00h05) l'applique réellement à l'échéance (nouvelle période,
>    notification `DowngradeApplique`).
> 3. ✅ La récompense de parrainage est désormais créditée : `validerAbonnement()`
>    (demandes.service.ts) appelle `crediterRecompenseParrainage()` après création du
>    premier abonnement validé d'un bénéficiaire (vérifié via `prisma.abonnement.count()`
>    avant création). Constante `RECOMPENSE_PARRAINAGE_PAR_DEFAUT` ajoutée dans
>    fidelite.service.ts (paramétrable via `RECOMPENSE_PARRAINAGE_POINTS`).
> 4. ✅ `reprendreApresPause()` envoie désormais `typeEvenement: 'FinPause'` (nouvelle
>    valeur d'enum, ajoutée aussi côté backend `notifications.service.ts`) au lieu de
>    `'FinEssai'`.
> 7. ✅ UC-21 (upgrade) calcule désormais un vrai `montantAjustementProrata` (proratisé
>    sur les jours restants de la période en cours, basé sur `historiquePrix` des deux
>    types), au lieu d'un commentaire sans calcul. L'intégration du prélèvement reste
>    hors périmètre (prestataire de paiement externe).
>
> **⚠️ Comme le schéma Prisma a changé (nouveau champ + 3 nouvelles valeurs d'enum :
> `FinPause`, `EcartReconciliationDetecte`, `DowngradeApplique`), il faut régénérer une
> migration Prisma (`npx prisma migrate dev`) avant de relancer le backend.**
>
> **MISE À JOUR (session suivante) — bugs 5 et 6 corrigés :**
> 5. ✅ UC-09 (aiguillage de candidature) est désormais réellement implémenté :
>    `Gestionnaire.region` (nouveau champ, schema.prisma) est comparé à
>    `CandidatureGestionnaire.regionCandidat` (exclusion de la région du candidat), le
>    gestionnaire cooptant est exclu (conflit d'intérêts), et parmi les gestionnaires actifs
>    éligibles restants, `aiguillerCandidature()` (gestionnaires.service.ts) retient celui ayant
>    la charge de travail la plus faible (nombre d'`AffectationCandidature` au statut `Affectee`).
> 6. ✅ UC-12 (`reaffecterPortefeuille`) déplace désormais réellement, dans une transaction, tous
>    les bénéficiaires et toutes les demandes en attente de paiement rattachés au gestionnaire
>    source vers le gestionnaire cible, réaffecte les candidatures encore en cours de traitement
>    (tracées en `AffectationCandidature` statut `Exceptionnelle`), et notifie chaque bénéficiaire
>    déplacé (`ChangementGestionnaire`). Exposé en `POST
>    /v1/gestionnaires/:id/reaffecter-portefeuille` (Administrateur).
>    UC-13 (`signalerZonesSaturees`) compte désormais réellement, pour chaque `Zone`, le nombre de
>    bénéficiaires qui y sont rattachés (nouveau champ `Beneficiaire.zoneId`, schema.prisma) et le
>    compare à `Zone.seuilSaturation` ; toute zone en dépassement notifie les superviseurs actifs
>    (nouvelle valeur d'enum `ZoneSatureeSignalee`). Exposé aussi en `POST
>    /v1/zones/signaler-saturation` (Administrateur/Superviseur/Système), en plus de la tâche
>    hebdomadaire déjà câblée dans l'ordonnanceur.
>    Par cohérence, UC-18 (`souscrireDemande` → rattachement automatique d'une demande, qui
>    restait lui aussi simplifié — « prend un gestionnaire actif au hasard ») a été corrigé dans
>    la foulée : nouvelle fonction `rattacherGestionnaireAuto()` (demandes.service.ts) qui
>    conserve le gestionnaire déjà rattaché au bénéficiaire s'il en a un, sinon choisit parmi les
>    gestionnaires actifs de sa zone (via `Beneficiaire.zoneId` → `Zone.nom` comparé à
>    `Gestionnaire.region`) celui ayant la charge la plus faible (demandes `EnAttentePaiement`
>    déjà rattachées), avec repli sur l'ensemble des gestionnaires actifs si aucun n'est dans la
>    zone ; le choix est mémorisé sur `Beneficiaire.gestionnaireRattacheId`.
>    UC-19 (`reaffecterDemande`) notifie maintenant aussi le bénéficiaire concerné
>    (`ChangementGestionnaire`), par cohérence avec UC-12.
>
> **⚠️ Nouveau changement de schéma Prisma à régénérer en migration**
> (`npx prisma migrate dev`) avant de relancer le backend : `Gestionnaire.region` (String?),
> `Beneficiaire.zoneId` (String?, FK → `Zone`) et la valeur d'enum `ZoneSatureeSignalee` ajoutée à
> `TypeEvenementNotification`. Comme pour le changement de schéma précédent, cette régénération
> n'a pas pu être exécutée dans cette session (pas d'accès réseau aux binaires moteur Prisma, pas
> de base PostgreSQL connectée) — `prisma/migrations/` reste donc vide, à générer dans un
> environnement de développement normal. Le libellé Flutter correspondant à
> `ZoneSatureeSignalee` a été ajouté dans `mobile/lib/models/notification_item.dart`.
>
> Comme `Beneficiaire.zoneId` et `Gestionnaire.region` sont de nouveaux champs optionnels sans
> module de gestion dédié dans ce dépôt (la création de `Beneficiaire` reste hors périmètre, cf.
> module Authentification externe), il faudra les renseigner via un script de données/seed ou
> directement en base pour que l'aiguillage par zone (UC-09, UC-13, UC-18) produise des résultats
> autres que le repli par défaut (« aucun gestionnaire dans la zone » / « aucune zone saturée »).
>
> **PARTIE C (endpoints de lecture) — ✅ terminée :**
> - `GET /v1/abonnements/mine` (rôle Bénéficiaire) → `listerAbonnementsBeneficiaire`
>   (demandes.service.ts), route câblée dans `demandes.routes.ts`.
> - `GET /v1/demandes-abonnement/mine` (rôle Bénéficiaire) → `listerDemandesBeneficiaire`
>   (demandes.service.ts), route câblée dans `demandes.routes.ts`.
> - `GET /v1/gestionnaires/mon-portefeuille` (rôle Gestionnaire) →
>   `listerPortefeuilleGestionnaire` (gestionnaires.service.ts), route câblée dans
>   `gestionnaires.routes.ts`.
> - `GET /v1/fidelite/mon-solde` (rôle Bénéficiaire) → `consulterSoldeFidelite`
>   (fidelite.service.ts, renvoie `PointsFidelite` + `CodeParrainage`), route câblée dans
>   `fidelite.routes.ts`.
>
> **PARTIE D (endpoint dev/token) — ✅ terminée :**
> - `backend/src/modules/dev/dev.routes.ts` créé : `POST /v1/dev/token` reçoit
>   `{sub, role}` et renvoie `{ token }`, un JWT réellement signé avec `JWT_SECRET`
>   (valable 7 jours). Monté sous `/v1` dans `app.ts` uniquement si
>   `NODE_ENV !== 'production'`.
> - Documenté dans `backend/README.md` (section dédiée, avec avertissement explicite sur
>   son caractère temporaire et la nécessité de le retirer une fois un vrai module
>   Authentification intégré).
> - `mobile/lib/screens/login_screen.dart` adapté : appelle désormais réellement
>   `POST /v1/dev/token` via `ApiService.instance.post('/dev/token', ...)` au lieu de
>   fabriquer une fausse chaîne de jeton. Le jeton reçu est un vrai JWT accepté par le
>   middleware `authentifier` du backend.
>
> **PARTIE E (mobile Flutter) — en cours, partiellement faite :**
> - ✅ `lib/widgets/erreur_banniere.dart` créé (widget `ErreurBanniere` + fonction
>   `afficherErreurSnackBar`), le widget transverse demandé par la section « Transverse ».
> - ✅ `lib/main.dart` créé : `MultiProvider` + `SessionProvider`, `MaterialApp` avec
>   `AppTheme.theme`, `DemarrageScreen` qui affiche un splash tant que
>   `session.initialise` est faux puis redirige vers `OffresScreen` /
>   `PortefeuilleScreen` si connecté, sinon vers `LoginScreen`.
> - ✅ `lib/screens/beneficiaire/offres_screen.dart` créé : sert aussi de shell avec
>   `NavigationBar` (Offres / Mon abonnement / Fidélité / Notifications) ; l'onglet
>   Offres fait `GET /v1/types-abonnement`, affiche des cartes avec bouton « Choisir ».
> - ✅ `lib/screens/beneficiaire/souscription_screen.dart` créé : `POST
>   /v1/demandes-abonnement`, affiche le montant final, puis « Payer en ligne
>   maintenant » (`POST .../paiement-enligne` + en-tête `Idempotency-Key` généré
>   côté client) ou « Payer chez mon gestionnaire » (laisse la demande en attente).
> - ✅ `ApiService.post()` (api_service.dart) étendu avec un paramètre optionnel
>   `entetesSupplementaires` pour pouvoir envoyer l'en-tête `Idempotency-Key`.
>
> - ✅ `lib/screens/beneficiaire/mon_abonnement_screen.dart` créé (`MonAbonnementScreen`,
>   embarqué comme contenu d'onglet) : `GET /v1/abonnements/mine` + `GET
>   /v1/types-abonnement`, badge coloré selon le statut (§3.5), actions pause (slider
>   7–30j) / upgrade / downgrade (choix du nouveau type via dialog) / engagement annuel.
> - ✅ `lib/screens/beneficiaire/fidelite_screen.dart` créé (`FideliteScreen`, même
>   convention d'intégration) : `GET /v1/fidelite/mon-solde`, génération
>   (`POST /fidelite/parrainage/code`) et saisie (`POST /fidelite/parrainage/utiliser`)
>   de code de parrainage, conversion de points (`POST /fidelite/points/convertir`).
> - ✅ `lib/screens/beneficiaire/notifications_screen.dart` créé (`NotificationsScreen`,
>   même convention) : `GET /v1/notifications`, liste avec icône + `NotificationItem.libelle`.
> - ✅ `lib/models/notification_item.dart` complété : ajout des libellés pour `FinPause`,
>   `DowngradeApplique` et `EcartReconciliationDetecte` (nouvelles valeurs d'enum
>   ajoutées côté backend dans cette session) — le `FinEssai` et le `FinPause` étaient
>   auparavant confondus (cf. bug 4 de la PARTIE B), c'est corrigé.
> - ✅ `lib/screens/gestionnaire/portefeuille_screen.dart` créé : `GET
>   /v1/gestionnaires/mon-portefeuille`, liste des demandes rattachées avec statut,
>   bouton « Encaisser » sur les demandes `EnAttentePaiement` → `encaissement_screen.dart`.
> - ✅ `lib/screens/gestionnaire/encaissement_screen.dart` créé : formulaire
>   montant/méthode, géolocalisation automatique via `geolocator` (gestion des
>   permissions/service désactivé), `POST .../paiement-horsligne`, affichage du reçu
>   numérique retourné.
>
> - ✅ `mobile/README.md` créé : prérequis, étape **indispensable**
>   `flutter create . --platforms=android,ios` (android/ios toujours absents de ce
>   dépôt — aucun environnement Flutter n'est disponible dans cette session pour les
>   générer), permissions de géolocalisation à ajouter après coup, adresses
>   `ApiService.baseUrl` selon l'environnement, note sur `/dev/token`, structure du code.
>
> **PARTIE E considérée fonctionnellement complète** (tous les écrans listés dans le
> rapport NEXT_STEPS existent). Reste, pour une prochaine session :
> - Exécuter `flutter create .` puis `flutter pub get` et `flutter analyze` — **le code
>   n'a pu être compilé/vérifié dans cette session, aucun SDK Flutter n'étant
>   disponible ici** ; des erreurs de compilation mineures (imports, typos) restent
>   possibles et devront être corrigées à la première compilation réelle.
> - Ajouter les permissions de géolocalisation (cf. `mobile/README.md`).
> - Écrire des tests `flutter_test` sur les écrans principaux (cf. PARTIE F, toujours
>   aucun test mobile).
> - Tests d'intégration API→services→DB côté backend (cf. PARTIE F, toujours absents).

Contexte : projet de PFE/stage "Gestion des Abonnements" (ITDEV Space). Le
rapport complet `rapportfinal2eme_1.pdf` (fourni par l'utilisateur, à
redemander si besoin) est la référence fonctionnelle : 32 cas d'utilisation
(UC-01 à UC-32), modèle de données (dictionnaire §3.3.3), cycle de vie de
l'abonnement (machine à états §3.5), contrat d'API REST (§3.6), règles de
sécurité (§3.7) et tâches planifiées (§3.8).

Architecture : module backend autonome "Gestion des Abonnements" (Node.js /
Express / TypeScript / Prisma / PostgreSQL, architecture hexagonale) +
application mobile Flutter consommant son API REST. Le module Authentification,
la passerelle de paiement et le wallet/commissions sont explicitement **hors
périmètre** (délégués à des modules externes, cf. rapport §2.2.1).

---

## PARTIE A — CE QUI EST DÉJÀ FAIT

### A.1 Backend (`backend/`) — très avancé, qualité professionnelle

**Infrastructure / socle**
- `package.json` : dépendances complètes (express, @prisma/client, jsonwebtoken,
  zod, bullmq, ioredis, cors, uuid) + devDependencies (typescript, ts-node-dev,
  prisma, jest, ts-jest).
- `tsconfig.json`, `jest.config.js`, `.env.example`, `.gitignore`, `README.md`
  (déjà rédigé, décrit install/démarrage/structure/tests).
- `prisma/schema.prisma` : **schéma de données quasiment complet**, couvrant
  tout le dictionnaire de données du rapport (§3.3.3) : `TypeAbonnement`,
  `HistoriquePrix`, `Promotion`, `Zone`, `Administrateur`, `Superviseur`,
  `Gestionnaire` (avec mentorat récursif `mentorId`/`filleuls`),
  `Beneficiaire`, `CandidatureGestionnaire`, `NoteCandidature`,
  `AffectationCandidature`, `DemandeAbonnement`, `Paiement`, `Reconciliation`,
  `Abonnement`, `PauseAbonnement`, `PointsFidelite`, `CodeParrainage`,
  `Parrainage`, `AbonnementGroupe`, `MembreGroupe`, `Notification`, avec tous
  les enums correspondants. Aucune migration Prisma n'a encore été générée
  (dossier `prisma/migrations/` inexistant) — ce sera la toute première.
- `src/prisma.ts` : client Prisma partagé.
- `src/app.ts` : assemblage Express, CORS, JSON, route `GET /v1/health`,
  montage des 5 routeurs sous `/v1`, 404 générique, gestionnaire d'erreurs
  global.
- `src/index.ts` : point d'entrée, démarre le serveur + l'ordonnanceur.
- `src/common/middleware/auth.ts` : `authentifier` (vérifie le JWT porteur,
  remplit `req.auth = {sub, role}`) + `autoriser(...roles)` (contrôle d'accès
  basé sur les rôles, cf. §3.7). Fonctionnel et conforme au rapport.
- `src/common/middleware/errorHandler.ts` : classe `ErreurMetier` + middleware
  qui transforme toute erreur en JSON structuré `{code, message, horodatage}`
  sans exposer de détail technique (conforme §3.6.3).
- `src/common/utils/pagination.ts` : `lirePagination` (params `page`/`taille`)
  + `envelopperCollection` (réponse enveloppée avec métadonnées).

**Service Offres & Tarification** (`src/modules/offres/`) — UC-01 à UC-04
- `creerTypeAbonnement`, `modifierTypeAbonnement`, `archiverTypeAbonnement`,
  `listerTypesAbonnement` (paginé), `creerPromotion`,
  `trouverMeilleurePromotion` (sélectionne la remise la plus avantageuse parmi
  les promotions valides à la date courante — utilisée par le service
  Demandes).
- Routes : `GET/POST /types-abonnement`, `PATCH /types-abonnement/:id`,
  `POST /types-abonnement/:id/archiver`, `POST /promotions`. Rôle
  `Administrateur` requis sur les mutations.

**Service Gestionnaires & Candidatures** (`src/modules/gestionnaires/`) —
UC-05 à UC-13, UC-23, UC-24
- `deposerCandidature` (UC-06/07, directe/spontanée/cooptation),
  `prefiltrerEtNoterCandidature` (UC-08, score sur 100 points avec le barème
  à 8 critères pondérés du rapport : identité 10, ancienneté 10, régularité
  de paiement 15, motivation 15, expérience 15, parrainages 10,
  disponibilité 15, zone 10 ; seuil de recevabilité = 60/100),
  `aiguillerCandidature` (UC-09, simplifié : prend le premier gestionnaire
  actif disponible — **le critère réel "autre région que le candidat" n'est
  pas implémenté**, cf. partie B), `enregistrerAvisCandidature` (UC-10),
  `validerCandidature` (UC-11, crée le compte `Gestionnaire` en statut
  `Stagiaire` avec mentorat), `creerCompteGestionnaireDirect` (UC-05),
  `reaffecterPortefeuille` (UC-12, **squelette minimal**, ne déplace aucune
  donnée réelle — cf. partie B), `signalerZonesSaturees` (UC-13, **ne compte
  pas réellement les bénéficiaires par zone** — point d'extension explicite),
  `consulterIndicateursMentorat` (UC-23), `certifierGestionnaireStagiaire`
  (UC-24, seuils de certification câblés en dur : tauxValidation≥0.9,
  ecartsReconciliation≤1, délaiMoyen≤24h).
- Routes : `POST /candidatures`, `GET /candidatures/:id/score`,
  `POST /candidatures/:id/avis`, `POST /candidatures/:id/decision`,
  `POST /gestionnaires`, `POST /gestionnaires/:id/certifier`.

**Service Demandes & Paiements** (`src/modules/demandes/`) — UC-14 à UC-22
- `souscrireDemande` (UC-14, calcule le montant final avec la meilleure
  promo, rattache automatiquement un gestionnaire actif — **rattachement
  simplifié, pas de vraie logique de zone géographique**, expiration à +48h),
  `payerEnLigne` (UC-15, **simule une confirmation immédiate**, l'intégration
  bas niveau avec le prestataire étant hors périmètre), `encaisserHorsLigne`
  (UC-16, génère un `recuNumeriqueRef`, stocke géolocalisation),
  `confirmerEncaissementHorsLigne` (UC-20 côté hors-ligne),
  `reconcilierEncaissements` (UC-17, compare montants déclarés/validés pour
  un gestionnaire sur une journée — **fonction correcte mais jamais appelée
  automatiquement**, cf. bug A.4 ci-dessous), `reaffecterDemande` (UC-19),
  `validerAbonnement` (UC-20, active l'abonnement, calcule la date
  d'expiration selon la durée du type — **ne crédite pas la récompense de
  parrainage**, cf. bug ci-dessous), `upgraderAbonnement` (UC-21, change le
  type immédiatement — **calcul du solde au prorata non implémenté, juste un
  commentaire**), `downgraderAbonnement` (UC-22, **ne persiste rien du tout**,
  cf. bug ci-dessous).
- Routes : `POST /demandes-abonnement`, `POST
  /demandes-abonnement/:id/paiement-enligne`, `POST
  /demandes-abonnement/:id/paiement-horsligne`, `POST
  /paiements/:id/confirmer`, `POST /reconciliations`, `POST
  /demandes-abonnement/:id/reaffecter`, `POST /abonnements/:id/upgrade`,
  `POST /abonnements/:id/downgrade`.

**Service Fidélisation & Avantages** (`src/modules/fidelite/`) — UC-25 à UC-31
- `activerEssaiGratuit` (UC-25), `souscrireEngagementAnnuel` (UC-26),
  `convertirPointsFidelite` (UC-27), `genererCodeParrainagePourBeneficiaire`
  (UC-28), `souscrireAvecCodeParrainage` (UC-29, vérifie unicité,
  anti-auto-parrainage, code déjà utilisé), `crediterRecompenseParrainage`
  (fonction prête, **jamais appelée** — cf. bug ci-dessous), `mettreEnPause`
  (UC-30, vérifie durée 7–30j et limite de 2 pauses/an), `souscrireAbonnementGroupe`
  + `ajouterMembreGroupe` (UC-31, vérifie le nombre de places).
- Routes : `POST /abonnements/:id/essai`, `POST
  /abonnements/:id/engagement-annuel`, `POST /fidelite/points/convertir`,
  `POST /fidelite/parrainage/code`, `POST /fidelite/parrainage/utiliser`,
  `POST /abonnements/:id/pause`, `POST /abonnements-groupes`, `POST
  /abonnements-groupes/:id/membres`.

**Service Notifications (transverse)** (`src/modules/notifications/`) — UC-32
- `envoyerNotification` (trace l'évènement, **envoi réel email/SMS/push non
  implémenté** — point d'extension assumé et documenté), `listerNotifications`
  (paginé, par destinataire).
- Route : `GET /notifications?destinataire=`.

**Ordonnanceur** (`src/jobs/scheduler.ts`) — §3.8 du rapport, BullMQ + Redis
- Les 9 tâches planifiées sont bien déclarées avec leur fréquence exacte
  (toutes les 15 min / quotidien / hebdomadaire) : `expirerDemandesDepassees`,
  `envoyerRappelsJ3`, `basculerEnGrace`, `expirerDefinitivement`,
  `traiterFinPeriodeEssai`, `reconcilierTousLesGestionnaires` (**bug, ne fait
  rien d'utile**), `reprendreApresPause` (**bug, mauvais type de
  notification**), `signalerZonesSaturees` (délègue au service, lui-même
  incomplet), `declencherEvaluationsMentorat` (liste seulement, n'évalue rien
  automatiquement — cohérent avec UC-24 qui est déclenché manuellement/par
  API).

**Tests** (`src/__tests__/regles-metier.test.ts`)
- Tests unitaires **purs** (sans DB) sur le calcul du score de candidature
  (UC-08) et les limites de pause (UC-30). Aucun test d'intégration
  API→services→base de données n'existe (le rapport §4.6 les mentionne comme
  faits avec Jest, mais ils ne sont pas dans ce dépôt).

### A.2 Mobile (`mobile/`) — très incomplet, ne compile pas en l'état

- `pubspec.yaml` : dépendances posées (http, provider, intl,
  shared_preferences, geolocator, cupertino_icons).
- `lib/theme/app_theme.dart` : thème Material 3 complet (couleurs bleu marine
  / or, conforme aux maquettes du rapport Figure 4.2).
- `lib/services/api_service.dart` : client HTTP générique complet (get/post/
  patch, gestion du jeton JWT persistant via `shared_preferences`,
  transformation des erreurs API en `ApiException` structurée). **Prêt à
  l'emploi.**
- `lib/services/session_provider.dart` : `ChangeNotifier` gérant la session
  (profil Bénéficiaire/Gestionnaire, id utilisateur). **Prêt à l'emploi**,
  mais actuellement alimenté par un jeton **fictif** (cf. partie B.3).
- `lib/models/` : 4 modèles (`Abonnement`, `DemandeAbonnement`,
  `NotificationItem`, `TypeAbonnement`) avec `fromJson` cohérents avec les
  DTOs du backend. **Prêts à l'emploi.**
- `lib/screens/login_screen.dart` : écran de connexion complet (choix du
  profil via `SegmentedButton`, formulaire email/mot de passe) mais simule la
  connexion avec une fausse chaîne de jeton, et **référence deux écrans qui
  n'existent pas** (`screens/beneficiaire/offres_screen.dart` et
  `screens/gestionnaire/portefeuille_screen.dart`).
- **Rien d'autre n'existe** : pas de `lib/main.dart`, pas de dossier
  `android/` ni `ios/`, aucun écran métier (offres, souscription, paiement,
  mon abonnement, fidélité, notifications, portefeuille, encaissement), aucun
  test Flutter (`flutter_test` déclaré en dev-dependency mais aucun fichier de
  test).

### A.3 Explicitement hors périmètre du projet (ne pas essayer de combler)

Conforme au rapport §2.2.1 : module Authentification réel (rôles/JWT émis par
un vrai IdP), intégration bas niveau avec un prestataire de paiement, gestion
du portefeuille interne (wallet) et répartition des commissions. Le back-office
administrateur web (mentionné au rapport comme interface séparée, §4.3/4.4)
n'est pas non plus présent dans ce dépôt (seulement l'API qu'il consommerait) ;
il n'a pas été demandé de le construire.

---

## PARTIE B — BUGS CONCRETS À CORRIGER EN PRIORITÉ (backend)

1. **`reconcilierTousLesGestionnaires()` (scheduler.ts) ne réconcilie rien** :
   elle fait `return gestionnaires.length` sans appeler
   `reconcilierEncaissements`. Corriger : boucler sur les gestionnaires actifs
   et appeler `reconcilierEncaissements(gestionnaireId, new Date())` pour
   chacun ; notifier le superviseur si `statutAlerte === 'EcartDetecte'`.

2. **UC-22 (downgrade) non persisté** : `downgraderAbonnement()` renvoie un
   message sans rien enregistrer. Il faut : (a) ajouter
   `typeAbonnementIdPlanifie String?` (+ relation) sur `Abonnement` dans
   `prisma/schema.prisma` ; (b) le faire persister dans
   `downgraderAbonnement` ; (c) l'appliquer réellement à l'échéance (dans le
   scheduler, avant `basculerEnGrace` : pour les abonnements dont
   `typeAbonnementIdPlanifie` est renseigné et `dateExpiration` dépassée,
   basculer `typeAbonnementId`, recalculer une nouvelle période, vider le
   champ planifié).

3. **Récompense de parrainage jamais créditée** : `crediterRecompenseParrainage`
   existe mais n'est appelée nulle part. L'invoquer depuis `validerAbonnement`
   (demandes.service.ts) après la création du premier abonnement d'un
   bénéficiaire filleul (vérifier que c'est bien son premier abonnement
   validé). Définir une constante de récompense paramétrable.

4. **Notification de reprise de pause incorrecte** : `reprendreApresPause()`
   envoie un évènement `FinEssai` au lieu d'un type dédié. Ajouter `FinPause`
   à l'enum `TypeEvenementNotification` (schema.prisma +
   `notifications.service.ts` + mapping `libelle` côté Flutter) et l'utiliser
   ici.

5. ✅ **CORRIGÉ** (cf. mise à jour en tête de fichier). ~~**Aiguillage de
   candidature simplifié** (UC-09) : ne vérifie ni la certification du
   gestionnaire, ni l'exclusion de la région du candidat, ni la charge de
   travail — prend juste "un gestionnaire actif au hasard". À enrichir si le
   temps le permet (nécessite de modéliser le rattachement
   gestionnaire↔zone, absent du schéma actuel).~~

6. ✅ **CORRIGÉ** (cf. mise à jour en tête de fichier). ~~**`reaffecterPortefeuille`
   (UC-12) et `signalerZonesSaturees` (UC-13)** : squelettes qui ne
   déplacent/ne comptent rien réellement, faute d'un lien explicite
   bénéficiaire↔zone/gestionnaire exploitable dans le schéma actuel (le champ
   `gestionnaireRattacheId` existe sur `Beneficiaire` mais rien ne relie un
   `Beneficiaire` à une `Zone`). À concevoir si on veut aller plus loin :
   ajouter une relation `Beneficiaire.zoneId` par exemple.~~

7. **Upgrade sans calcul de prorata réel** (UC-21) : le commentaire dans le
   code dit "calcul du solde au prorata (simplifié)" mais aucun calcul n'est
   fait, le type est juste changé immédiatement sans ajustement financier.

## PARTIE C — ENDPOINTS DE LECTURE MANQUANTS POUR LE MOBILE

À ajouter (le rapport présente son tableau d'endpoints §3.6.2 comme non
exhaustif) :
- `GET /v1/abonnements/mine` (rôle Bénéficiaire).
- `GET /v1/demandes-abonnement/mine` (rôle Bénéficiaire).
- `GET /v1/gestionnaires/mon-portefeuille` (rôle Gestionnaire).
- `GET /v1/fidelite/mon-solde` (rôle Bénéficiaire) → `PointsFidelite` +
  `CodeParrainage` s'il existe.

## PARTIE D — ENDPOINT "DEV/TOKEN" INDISPENSABLE POUR TESTER DE BOUT EN BOUT

`login_screen.dart` fabrique aujourd'hui une fausse chaîne comme jeton, qui
sera rejetée par `authentifier` (ce n'est pas un JWT signé). Comme le module
Authentification réel est hors périmètre et absent du dépôt, ajouter un
endpoint strictement dev-only (`backend/src/modules/dev/dev.routes.ts`,
monté sous `/v1` dans `app.ts` uniquement si `NODE_ENV !== 'production'`) qui
reçoit `{sub, role}` et renvoie un vrai JWT signé avec `JWT_SECRET`. Adapter
ensuite `login_screen.dart` pour l'appeler au lieu de fabriquer une chaîne.
Documenter dans le README que cet endpoint doit disparaître une fois un vrai
module Authentification intégré.

## PARTIE E — MOBILE FLUTTER : TOUT RESTE À CONSTRUIRE

Pas de `main.dart`, pas de dossiers `android/`/`ios/` (à régénérer avec
`flutter create .` une fois les sources en place). Écrans à créer :

**`lib/main.dart`** — `MultiProvider` avec `SessionProvider`, `MaterialApp`
avec `AppTheme.theme`, logique de démarrage : tant que `session.initialise`
est faux afficher un splash ; une fois initialisé, rediriger vers l'écran
d'accueil du bon profil si `session.estConnecte`, sinon vers `LoginScreen`.

**`lib/screens/beneficiaire/`**
- `offres_screen.dart` — `GET /v1/types-abonnement`, cartes offres + bouton
  "Choisir" → `souscription_screen.dart`. Navigation inférieure vers Mon
  abonnement / Fidélité / Notifications.
- `souscription_screen.dart` — `POST /v1/demandes-abonnement`, affiche le
  montant final, puis choix "Payer en ligne maintenant" (`POST
  .../paiement-enligne` avec en-tête `Idempotency-Key`) ou "Payer chez mon
  gestionnaire" (laisse la demande en attente).
- `mon_abonnement_screen.dart` — `GET /v1/abonnements/mine`, statut avec
  badge coloré selon le cycle de vie (§3.5), actions pause / upgrade /
  downgrade / engagement annuel.
- `fidelite_screen.dart` — `GET /v1/fidelite/mon-solde` (à créer), génération
  et saisie de code de parrainage, conversion de points.
- `notifications_screen.dart` — `GET /v1/notifications`, liste avec
  `NotificationItem.libelle`.

**`lib/screens/gestionnaire/`**
- `portefeuille_screen.dart` — `GET /v1/gestionnaires/mon-portefeuille` (à
  créer), liste des demandes rattachées, bouton "Encaisser" sur les demandes
  `EnAttentePaiement`.
- `encaissement_screen.dart` — formulaire montant/méthode, géolocalisation
  automatique via `geolocator`, appel à `POST .../paiement-horsligne`,
  affichage du reçu numérique retourné.

**Transverse** : widget de bannière d'erreur réutilisable pour les
`ApiException` ; vérifier `ApiService.baseUrl` selon l'émulateur/appareil ;
créer `mobile/README.md` (absent) avec instructions `flutter pub get` /
`flutter run`.

## PARTIE F — POUR FINIR

- Une fois le mobile fonctionnel, ajouter des tests sur les règles corrigées
  (downgrade appliqué à l'échéance, crédit de parrainage).
- Documenter `/dev/token` et son caractère temporaire dans `backend/README.md`.
- Si le temps le permet : tests d'intégration API→services→DB (mentionnés au
  rapport §4.6 mais absents du dépôt), tests `flutter_test` sur les écrans
  principaux.
