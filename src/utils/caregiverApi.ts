export interface CaregiverGatewayStatus {
  configured: boolean;
  channel: 'sms' | 'whatsapp' | 'none';
}

export interface SendCaregiverAlertResult {
  ok: boolean;
  configured: boolean;
  channel?: 'sms' | 'whatsapp';
  duplicate?: boolean;
  error?: string;
}

export async function fetchCaregiverGatewayStatus(): Promise<CaregiverGatewayStatus> {
  try {
    const res = await fetch('/api/caregiver/status', {
      method: 'GET',
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) return {configured: false, channel: 'none'};
    const data = (await res.json()) as Partial<CaregiverGatewayStatus>;
    return {
      configured: Boolean(data.configured),
      channel:
        data.channel === 'sms' || data.channel === 'whatsapp' ? data.channel : 'none',
    };
  } catch {
    return {configured: false, channel: 'none'};
  }
}

export async function sendAutomaticCaregiverAlert(payload: {
  alertId: string;
  to: string;
  message: string;
}): Promise<SendCaregiverAlertResult> {
  try {
    const res = await fetch('/api/caregiver/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SendCaregiverAlertResult>;
    if (res.ok && data.ok) {
      return {
        ok: true,
        configured: true,
        channel:
          data.channel === 'sms' || data.channel === 'whatsapp'
            ? data.channel
            : undefined,
        duplicate: Boolean(data.duplicate),
      };
    }
    return {
      ok: false,
      configured: data.configured !== false && res.status !== 503,
      error:
        typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : 'No se pudo completar el envío automático.',
    };
  } catch {
    return {
      ok: false,
      configured: false,
      error: 'Sin conexión con el servidor para enviar el mensaje automáticamente.',
    };
  }
}
