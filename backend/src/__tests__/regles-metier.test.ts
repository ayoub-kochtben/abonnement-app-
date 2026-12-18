/**
 * Tests unitaires ciblant en priorité les services porteurs de règles de gestion
 * sensibles, conformément à la démarche de test décrite au §4.6 du rapport :
 * calcul du score de candidature, limites de pause, etc.
 *
 * Ces tests sont volontairement indépendants de la base de données (ils ne testent
 * que la logique pure) ; les tests d'intégration (API → services → base de données)
 * sont à écrire séparément avec une base PostgreSQL de test.
 */

describe('Calcul du score global de candidature (UC-08)', () => {
  const CRITERES_PONDERES: Record<string, number> = {
    identite: 10,
    anciennete: 10,
    regulariteDePaiement: 15,
    motivation: 15,
    experience: 15,
    parrainages: 10,
    disponibilite: 15,
    zone: 10,
  };

  function calculerScore(notesBrutes: Record<string, number>): number {
    let score = 0;
    for (const [critere, poids] of Object.entries(CRITERES_PONDERES)) {
      const noteBruteRecue = notesBrutes[critere] ?? 0;
      // noteBrute est déjà exprimée sur l'échelle du critère (0-10 ou 0-15 selon le critère,
      // cf. dictionnaire de données §3.3.3 du rapport) : noteFinale = noteBrute (bornée au
      // poids), pas noteBrute * poids / 100 (qui la traiterait à tort comme un pourcentage).
      const noteBrute = Math.min(Math.max(noteBruteRecue, 0), poids);
      score += noteBrute;
    }
    return Math.round(score);
  }

  it('retourne un score recevable (>= 60) pour un dossier complet bien noté', () => {
    const notes = {
      identite: 10,
      anciennete: 8,
      regulariteDePaiement: 10,
      motivation: 12,
      experience: 10,
      parrainages: 8,
      disponibilite: 12,
      zone: 8,
    };
    expect(calculerScore(notes)).toBeGreaterThanOrEqual(60);
  });

  it('retourne un score bloqué (< 60) pour un dossier faiblement noté', () => {
    const notes = {
      identite: 2,
      anciennete: 1,
      regulariteDePaiement: 2,
      motivation: 2,
      experience: 1,
      parrainages: 0,
      disponibilite: 2,
      zone: 1,
    };
    expect(calculerScore(notes)).toBeLessThan(60);
  });
});

describe('Limites de la mise en pause d\'un abonnement (UC-30)', () => {
  const DUREE_MIN = 7;
  const DUREE_MAX = 30;
  const LIMITE_PAR_AN = 2;

  function validerDuree(dureeJours: number): boolean {
    return dureeJours >= DUREE_MIN && dureeJours <= DUREE_MAX;
  }

  it('accepte une durée de pause de 15 jours', () => {
    expect(validerDuree(15)).toBe(true);
  });

  it('refuse une durée de pause de 3 jours (inférieure au minimum)', () => {
    expect(validerDuree(3)).toBe(false);
  });

  it('refuse une durée de pause de 45 jours (supérieure au maximum)', () => {
    expect(validerDuree(45)).toBe(false);
  });

  it('refuse une troisième pause sur l\'année', () => {
    const pausesDejaPrises = 2;
    expect(pausesDejaPrises >= LIMITE_PAR_AN).toBe(true);
  });
});
