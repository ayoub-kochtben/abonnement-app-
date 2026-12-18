/**
 * Jeu de données de démonstration complet pour le back-office Administrateur / Superviseur.
 * Les identifiants sont stables : le seed peut être relancé sans dupliquer les données.
 * Exécution : npm run prisma:seed
 */
import { PrismaClient } from '@prisma/client';
import { randomBytes, scrypt as scryptCallback } from 'crypto';
import { promisify } from 'util';
const scrypt = promisify(scryptCallback);
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}

const prisma = new PrismaClient();
const ago = (days: number) => new Date(Date.now() - days * 86400000);
const future = (days: number) => new Date(Date.now() + days * 86400000);
const money = (n: number) => Number(n.toFixed(2));

async function main() {
  // 1) Référentiel géographique
  const zoneDefs = [
    ['zone-demo-grand-tunis', 'Grand Tunis', 'Geographique', 12],
    ['zone-demo-cap-bon', 'Cap Bon', 'Geographique', 10],
    ['zone-demo-sahel', 'Sahel', 'Geographique', 10],
    ['zone-demo-sfax', 'Sfax & Sud-Est', 'Geographique', 8],
    ['zone-demo-centre', 'Centre-Ouest', 'Geographique', 8],
    ['zone-demo-entreprises', 'Entreprises & Partenaires', 'Secteur', 15],
  ] as const;
  const zones: any[] = [];
  for (const [id, nom, type, seuilSaturation] of zoneDefs) {
    zones.push(await prisma.zone.upsert({
      where: { id }, update: { nom, seuilSaturation },
      create: { id, nom, type: type as any, seuilSaturation },
    }));
  }

  // 2) Comptes back-office
  const admin = await prisma.administrateur.upsert({
    where: { id: 'administrateur-seed-1' }, update: { identite: 'Sonia Ben Youssef — Administratrice' },
    create: { id: 'administrateur-seed-1', identite: 'Sonia Ben Youssef — Administratrice' },
  });
  const supervisorDefs = [
    ['superviseur-demo-1', 'Amine Gharbi', 'Actif'],
    ['superviseur-demo-2', 'Meriem Trabelsi', 'Actif'],
    ['superviseur-demo-3', 'Yassine Kacem', 'Actif'],
    ['superviseur-demo-4', 'Nour Ben Amor', 'Inactif'],
  ] as const;
  const supervisors: any[] = [];
  for (const [id, identite, statut] of supervisorDefs) {
    supervisors.push(await prisma.superviseur.upsert({
      where: { id }, update: { identite, statut: statut as any },
      create: { id, identite, statut: statut as any },
    }));
  }

  // Comptes de connexion initiaux. Changez les mots de passe après le premier accès.
  const comptesInitiaux = [
    { email: process.env.SEED_ADMIN_EMAIL || 'admin@abonnements.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345', nom: 'Sonia Ben Youssef — Administratrice', role: 'Administrateur', acteurId: admin.id },
    { email: process.env.SEED_SUPERVISOR_EMAIL || 'superviseur@abonnements.local', password: process.env.SEED_SUPERVISOR_PASSWORD || 'Super@12345', nom: 'Amine Gharbi', role: 'Superviseur', acteurId: supervisors[0].id },
  ];
  for (const compte of comptesInitiaux) {
    await prisma.compteAcces.upsert({
      where: { email: compte.email.toLowerCase() },
      update: { nomComplet: compte.nom, role: compte.role as any, acteurId: compte.acteurId },
      create: { email: compte.email.toLowerCase(), motDePasse: await hashPassword(compte.password), nomComplet: compte.nom, role: compte.role as any, acteurId: compte.acteurId },
    });
  }

  // 3) Gestionnaires et réseau de mentorat
  const managerDefs = [
    ['gestionnaire-demo-01','Hatem Mansour','Actif',0,0,'Grand Tunis'],
    ['gestionnaire-demo-02','Salma Jaziri','Actif',0,0,'Cap Bon'],
    ['gestionnaire-demo-03','Fares Bouazizi','Actif',1,0,'Sahel'],
    ['gestionnaire-demo-04','Rania Kallel','Actif',1,0,'Sfax & Sud-Est'],
    ['gestionnaire-demo-05','Omar Ben Salah','Actif',2,0,'Centre-Ouest'],
    ['gestionnaire-demo-06','Ines Chaabane','Stagiaire',0,1,'Grand Tunis'],
    ['gestionnaire-demo-07','Karim Dridi','Stagiaire',1,2,'Cap Bon'],
    ['gestionnaire-demo-08','Yasmine Mejri','Stagiaire',2,3,'Sahel'],
    ['gestionnaire-demo-09','Sami Ayadi','Inactif',2,0,'Sfax & Sud-Est'],
    ['gestionnaire-demo-10','Lina Saidi','Actif',0,1,'Grand Tunis'],
    ['gestionnaire-demo-11','Nizar Hadded','Actif',1,2,'Cap Bon'],
    ['gestionnaire-demo-12','Maha Feki','Actif',2,3,'Centre-Ouest'],
  ] as const;
  const managers: any[] = [];
  for (let i = 0; i < managerDefs.length; i++) {
    const [id, identite, statut, supIndex, mentorIndex, region] = managerDefs[i];
    const data: any = {
      identite, statut: statut as any, region,
      superviseurId: supervisors[supIndex].id,
      dateCreation: ago(180 - i * 9),
      nbProlongationsMentorat: i === 7 ? 1 : 0,
      recompenseMentoratTotale: i < 5 ? money((i + 1) * 12.5) : 0,
    };
    if (mentorIndex > 0) data.mentorId = managerDefs[mentorIndex - 1][0];
    if (statut === 'Stagiaire') data.dateFinMentorat = future(25);
    managers.push(await prisma.gestionnaire.upsert({
      where: { id }, update: data, create: { id, ...data },
    }));
  }

  // 4) Offres et historique de prix
  const offerDefs = [
    { id:'offre-demo-free', nom:'Free', description:'Découverte des fonctionnalités essentielles.', avantages:['Accès au compte bénéficiaire','Consultation des offres','Support standard'], duree:'Mensuel', price:0, essai:null },
    { id:'offre-demo-start', nom:'Start', description:'Une formule accessible pour démarrer et profiter des services essentiels.', avantages:['Toutes les fonctions de base','Historique des opérations','Notifications de compte'], duree:'Mensuel', price:9.9, essai:7 },
    { id:'offre-demo-pro', nom:'Pro', description:'Une formule complète avec accompagnement et avantages renforcés.', avantages:['Support prioritaire','Avantages fidélité','Gestion simplifiée des demandes','Offres partenaires'], duree:'Trimestriel', price:49.9, essai:14 },
    { id:'offre-demo-premium', nom:'Premium', description:'La formule avancée destinée aux utilisateurs intensifs et aux familles.', avantages:['Tous les avantages Pro','Accès premium','Abonnement groupé','Réductions exclusives','Assistance dédiée'], duree:'Annuel', price:179.9, essai:30 },
    { id:'offre-demo-business', nom:'Business', description:'Offre dédiée aux partenaires et aux équipes professionnelles.', avantages:['Gestion multi-bénéficiaires','Suivi centralisé','Support entreprise','Rapports périodiques'], duree:'Annuel', price:499, essai:null },
  ] as const;
  const offers: any[] = [];
  for (const o of offerDefs) {
    const offer = await prisma.typeAbonnement.upsert({
      where: { id:o.id }, update: { nom:o.nom, description:o.description, avantages:[...o.avantages], duree:o.duree as any, essaiGratuitJours:o.essai, statut:'Actif' },
      create: { id:o.id, nom:o.nom, description:o.description, avantages:[...o.avantages], duree:o.duree as any, essaiGratuitJours:o.essai, statut:'Actif' },
    });
    offers.push(offer);
    await prisma.historiquePrix.upsert({
      where: { id:`prix-${o.id}-current` }, update: { montant:o.price, devise:'TND', dateDebutValidite:ago(45), dateFinValidite:null },
      create: { id:`prix-${o.id}-current`, typeAbonnementId:offer.id, montant:o.price, devise:'TND', dateDebutValidite:ago(45) },
    });
    if (o.price > 0) await prisma.historiquePrix.upsert({
      where: { id:`prix-${o.id}-previous` }, update: {},
      create: { id:`prix-${o.id}-previous`, typeAbonnementId:offer.id, montant:money(o.price * 0.9), devise:'TND', dateDebutValidite:ago(150), dateFinValidite:ago(46) },
    });
  }

  // 5) Promotions
  const promoDefs = [
    ['promo-demo-welcome','Pourcentage',20,'WELCOME20','PremiereSouscription','Nationale',null],
    ['promo-demo-summer','Pourcentage',15,'ETE15','OperationLimitee','Nationale',null],
    ['promo-demo-gold','MontantFixe',25,'GOLD25','PalierFidelite','Ciblee','Or'],
    ['promo-demo-start','MontantFixe',5,'START5','PremiereSouscription','Ciblee',null],
    ['promo-demo-partner','Pourcentage',10,'PARTNER10','OperationLimitee','Ciblee',null],
  ] as const;
  for (let i=0;i<promoDefs.length;i++) {
    const [id,typeRemise,valeur,codePromo,conditionApplication,portee,palierFideliteRequis] = promoDefs[i];
    await prisma.promotion.upsert({
      where:{id}, update:{typeRemise:typeRemise as any,valeur,dateDebut:ago(i===1?120:20),dateFin:future(i===1?-3:45),codePromo,conditionApplication:conditionApplication as any,portee:portee as any,palierFideliteRequis:palierFideliteRequis as any},
      create:{id,typeRemise:typeRemise as any,valeur,dateDebut:ago(i===1?120:20),dateFin:future(i===1?-3:45),codePromo,conditionApplication:conditionApplication as any,portee:portee as any,palierFideliteRequis:palierFideliteRequis as any},
    });
  }

  // 6) Bénéficiaires et fidélité
  const tiers = ['Standard','Bronze','Argent','Or'] as const;
  const beneficiaries: any[] = [];
  for (let i=1;i<=36;i++) {
    const id=`beneficiaire-demo-${String(i).padStart(3,'0')}`;
    const zone=zones[(i-1)%zones.length];
    const manager=managers[(i-1)%8];
    const palier=tiers[i%4];
    const b=await prisma.beneficiaire.upsert({
      where:{id}, update:{palierFidelite:palier as any,gestionnaireRattacheId:manager.id,zoneId:zone.id},
      create:{id,palierFidelite:palier as any,gestionnaireRattacheId:manager.id,zoneId:zone.id},
    });
    beneficiaries.push(b);
    await prisma.pointsFidelite.upsert({
      where:{beneficiaireId:id},update:{solde:120+i*37,palierActuel:palier as any},
      create:{beneficiaireId:id,solde:120+i*37,palierActuel:palier as any},
    });
  }

  // 6bis) Comptes de connexion de démonstration pour les deux profils de l'application
  // mobile (Phase 1 — sécurisation du login). Avant cette correction, Bénéficiaire et
  // Gestionnaire n'avaient aucun compte réel : la connexion passait par l'endpoint
  // dev-only POST /v1/dev/token, sans mot de passe vérifié. Les comptes ci-dessous
  // utilisent désormais POST /v1/auth/login comme les comptes Administrateur/Superviseur.
  await prisma.compteAcces.upsert({
    where: { email: (process.env.SEED_BENEFICIAIRE_EMAIL || 'beneficiaire-demo@abonnements.local').toLowerCase() },
    update: { nomComplet: 'Ahmed Zouari', role: 'Beneficiaire', acteurId: beneficiaries[0].id },
    create: {
      email: (process.env.SEED_BENEFICIAIRE_EMAIL || 'beneficiaire-demo@abonnements.local').toLowerCase(),
      motDePasse: await hashPassword(process.env.SEED_BENEFICIAIRE_PASSWORD || 'Beneficiaire@123'),
      nomComplet: 'Ahmed Zouari', role: 'Beneficiaire', acteurId: beneficiaries[0].id,
    },
  });
  await prisma.compteAcces.upsert({
    where: { email: (process.env.SEED_GESTIONNAIRE_EMAIL || 'gestionnaire-demo@abonnements.local').toLowerCase() },
    update: { nomComplet: managers[0].identite, role: 'Gestionnaire', acteurId: managers[0].id },
    create: {
      email: (process.env.SEED_GESTIONNAIRE_EMAIL || 'gestionnaire-demo@abonnements.local').toLowerCase(),
      motDePasse: await hashPassword(process.env.SEED_GESTIONNAIRE_PASSWORD || 'Gestionnaire@123'),
      nomComplet: managers[0].identite, role: 'Gestionnaire', acteurId: managers[0].id,
    },
  });

  // 7) Candidatures, critères de notation et historique d'affectation
  const appStatuses = ['Recevable','EnPrefiltrage','Acceptee','Ajournee','Bloquee','Refusee','Recevable','Acceptee'] as const;
  for (let i=0;i<12;i++) {
    const id=`candidature-demo-${String(i+1).padStart(3,'0')}`;
    const beneficiary=beneficiaries[(i+4)%beneficiaries.length];
    const score=[86,72,94,58,49,91,67,88,77,62,96,54][i];
    const status=appStatuses[i%appStatuses.length];
    const manager=managers[i%5];
    await prisma.candidatureGestionnaire.upsert({
      where:{id},update:{statut:status as any,scoreGlobal:score,regionCandidat:zoneDefs[i%5][1]},
      create:{
        id,beneficiaireId:beneficiary.id,voieAcces:(['Spontanee','Cooptation','Directe'][i%3]) as any,
        gestionnaireCooptantId:i%3===1?manager.id:null,dateDepot:ago(2+i*4),statut:status as any,
        scoreGlobal:score,regionCandidat:zoneDefs[i%5][1],
        notes:{create:[
          {critere:'Identité et dossier',noteBrute:score>=60?90:55,poids:20,noteFinale:score>=60?18:11},
          {critere:'Expérience terrain',noteBrute:score,poids:25,noteFinale:money(score*.25)},
          {critere:'Disponibilité',noteBrute:85,poids:15,noteFinale:12.75},
          {critere:'Motivation',noteBrute:score,poids:20,noteFinale:money(score*.2)},
          {critere:'Zone et couverture',noteBrute:80,poids:20,noteFinale:16},
        ]},
        affectations:{create:[{
          gestionnaireTraitantId:manager.id,dateAffectation:ago(1+i*3),
          motif:i%4===0?'Aiguillage géographique automatique':'Répartition selon charge de travail',
          statut:(i%5===0?'EnAttente':i%4===0?'Exceptionnelle':'Affectee') as any,
          ...(i%4===0?{validationAdminId:admin.id,dateValidation:ago(1),commentaireValidation:'Vérification de la capacité et de la couverture régionale.'}:{})
        }]}
      },
    });
  }

  // 8) Demandes, paiements et abonnements
  const requestStatuses = ['Validee','EnAttentePaiement','Validee','Expiree','Validee','EnAttentePaiement'] as const;
  for (let i=0;i<24;i++) {
    const id=`demande-demo-${String(i+1).padStart(3,'0')}`;
    const beneficiary=beneficiaries[i%beneficiaries.length];
    const offer=offers[(i%4)+1];
    const status=requestStatuses[i%requestStatuses.length];
    const price=[9.9,49.9,179.9,499][i%4];
    const finalAmount=money(price*(i%5===0?0.8:1));
    await prisma.demandeAbonnement.upsert({
      where:{id},update:{montantFinal:finalAmount,statut:status as any},
      create:{
        id,beneficiaireId:beneficiary.id,typeAbonnementId:offer.id,
        promotionAppliqueeId:i%5===0?'promo-demo-welcome':null,
        montantFinal:finalAmount,statut:status as any,dateCreation:ago(i*2),
        dateExpirationDemande:future(status==='EnAttentePaiement'?1:-2),
        gestionnaireRattacheId:managers[i%8].id,
      },
    });
    if (status==='Validee' || i%6===0) {
      const paymentId=`paiement-demo-${String(i+1).padStart(3,'0')}`;
      await prisma.paiement.upsert({
        where:{id:paymentId},update:{montant:finalAmount,statutConfirmation:(i%8===0?'Echoue':'Confirme') as any},
        create:{
          id:paymentId, demandeId:id, mode:i%2===0?'EnLigne':'HorsLigne',
          montant:finalAmount,methode:i%2===0?'Carte bancaire':'Espèces',
          gestionnaireEncaisseurId:i%2===0?null:managers[i%8].id,
          dateEncaissement:ago(i*2),geolocalisationLat:i%2===0?null:36.8+(i*.01),
          geolocalisationLng:i%2===0?null:10.1+(i*.01),
          recuNumeriqueRef:`REC-DEMO-${String(i+1).padStart(4,'0')}`,
          statutConfirmation:(i%8===0?'Echoue':'Confirme') as any,
        },
      });
    }
    const subscriptionId=`abonnement-demo-${String(i+1).padStart(3,'0')}`;
    const states=['Actif','Actif','Essai','Pause','Grace','Expire','RappelEnvoye','Annule'] as const;
    const state=states[i%states.length];
    await prisma.abonnement.upsert({
      where:{id:subscriptionId},update:{statut:state as any},
      create:{
        id:subscriptionId,beneficiaireId:beneficiary.id,typeAbonnementId:offer.id,
        dateDebut:ago(30+i),dateExpiration:future(state==='Actif'?60:state==='Essai'?5:-10),
        statut:state as any,formule:i%4===0?'Annuelle':'Mensuelle',engagement:i%3===0,
        ...(i%7===0?{typeAbonnementIdPlanifie:offers[1].id}:{})
      },
    });
  }

  // 9) Réconciliations quotidiennes
  for (let i=0;i<16;i++) {
    const id=`reconciliation-demo-${String(i+1).padStart(3,'0')}`;
    const declared=money(350+i*42.5);
    const delta=i%5===0?money(12.5+i):0;
    await prisma.reconciliation.upsert({
      where:{id},update:{montantDeclare:declared,montantValide:money(declared-delta),ecart:delta,statutAlerte:delta?'EcartDetecte':'Ok'},
      create:{id,date:ago(i),gestionnaireId:managers[i%8].id,montantDeclare:declared,montantValide:money(declared-delta),ecart:delta,statutAlerte:delta?'EcartDetecte':'Ok'},
    });
  }

  // 10) Fidélité, parrainage, pauses et abonnements groupés
  for (let i=0;i<12;i++) {
    const beneficiary=beneficiaries[i];
    const code=`DEMO${String(i+1).padStart(6,'0')}`;
    await prisma.codeParrainage.upsert({
      where:{code},update:{beneficiaireId:beneficiary.id},
      create:{code,beneficiaireId:beneficiary.id,dateCreation:ago(60-i)},
    });
    if(i<8) await prisma.parrainage.upsert({
      where:{id:`parrainage-demo-${i+1}`},update:{dateValidation:ago(i),recompense:20},
      create:{id:`parrainage-demo-${i+1}`,codeId:code,filleulId:beneficiaries[i+12].id,dateValidation:ago(i),recompense:20},
    });
  }
  for(let i=0;i<5;i++){
    const abonnementId=`abonnement-demo-${String(i+1).padStart(3,'0')}`;
    await prisma.pauseAbonnement.upsert({
      where:{id:`pause-demo-${i+1}`},update:{},
      create:{id:`pause-demo-${i+1}`,abonnementId,dateDebut:ago(5+i),dureeJours:7+i,dateFinPrevue:future(2+i)},
    });
  }
  for(let i=0;i<4;i++){
    const id=`groupe-demo-${i+1}`;
    await prisma.abonnementGroupe.upsert({
      where:{id},update:{nbPlaces:4+i},
      create:{id,payeurPrincipalId:beneficiaries[i+20].id,typeAbonnementId:offers[3].id,nbPlaces:4+i,
        membres:{create:[{beneficiaireSecondaireId:beneficiaries[i+24].id},{beneficiaireSecondaireId:beneficiaries[i+28].id}]}}
    });
  }

  // 11) Notifications et journal d'audit
  const notificationTypes=['RappelJ3','ConfirmationPaiement','EchecPaiement','ChangementGestionnaire','FinEssai','RecompenseParrainage','EcartReconciliationDetecte','CertificationGestionnaire','ProlongationMentorat','ZoneSatureeSignalee','ZoneScindee'] as const;
  for(let i=0;i<30;i++){
    const id=`notification-demo-${String(i+1).padStart(3,'0')}`;
    await prisma.notification.upsert({
      where:{id},update:{},
      create:{id,destinataireId:i%3===0?supervisors[i%3].id:i%2===0?managers[i%8].id:beneficiaries[i%beneficiaries.length].id,
        typeEvenement:notificationTypes[i%notificationTypes.length] as any,
        canal:(['Email','SMS','Push'][i%3]) as any,dateEnvoi:ago(i),
        statutEnvoi:(i%9===0?'Echouee':'Envoyee') as any}
    });
  }
  const auditActions=[
    ['Création de l’offre Premium','TypeAbonnement','offre-demo-premium','Mise en place du catalogue initial.'],
    ['Modification du tarif Pro','HistoriquePrix','prix-offre-demo-pro-current','Révision tarifaire trimestrielle.'],
    ['Création de la promotion WELCOME20','Promotion','promo-demo-welcome','Campagne d’acquisition.'],
    ['Validation d’une candidature','CandidatureGestionnaire','candidature-demo-003','Score supérieur au seuil requis.'],
    ['Réaffectation d’un portefeuille','Gestionnaire','gestionnaire-demo-04','Rééquilibrage de charge.'],
    ['Validation d’une affectation exceptionnelle','AffectationCandidature','candidature-demo-001','Couverture terrain prioritaire.'],
    ['Contrôle de réconciliation','Reconciliation','reconciliation-demo-006','Écart transmis pour vérification.'],
    ['Certification d’un gestionnaire','Gestionnaire','gestionnaire-demo-10','Parcours probatoire validé.'],
    ['Scission d’une zone saturée','Zone','zone-demo-grand-tunis','Rééquilibrage de la capacité.'],
    ['Archivage d’une opération','Promotion','promo-demo-summer','Fin de période promotionnelle.'],
  ] as const;
  for(let i=0;i<auditActions.length;i++){
    const [action,cibleType,cibleId,motif]=auditActions[i];
    const id=`audit-demo-${String(i+1).padStart(3,'0')}`;
    await prisma.journalAudit.upsert({
      where:{id},update:{},
      create:{id,acteurId:i%3===0?admin.id:supervisors[i%3].id,
        typeActeur:i%3===0?'Administrateur':'Superviseur',action,cibleType,cibleId,motif,horodatage:ago(i*2)}
    });
  }

  // 11bis) Notifications dédiées au compte bénéficiaire de démo utilisé pour la connexion
  // mobile (beneficiaire-demo-001) — correction (gap confirmé) : la boucle ci-dessus ne le
  // désignait jamais comme destinataire (i=0 retombe sur la branche Superviseur), laissant
  // l'onglet Notifications vide pour ce compte précis alors qu'il l'est pour les autres
  // acteurs de démo.
  const notificationsBeneficiaireDemo = [
    ['notification-demo-benef-001-1', 'ConfirmationPaiement', 'Push', 2, 'Envoyee'],
    ['notification-demo-benef-001-2', 'RappelJ3', 'Email', 5, 'Envoyee'],
    ['notification-demo-benef-001-3', 'RecompenseParrainage', 'Push', 10, 'Envoyee'],
    ['notification-demo-benef-001-4', 'FinEssai', 'SMS', 20, 'Envoyee'],
  ] as const;
  for (const [id, typeEvenement, canal, joursAvant, statutEnvoi] of notificationsBeneficiaireDemo) {
    await prisma.notification.upsert({
      where: { id }, update: {},
      create: {
        id, destinataireId: beneficiaries[0].id, typeEvenement: typeEvenement as any,
        canal: canal as any, dateEnvoi: ago(joursAvant), statutEnvoi: statutEnvoi as any,
      },
    });
  }

  // 12) Corrections ciblées pour les 2 comptes de démo (Gestionnaire et Superviseur) dont
  // des écrans restaient vides malgré le volume de données générées ci-dessus — gap
  // confirmé en rejouant la logique des boucles §7/§8 pour les identifiants précis liés
  // aux comptes de connexion documentés dans DEMO_DATA_GUIDE.md. Les boucles génériques
  // répartissent les données par modulo sans garantir qu'un compte de connexion précis en
  // bénéficie ; ces 3 ajouts ciblent exactement ces comptes, suivant la même logique que
  // la correction « 11bis » ci-dessus pour le compte Bénéficiaire.

  // 12.1 — gestionnaire-demo-01 (Hatem Mansour, compte de connexion mobile Gestionnaire) :
  // aucune des 3 demandes de son portefeuille (§8, i=0/8/16) n'avait le statut
  // EnAttentePaiement, donc le bouton « Encaisser » (UC-16) n'apparaissait jamais pour ce
  // compte. On ajoute une demande dédiée, en attente de paiement, rattachée à lui.
  await prisma.demandeAbonnement.upsert({
    where: { id: 'demande-demo-extra-g01-attente' },
    update: { statut: 'EnAttentePaiement', gestionnaireRattacheId: managers[0].id },
    create: {
      id: 'demande-demo-extra-g01-attente',
      beneficiaireId: beneficiaries[2].id,
      typeAbonnementId: offers[1].id,
      montantFinal: money(9.9),
      statut: 'EnAttentePaiement',
      dateCreation: ago(1),
      dateExpirationDemande: future(1),
      gestionnaireRattacheId: managers[0].id,
    },
  });

  // 12.2 — superviseur-demo-1 (Amine Gharbi) : aucune des 2 affectations « Exceptionnelle »
  // du seed (§7, i=4/8) n'était traitée par un gestionnaire de son équipe (managers 0, 1,
  // 5, 9), donc l'écran « Affectations exceptionnelles » restait vide pour ce compte
  // précis. On ajoute une candidature traitée en affectation Exceptionnelle par
  // gestionnaire-demo-01, qui appartient à son équipe.
  await prisma.candidatureGestionnaire.upsert({
    where: { id: 'candidature-demo-extra-exceptionnelle' },
    update: {},
    create: {
      id: 'candidature-demo-extra-exceptionnelle',
      beneficiaireId: beneficiaries[3].id,
      voieAcces: 'Spontanee',
      dateDepot: ago(6),
      statut: 'Recevable',
      scoreGlobal: 82,
      regionCandidat: 'Grand Tunis',
      affectations: {
        create: [
          {
            gestionnaireTraitantId: managers[0].id,
            dateAffectation: ago(3),
            motif: 'Charge de travail exceptionnelle sur la zone Grand Tunis.',
            statut: 'Exceptionnelle',
          },
        ],
      },
    },
  });

  // 12.3 — superviseur-demo-1 : aucun paiement hors-ligne encaissé par un gestionnaire de
  // son équipe n'existait dans le seed (§8), donc le panneau « Activité des encaissements »
  // du tableau de bord restait vide pour ce compte précis. On ajoute une demande validée et
  // son paiement hors-ligne, encaissé par gestionnaire-demo-01.
  await prisma.demandeAbonnement.upsert({
    where: { id: 'demande-demo-extra-g01-validee' },
    update: { statut: 'Validee' },
    create: {
      id: 'demande-demo-extra-g01-validee',
      beneficiaireId: beneficiaries[4].id,
      typeAbonnementId: offers[2].id,
      montantFinal: money(49.9),
      statut: 'Validee',
      dateCreation: ago(4),
      dateExpirationDemande: ago(2),
      gestionnaireRattacheId: managers[0].id,
    },
  });
  await prisma.paiement.upsert({
    where: { id: 'paiement-demo-extra-g01' },
    update: { statutConfirmation: 'Confirme' },
    create: {
      id: 'paiement-demo-extra-g01',
      demandeId: 'demande-demo-extra-g01-validee',
      mode: 'HorsLigne',
      montant: money(49.9),
      methode: 'Especes',
      gestionnaireEncaisseurId: managers[0].id,
      dateEncaissement: ago(3),
      geolocalisationLat: 36.82,
      geolocalisationLng: 10.17,
      recuNumeriqueRef: 'REC-DEMO-EXTRA-G01',
      statutConfirmation: 'Confirme',
    },
  });

  console.log('Seed de démonstration complet terminé.');
  console.log({
    administrateur: admin.identite,
    superviseurs: supervisors.length,
    gestionnaires: managers.length,
    zones: zones.length,
    offres: offers.length,
    beneficiaires: beneficiaries.length,
    candidatures: 12,
    demandes: 24,
    abonnements: 24,
    reconciliations: 16,
    notifications: 30,
    journalAudit: auditActions.length,
  });
}

main()
  .catch((err) => {
    console.error('Échec du seed :', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });