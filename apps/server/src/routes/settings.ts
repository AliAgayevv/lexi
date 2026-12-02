import { Router } from 'express';
import { UpdateSettingsBodySchema, type SettingsResponse } from '@lexi/shared';
import { aiProvider } from '../ai/index.js';
import { env } from '../config/env.js';
import { parse } from '../lib/validate.js';
import { pushConfigured } from '../services/pushService.js';
import { getSettings, updateSettings } from '../services/settingsService.js';

export const settingsRouter = Router();

const respond = (settings: SettingsResponse['settings']): SettingsResponse => ({
  settings,
  vapidPublicKey: pushConfigured ? (env.VAPID_PUBLIC_KEY ?? null) : null,
  aiConfigured: aiProvider !== null,
  dictionaryProvider: env.DICTIONARY_PROVIDER === 'none' ? null : env.DICTIONARY_PROVIDER,
});

settingsRouter.get('/', async (_req, res) => {
  res.json(respond(await getSettings()));
});

settingsRouter.put('/', async (req, res) => {
  res.json(respond(await updateSettings(parse(UpdateSettingsBodySchema, req.body))));
});
