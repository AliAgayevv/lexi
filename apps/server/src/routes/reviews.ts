import { Router } from 'express';
import { ReviewBodySchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { submitReview } from '../services/reviewService.js';

export const reviewsRouter = Router();

reviewsRouter.post('/', async (req, res) => {
  res.json(await submitReview(parse(ReviewBodySchema, req.body)));
});
