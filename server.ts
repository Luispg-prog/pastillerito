import 'dotenv/config';
import express from 'express';
import type {Request, Response} from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// In-memory rate limiting and alert deduplication (no PII persisted to disk)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
const DEDUPE_TTL_MS = 12 * 60 * 60 * 1000;

const ipBuckets = new Map<string, number[]>();
const sentAlertIds = new Map<string, number>();

type ProviderChannel = 'sms' | 'whatsapp' | 'none';

function getProviderConfig(): {
  configured: boolean;
  channel: ProviderChannel;
  sid: string;
  token: string;
  fromSms: string;
  fromWhatsApp: string;
} {
  const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const token = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromSms = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const fromWhatsApp = (process.env.TWILIO_WHATSAPP_FROM || '').trim();

  if (sid && token && fromSms) {
    return {configured: true, channel: 'sms', sid, token, fromSms, fromWhatsApp};
  }
  if (sid && token && fromWhatsApp) {
    return {configured: true, channel: 'whatsapp', sid, token, fromSms, fromWhatsApp};
  }
  return {configured: false, channel: 'none', sid, token, fromSms, fromWhatsApp};
}

function normalizePhoneE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s().-]/g, '');
  if (!/^\+?\d{7,16}$/.test(cleaned)) return null;
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

function isSameOrigin(req: Request): boolean {
  const originHeader = req.get('origin');
  if (!originHeader) return true;
  let originHost = '';
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = (req.get('x-forwarded-host') || '').split(',')[0].trim().toLowerCase();
  const host = (req.get('host') || '').trim().toLowerCase();
  if (forwardedHost && originHost === forwardedHost) return true;
  if (host && originHost === host) return true;
  return false;
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const recent = (ipBuckets.get(clientKey) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipBuckets.set(clientKey, recent);
    return true;
  }
  recent.push(now);
  ipBuckets.set(clientKey, recent);
  return false;
}

function cleanupExpiredDedupe(): void {
  const now = Date.now();
  for (const [id, ts] of sentAlertIds.entries()) {
    if (now - ts > DEDUPE_TTL_MS) {
      sentAlertIds.delete(id);
    }
  }
}

async function sendViaTwilio(
  channel: 'sms' | 'whatsapp',
  sid: string,
  token: string,
  from: string,
  to: string,
  body: string
): Promise<{ok: true; sid: string} | {ok: false; status: number; error: string}> {
  if (!/^AC[a-zA-Z0-9]{20,40}$/.test(sid)) {
    return {ok: false, status: 500, error: 'Identificador de proveedor no válido.'};
  }
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
  const formattedFrom =
    channel === 'whatsapp' && !from.startsWith('whatsapp:') ? `whatsapp:${from}` : from;
  const formattedTo =
    channel === 'whatsapp' && !to.startsWith('whatsapp:') ? `whatsapp:${to}` : to;

  const params = new URLSearchParams();
  params.set('From', formattedFrom);
  params.set('To', formattedTo);
  params.set('Body', body);

  const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    let providerMessage = 'No se pudo enviar el mensaje a través del proveedor.';
    try {
      const json = (await response.json()) as {message?: unknown};
      if (typeof json.message === 'string' && json.message.trim()) {
        providerMessage = json.message.trim().slice(0, 180);
      }
    } catch {
      // Keep generic error message
    }
    return {ok: false, status: response.status >= 500 ? 502 : 400, error: providerMessage};
  }

  let messageSid = '';
  try {
    const json = (await response.json()) as {sid?: unknown};
    if (typeof json.sid === 'string') {
      messageSid = json.sid;
    }
  } catch {
    // Ignore parse error on 2xx
  }
  return {ok: true, sid: messageSid};
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({limit: '16kb'}));

  app.get('/api/caregiver/status', (_req: Request, res: Response) => {
    const config = getProviderConfig();
    res.json({
      configured: config.configured,
      channel: config.channel,
    });
  });

  app.post('/api/caregiver/send', async (req: Request, res: Response) => {
    if (!isSameOrigin(req)) {
      res.status(403).json({ok: false, error: 'Origen no autorizado.'});
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'Se alcanzó el límite temporal de envíos. Intentá nuevamente en unos minutos.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawTo = typeof body.to === 'string' ? body.to : '';
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const rawAlertId = typeof body.alertId === 'string' ? body.alertId.trim() : '';

    const normalizedTo = normalizePhoneE164(rawTo);
    if (!normalizedTo) {
      res.status(400).json({
        ok: false,
        error: 'El número del cuidador no tiene un formato telefónico válido.',
      });
      return;
    }

    if (!rawMessage || rawMessage.length > 600) {
      res.status(400).json({
        ok: false,
        error: 'El texto del mensaje debe tener entre 1 y 600 caracteres.',
      });
      return;
    }

    if (rawAlertId.length > 160) {
      res.status(400).json({ok: false, error: 'Identificador de alerta no válido.'});
      return;
    }

    const isTest = rawAlertId.startsWith('test_');
    cleanupExpiredDedupe();
    if (rawAlertId && !isTest && sentAlertIds.has(rawAlertId)) {
      res.json({ok: true, duplicate: true, channel: getProviderConfig().channel});
      return;
    }

    const config = getProviderConfig();
    if (!config.configured || config.channel === 'none') {
      res.status(503).json({
        ok: false,
        configured: false,
        error:
          'El servicio de envío automático todavía no está configurado en los secretos del servidor.',
      });
      return;
    }

    const from = config.channel === 'sms' ? config.fromSms : config.fromWhatsApp;
    try {
      const result = await sendViaTwilio(
        config.channel,
        config.sid,
        config.token,
        from,
        normalizedTo,
        rawMessage
      );
      if (!result.ok) {
        res.status(result.status).json({
          ok: false,
          configured: true,
          error: result.error,
        });
        return;
      }

      if (rawAlertId && !isTest) {
        sentAlertIds.set(rawAlertId, Date.now());
      }

      res.json({
        ok: true,
        configured: true,
        channel: config.channel,
      });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Error de conexión al contactar el servicio de mensajería.',
      });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ok: false, error: 'Ruta no encontrada.'});
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Aplicación no compilada.');
      }
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pastillerito server listening on http://localhost:${PORT}`);
  });
}

void startServer();
