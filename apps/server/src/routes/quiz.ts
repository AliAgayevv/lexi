import { Router } from 'express';
import { WordIdParamSchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { getQuizWord } from '../services/quizService.js';

export const quizRouter = Router();

quizRouter.get('/:wordId', async (req, res) => {
  res.json(await getQuizWord(parse(WordIdParamSchema, req.params).wordId));
});
