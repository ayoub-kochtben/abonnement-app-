CREATE TYPE "RoleCompte" AS ENUM ('Administrateur', 'Superviseur');
CREATE TABLE "compte_acces" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "motDePasse" TEXT NOT NULL,
  "nomComplet" TEXT NOT NULL,
  "role" "RoleCompte" NOT NULL,
  "acteurId" TEXT NOT NULL,
  "actif" BOOLEAN NOT NULL DEFAULT true,
  "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "compte_acces_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "compte_acces_email_key" ON "compte_acces"("email");
CREATE UNIQUE INDEX "compte_acces_acteurId_key" ON "compte_acces"("acteurId");
