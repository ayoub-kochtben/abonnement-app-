import { Router } from 'express';
import { authentifier } from '../../common/middleware/auth';
import { lirePagination, envelopperCollection } from '../../common/utils/pagination';
import { listerNotifications } from './notifications.service';

export const notificationsRouter = Router();

// GET /v1/notifications?destinataire= — UC-32
notificationsRouter.get('/notifications', authentifier, async (req, res, next) => {
  try {
    const destinataireId = (req.query.destinataire as string) || req.auth!.sub;
    const pagination = lirePagination(req);
    const { donnees, total } = await listerNotifications(destinataireId, pagination);
    res.json(envelopperCollection(donnees, total, pagination));
  } catch (err) {
    next(err);
  }
});
