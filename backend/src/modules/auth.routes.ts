import { Router } from 'express';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';

const router = Router();
const scrypt = promisify(scryptCallback);
const secret = process.env.JWT_SECRET || 'dev-secret';

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}
async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

const ROLES_INSCRIPTION = ['Administrateur', 'Superviseur', 'Beneficiaire', 'Gestionnaire'];

router.post('/auth/register', async (req, res, next) => {
  try {
    const { email, password, name, role, adminInviteCode, gestionnaireId } = req.body ?? {};
    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    const fullName = String(name ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        typeof password !== 'string' || password.length < 8 ||
        fullName.length < 3 || !ROLES_INSCRIPTION.includes(role)) {
      return res.status(400).json({ code: 'DONNEES_INVALIDES', message: 'Vérifiez le nom, l’adresse e-mail, le rôle et le mot de passe (8 caractères minimum).' });
    }
    // L'inscription administrateur est protégée par un code d'invitation serveur.
    if (role === 'Administrateur' && (!process.env.ADMIN_SIGNUP_CODE || adminInviteCode !== process.env.ADMIN_SIGNUP_CODE)) {
      return res.status(403).json({ code: 'INVITATION_ADMIN_REQUISE', message: 'Un code d’invitation administrateur valide est nécessaire.' });
    }
    if (await prisma.compteAcces.findUnique({ where: { email: normalizedEmail } })) {
      return res.status(409).json({ code: 'EMAIL_DEJA_UTILISE', message: 'Cette adresse e-mail possède déjà un compte.' });
    }

    let acteurId: string;
    if (role === 'Administrateur') {
      acteurId = (await prisma.administrateur.create({ data: { identite: fullName } })).id;
    } else if (role === 'Superviseur') {
      acteurId = (await prisma.superviseur.create({ data: { identite: fullName, statut: 'Actif' } })).id;
    } else if (role === 'Gestionnaire') {
      // Un Gestionnaire n'est jamais créé ad hoc ici : le compte doit exister au préalable
      // (créé directement par un Administrateur — UC-05 — ou via une candidature acceptée —
      // UC-11). L'inscription ne fait que poser des identifiants de connexion sur ce compte
      // déjà existant, pour ne pas court-circuiter le parcours métier de recrutement.
      const idGestionnaire = String(gestionnaireId ?? '').trim();
      if (!idGestionnaire) {
        return res.status(400).json({ code: 'GESTIONNAIRE_ID_REQUIS', message: 'L’identifiant du compte gestionnaire (fourni par votre superviseur) est requis.' });
      }
      const gestionnaire = await prisma.gestionnaire.findUnique({ where: { id: idGestionnaire } });
      if (!gestionnaire) {
        return res.status(404).json({ code: 'GESTIONNAIRE_INTROUVABLE', message: 'Aucun compte gestionnaire ne correspond à cet identifiant.' });
      }
      if (await prisma.compteAcces.findUnique({ where: { acteurId: idGestionnaire } })) {
        return res.status(409).json({ code: 'COMPTE_DEJA_CREE', message: 'Ce gestionnaire possède déjà des identifiants de connexion.' });
      }
      acteurId = gestionnaire.id;
    } else {
      // Beneficiaire : la création d'un bénéficiaire est explicitement hors périmètre de ce
      // module (cf. rapport §2.2.1, module Authentification externe) et aucun autre endpoint
      // de ce dépôt n'en crée — l'inscription est donc le seul point d'entrée possible.
      acteurId = (await prisma.beneficiaire.create({ data: {} })).id;
    }

    const account = await prisma.compteAcces.create({
      data: { email: normalizedEmail, motDePasse: await hashPassword(password), nomComplet: fullName, role, acteurId }
    });
    return res.status(201).json({ message: 'Compte créé. Vous pouvez maintenant vous connecter.', email: account.email, acteurId });
  } catch (error) { next(error); }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = req.body?.password;
    if (!email || typeof password !== 'string' || !password) {
      return res.status(400).json({ code: 'IDENTIFIANTS_REQUIS', message: 'E-mail et mot de passe obligatoires.' });
    }
    const account = await prisma.compteAcces.findUnique({ where: { email } });
    if (!account || !account.actif || !(await verifyPassword(password, account.motDePasse))) {
      return res.status(401).json({ code: 'IDENTIFIANTS_INVALIDES', message: 'E-mail ou mot de passe incorrect.' });
    }
    const token = jwt.sign({ sub: account.acteurId, role: account.role }, secret, { expiresIn: '8h' });
    // acteurId est renvoyé pour que les clients (dont l'application mobile) disposent de
    // l'identifiant métier réel (Beneficiaire.id / Gestionnaire.id / ...) sans avoir à le
    // deviner : avant cette correction, le mobile utilisait l'e-mail saisi comme identifiant
    // métier, ce qui ne correspondait à aucune ligne réelle en base.
    return res.json({ token, role: account.role, name: account.nomComplet, email: account.email, acteurId: account.acteurId });
  } catch (error) { next(error); }
});

export const authRouter = router;
