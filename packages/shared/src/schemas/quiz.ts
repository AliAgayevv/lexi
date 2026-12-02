import { z } from 'zod';
import { WordCardSchema } from './session.js';

export const QuizResponseSchema = z.object({ word: WordCardSchema });
export type QuizResponse = z.infer<typeof QuizResponseSchema>;
