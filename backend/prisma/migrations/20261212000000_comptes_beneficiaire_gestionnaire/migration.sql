-- Phase 1 : sécuriser le login pour les 4 acteurs (pas seulement Administrateur/Superviseur).
-- CompteAcces (email + mot de passe hashé) devient utilisable pour un Beneficiaire ou un
-- Gestionnaire aussi, afin que POST /v1/auth/login puisse remplacer POST /v1/dev/token
-- (qui n'effectuait aucune vérification réelle de mot de passe) pour ces deux profils.
ALTER TYPE "RoleCompte" ADD VALUE 'Beneficiaire';
ALTER TYPE "RoleCompte" ADD VALUE 'Gestionnaire';
