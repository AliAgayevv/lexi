import { Router } from 'express';
import { getRetention } from '../services/statsService.js';

export const statsRouter = Router();

statsRouter.get('/retention', async (_req, res) => {
  res.json(await getRetention());
});
