-- ============================================================================
-- Migration initiale, écrite à la main pour reproduire fidèlement le schéma
-- décrit dans prisma/schema.prisma.
--
-- AVERTISSEMENT IMPORTANT : cette migration a été rédigée manuellement, sans
-- accès à une base PostgreSQL ni au moteur Prisma (environnement sans accès
-- réseau). Elle n'a donc PAS pu être validée par `prisma migrate dev` ni
-- comparée à la sortie réelle du moteur Prisma. Avant tout déploiement :
--   1. Lancer `npx prisma migrate dev` dans un environnement normal
--      (accès réseau + PostgreSQL disponible) : si cette migration est déjà
--      présente dans prisma/migrations/, Prisma comparera le schéma qui en
--      résulterait à prisma/schema.prisma et signalera toute divergence
--      (`npx prisma migrate diff` peut aussi être utilisé pour un contrôle
--      sans appliquer quoi que ce soit).
--   2. En cas de divergence détectée, le plus sûr est de supprimer ce
--      dossier et de laisser Prisma régénérer la migration automatiquement
--      (`npx prisma migrate dev --name init` sur une base vide) plutôt que
--      de corriger ce fichier à la main.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

CREATE TYPE "DureeOffre" AS ENUM ('Mensuel', 'Trimestriel', 'Annuel');
CREATE TYPE "StatutOffre" AS ENUM ('Actif', 'Archive');
CREATE TYPE "TypeRemise" AS ENUM ('Pourcentage', 'MontantFixe');
CREATE TYPE "ConditionApplication" AS ENUM ('PremiereSouscription', 'OperationLimitee', 'PalierFidelite');
CREATE TYPE "PalierFidelite" AS ENUM ('Standard', 'Bronze', 'Argent', 'Or');
CREATE TYPE "Portee" AS ENUM ('Nationale', 'Ciblee');
CREATE TYPE "TypeZone" AS ENUM ('Geographique', 'Secteur');
CREATE TYPE "StatutSuperviseur" AS ENUM ('Actif', 'Inactif');
CREATE TYPE "StatutGestionnaire" AS ENUM ('Actif', 'Inactif', 'Stagiaire');
CREATE TYPE "VoieAcces" AS ENUM ('Directe', 'Spontanee', 'Cooptation');
CREATE TYPE "StatutCandidature" AS ENUM ('EnPrefiltrage', 'Recevable', 'Bloquee', 'Acceptee', 'Refusee', 'Ajournee');
CREATE TYPE "StatutAffectation" AS ENUM ('Affectee', 'EnAttente', 'Exceptionnelle');
CREATE TYPE "TypeActeurAudit" AS ENUM ('Gestionnaire', 'Superviseur', 'Administrateur', 'Systeme');
CREATE TYPE "StatutDemande" AS ENUM ('EnAttentePaiement', 'Expiree', 'Validee');
CREATE TYPE "ModePaiement" AS ENUM ('EnLigne', 'HorsLigne');
CREATE TYPE "StatutConfirmationPaiement" AS ENUM ('Confirme', 'Echoue', 'EnAttente');
CREATE TYPE "StatutAlerteReconciliation" AS ENUM ('Ok', 'EcartDetecte');
CREATE TYPE "StatutAbonnement" AS ENUM ('Essai', 'EnAttentePaiement', 'Actif', 'Pause', 'RappelEnvoye', 'Grace', 'Expire', 'Annule');
CREATE TYPE "FormuleAbonnement" AS ENUM ('Mensuelle', 'Annuelle');
CREATE TYPE "TypeEvenementNotification" AS ENUM (
  'RappelJ3', 'ConfirmationPaiement', 'EchecPaiement', 'ChangementGestionnaire',
  'FinEssai', 'FinPause', 'RecompenseParrainage', 'EcartReconciliationDetecte',
  'DowngradeApplique', 'ZoneSatureeSignalee',
  'CertificationGestionnaire', 'ProlongationMentorat', 'ZoneScindee',
  'MentoratClosSansCertification'
);
CREATE TYPE "CanalNotification" AS ENUM ('Email', 'SMS', 'Push');
CREATE TYPE "StatutEnvoiNotification" AS ENUM ('Envoyee', 'Echouee');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE "type_abonnement" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "avantages" TEXT[],
    "duree" "DureeOffre" NOT NULL,
    "statut" "StatutOffre" NOT NULL DEFAULT 'Actif',
    "essaiGratuitJours" INTEGER,
    CONSTRAINT "type_abonnement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "historique_prix" (
    "id" TEXT NOT NULL,
    "typeAbonnementId" TEXT NOT NULL,
    "montant" DECIMAL(10,2) NOT NULL,
    "devise" VARCHAR(3) NOT NULL,
    "dateDebutValidite" TIMESTAMP(3) NOT NULL,
    "dateFinValidite" TIMESTAMP(3),
    CONSTRAINT "historique_prix_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "promotion" (
    "id" TEXT NOT NULL,
    "typeRemise" "TypeRemise" NOT NULL,
    "valeur" DECIMAL(10,2) NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3) NOT NULL,
    "conditionApplication" "ConditionApplication" NOT NULL,
    "codePromo" TEXT,
    "palierFideliteRequis" "PalierFidelite",
    "portee" "Portee" NOT NULL,
    CONSTRAINT "promotion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "zone" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" "TypeZone" NOT NULL,
    "seuilSaturation" INTEGER NOT NULL,
    CONSTRAINT "zone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "administrateur" (
    "id" TEXT NOT NULL,
    "identite" TEXT NOT NULL,
    CONSTRAINT "administrateur_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "superviseur" (
    "id" TEXT NOT NULL,
    "identite" TEXT NOT NULL,
    "statut" "StatutSuperviseur" NOT NULL DEFAULT 'Actif',
    CONSTRAINT "superviseur_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "gestionnaire" (
    "id" TEXT NOT NULL,
    "identite" TEXT NOT NULL,
    "statut" "StatutGestionnaire" NOT NULL DEFAULT 'Stagiaire',
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "superviseurId" TEXT,
    "mentorId" TEXT,
    "dateFinMentorat" TIMESTAMP(3),
    "nbProlongationsMentorat" INTEGER NOT NULL DEFAULT 0,
    "recompenseMentoratTotale" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "region" TEXT,
    CONSTRAINT "gestionnaire_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "beneficiaire" (
    "id" TEXT NOT NULL,
    "palierFidelite" "PalierFidelite" NOT NULL DEFAULT 'Standard',
    "gestionnaireRattacheId" TEXT,
    "zoneId" TEXT,
    CONSTRAINT "beneficiaire_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "candidature_gestionnaire" (
    "id" TEXT NOT NULL,
    "beneficiaireId" TEXT NOT NULL,
    "voieAcces" "VoieAcces" NOT NULL,
    "gestionnaireCooptantId" TEXT,
    "dateDepot" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statut" "StatutCandidature" NOT NULL DEFAULT 'EnPrefiltrage',
    "scoreGlobal" INTEGER,
    "regionCandidat" TEXT NOT NULL,
    CONSTRAINT "candidature_gestionnaire_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "note_candidature" (
    "id" TEXT NOT NULL,
    "candidatureId" TEXT NOT NULL,
    "critere" TEXT NOT NULL,
    "noteBrute" DECIMAL(5,2) NOT NULL,
    "poids" DECIMAL(5,2) NOT NULL,
    "noteFinale" DECIMAL(5,2) NOT NULL,
    CONSTRAINT "note_candidature_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "affectation_candidature" (
    "id" TEXT NOT NULL,
    "candidatureId" TEXT NOT NULL,
    "gestionnaireTraitantId" TEXT,
    "dateAffectation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "motif" TEXT NOT NULL,
    "statut" "StatutAffectation" NOT NULL,
    "validationAdminId" TEXT,
    "dateValidation" TIMESTAMP(3),
    "commentaireValidation" TEXT,
    CONSTRAINT "affectation_candidature_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal_audit" (
    "id" TEXT NOT NULL,
    "acteurId" TEXT NOT NULL,
    "typeActeur" "TypeActeurAudit" NOT NULL,
    "action" TEXT NOT NULL,
    "cibleType" TEXT NOT NULL,
    "cibleId" TEXT,
    "motif" TEXT,
    "horodatage" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "journal_audit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "demande_abonnement" (
    "id" TEXT NOT NULL,
    "beneficiaireId" TEXT NOT NULL,
    "typeAbonnementId" TEXT NOT NULL,
    "promotionAppliqueeId" TEXT,
    "montantFinal" DECIMAL(10,2) NOT NULL,
    "statut" "StatutDemande" NOT NULL DEFAULT 'EnAttentePaiement',
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpirationDemande" TIMESTAMP(3) NOT NULL,
    "gestionnaireRattacheId" TEXT,
    CONSTRAINT "demande_abonnement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "paiement" (
    "id" TEXT NOT NULL,
    "demandeId" TEXT NOT NULL,
    "mode" "ModePaiement" NOT NULL,
    "montant" DECIMAL(10,2) NOT NULL,
    "methode" TEXT NOT NULL,
    "gestionnaireEncaisseurId" TEXT,
    "dateEncaissement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geolocalisationLat" DOUBLE PRECISION,
    "geolocalisationLng" DOUBLE PRECISION,
    "recuNumeriqueRef" TEXT,
    "statutConfirmation" "StatutConfirmationPaiement" NOT NULL DEFAULT 'EnAttente',
    CONSTRAINT "paiement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reconciliation" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "gestionnaireId" TEXT NOT NULL,
    "montantDeclare" DECIMAL(10,2) NOT NULL,
    "montantValide" DECIMAL(10,2) NOT NULL,
    "ecart" DECIMAL(10,2) NOT NULL,
    "statutAlerte" "StatutAlerteReconciliation" NOT NULL,
    CONSTRAINT "reconciliation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "abonnement" (
    "id" TEXT NOT NULL,
    "beneficiaireId" TEXT NOT NULL,
    "typeAbonnementId" TEXT NOT NULL,
    "typeAbonnementIdPlanifie" TEXT,
    "dateDebut" TIMESTAMP(3),
    "dateExpiration" TIMESTAMP(3),
    "statut" "StatutAbonnement" NOT NULL DEFAULT 'Essai',
    "formule" "FormuleAbonnement" NOT NULL,
    "engagement" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "abonnement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "pause_abonnement" (
    "id" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dureeJours" INTEGER NOT NULL,
    "dateFinPrevue" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "pause_abonnement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "points_fidelite" (
    "id" TEXT NOT NULL,
    "beneficiaireId" TEXT NOT NULL,
    "solde" INTEGER NOT NULL DEFAULT 0,
    "palierActuel" "PalierFidelite" NOT NULL DEFAULT 'Standard',
    CONSTRAINT "points_fidelite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "code_parrainage" (
    "code" VARCHAR(12) NOT NULL,
    "beneficiaireId" TEXT NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "code_parrainage_pkey" PRIMARY KEY ("code")
);

CREATE TABLE "parrainage" (
    "id" TEXT NOT NULL,
    "codeId" TEXT NOT NULL,
    "filleulId" TEXT NOT NULL,
    "dateValidation" TIMESTAMP(3),
    "recompense" DECIMAL(10,2),
    CONSTRAINT "parrainage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "abonnement_groupe" (
    "id" TEXT NOT NULL,
    "payeurPrincipalId" TEXT NOT NULL,
    "typeAbonnementId" TEXT NOT NULL,
    "nbPlaces" INTEGER NOT NULL,
    CONSTRAINT "abonnement_groupe_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "membre_groupe" (
    "id" TEXT NOT NULL,
    "abonnementGroupeId" TEXT NOT NULL,
    "beneficiaireSecondaireId" TEXT NOT NULL,
    "dateAjout" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "membre_groupe_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification" (
    "id" TEXT NOT NULL,
    "destinataireId" TEXT NOT NULL,
    "typeEvenement" "TypeEvenementNotification" NOT NULL,
    "canal" "CanalNotification" NOT NULL,
    "dateEnvoi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statutEnvoi" "StatutEnvoiNotification" NOT NULL,
    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- ---------------------------------------------------------------------------
-- Index uniques (correspondant aux @unique / @id du schéma)
-- ---------------------------------------------------------------------------

CREATE UNIQUE INDEX "type_abonnement_nom_key" ON "type_abonnement"("nom");
CREATE UNIQUE INDEX "promotion_codePromo_key" ON "promotion"("codePromo");
CREATE UNIQUE INDEX "points_fidelite_beneficiaireId_key" ON "points_fidelite"("beneficiaireId");
CREATE UNIQUE INDEX "code_parrainage_beneficiaireId_key" ON "code_parrainage"("beneficiaireId");
CREATE UNIQUE INDEX "parrainage_filleulId_key" ON "parrainage"("filleulId");
CREATE UNIQUE INDEX "affectation_candidature_candidatureId_key" ON "affectation_candidature"("candidatureId");

-- Index non uniques déclarés explicitement (@@index) sur journal_audit
CREATE INDEX "journal_audit_cibleType_cibleId_idx" ON "journal_audit"("cibleType", "cibleId");
CREATE INDEX "journal_audit_acteurId_idx" ON "journal_audit"("acteurId");

-- ---------------------------------------------------------------------------
-- Clés étrangères
--
-- NB : seules les relations explicitement déclarées avec `@relation(...)` dans
-- schema.prisma donnent lieu à une contrainte FK ici. Plusieurs colonnes qui
-- ressemblent à des clés étrangères (ex. beneficiaireId, gestionnaireRattacheId,
-- gestionnaireTraitantId, gestionnaireEncaisseurId, promotionAppliqueeId...)
-- sont volontairement de simples colonnes sans contrainte dans le schéma actuel
-- (références "légères" vers des entités gérées par le module Authentification,
-- hors périmètre — cf. §2.2.1 du rapport) : elles ne sont donc PAS converties
-- en FK ici, pour rester fidèle au schéma Prisma tel qu'il est écrit.
-- ---------------------------------------------------------------------------

ALTER TABLE "historique_prix" ADD CONSTRAINT "historique_prix_typeAbonnementId_fkey"
    FOREIGN KEY ("typeAbonnementId") REFERENCES "type_abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "gestionnaire" ADD CONSTRAINT "gestionnaire_superviseurId_fkey"
    FOREIGN KEY ("superviseurId") REFERENCES "superviseur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "gestionnaire" ADD CONSTRAINT "gestionnaire_mentorId_fkey"
    FOREIGN KEY ("mentorId") REFERENCES "gestionnaire"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "beneficiaire" ADD CONSTRAINT "beneficiaire_zoneId_fkey"
    FOREIGN KEY ("zoneId") REFERENCES "zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "note_candidature" ADD CONSTRAINT "note_candidature_candidatureId_fkey"
    FOREIGN KEY ("candidatureId") REFERENCES "candidature_gestionnaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "affectation_candidature" ADD CONSTRAINT "affectation_candidature_candidatureId_fkey"
    FOREIGN KEY ("candidatureId") REFERENCES "candidature_gestionnaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "demande_abonnement" ADD CONSTRAINT "demande_abonnement_typeAbonnementId_fkey"
    FOREIGN KEY ("typeAbonnementId") REFERENCES "type_abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "paiement" ADD CONSTRAINT "paiement_demandeId_fkey"
    FOREIGN KEY ("demandeId") REFERENCES "demande_abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_typeAbonnementId_fkey"
    FOREIGN KEY ("typeAbonnementId") REFERENCES "type_abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_typeAbonnementIdPlanifie_fkey"
    FOREIGN KEY ("typeAbonnementIdPlanifie") REFERENCES "type_abonnement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "pause_abonnement" ADD CONSTRAINT "pause_abonnement_abonnementId_fkey"
    FOREIGN KEY ("abonnementId") REFERENCES "abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "parrainage" ADD CONSTRAINT "parrainage_codeId_fkey"
    FOREIGN KEY ("codeId") REFERENCES "code_parrainage"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "abonnement_groupe" ADD CONSTRAINT "abonnement_groupe_typeAbonnementId_fkey"
    FOREIGN KEY ("typeAbonnementId") REFERENCES "type_abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "membre_groupe" ADD CONSTRAINT "membre_groupe_abonnementGroupeId_fkey"
    FOREIGN KEY ("abonnementGroupeId") REFERENCES "abonnement_groupe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
