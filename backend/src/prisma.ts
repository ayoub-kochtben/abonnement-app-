import { PrismaClient } from '@prisma/client';

// Instance unique du client Prisma (couche Accès aux Données)
export const prisma = new PrismaClient();
