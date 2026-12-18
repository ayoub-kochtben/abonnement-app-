import { Router } from 'express';
import { authentifier, autoriser } from '../../common/middleware/auth';
import { lirePagination, envelopperCollection } from '../../common/utils/pagination';
import { listerAudit } from '../../common/audit/audit.service';

export const auditRouter = Router();

// GET /v1/audit?cibleType=&cibleId=&acteurId= — consultation du journal (§3.7)
auditRouter.get('/audit', authentifier, autoriser('Administrateur'), async (req, res, next) => {
  try {
    const pagination = lirePagination(req);
    const { donnees, total } = await listerAudit(
      {
        cibleType: req.query.cibleType as string | undefined,
        cibleId: req.query.cibleId as string | undefined,
        acteurId: req.query.acteurId as string | undefined,
      },
      pagination
    );
    res.json(envelopperCollection(donnees, total, pagination));
  } catch (err) {
    next(err);
  }
});
