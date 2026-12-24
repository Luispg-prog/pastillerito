import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  X,
} from 'lucide-react';
import {AlarmSettings, Medication, Profile} from '../types';
import {
  buildMissedDoseMessage,
  formatMedicationTitle,
  resolveCaregiverContact,
  sanitizePhoneForSms,
  sanitizePhoneForWhatsApp,
} from '../utils/storage';

interface CaregiverAlertModalProps {
  alertId: string;
  profile: Profile;
  scheduledTime: string;
  delayMinutes: number;
  medications: Medication[];
  alarmSettings: AlarmSettings;
  autoSendStatus?: 'sending' | 'sent' | 'not_configured' | 'failed' | 'no_phone';
  autoSendChannel?: 'sms' | 'whatsapp';
  autoSendError?: string;
  autoSentAt?: string;
  gatewayConfigured?: boolean;
  onRetryAutoSend?: (alertId: string, to: string, message: string) => void;
  onSaveCaregiverContact: (name: string, phone: string) => void;
  onMarkSent: (alertId: string, channel: 'sms' | 'whatsapp') => void;
  onTakeMedsNow: (alertId: string, medIds: string[]) => void;
  onDismiss: (alertId: string) => void;
}

export const CaregiverAlertModal: React.FC<CaregiverAlertModalProps> = ({
  alertId,
  profile,
  scheduledTime,
  delayMinutes,
  medications,
  alarmSettings,
  autoSendStatus,
  autoSendChannel,
  autoSendError,
  autoSentAt,
  gatewayConfigured = false,
  onRetryAutoSend,
  onSaveCaregiverContact,
  onMarkSent,
  onTakeMedsNow,
  onDismiss,
}) => {
  const resolved = useMemo(
    () => resolveCaregiverContact(profile, alarmSettings),
    [alarmSettings, profile]
  );

  const [caregiverName, setCaregiverName] = useState(resolved.name);
  const [caregiverPhone, setCaregiverPhone] = useState(resolved.phone);
  const [editingContact, setEditingContact] = useState(!resolved.phone);
  const [copied, setCopied] = useState(false);

  const defaultMessage = useMemo(
    () =>
      buildMissedDoseMessage(profile.name, scheduledTime, medications, delayMinutes),
    [delayMinutes, medications, profile.name, scheduledTime]
  );

  const [messageText, setMessageText] = useState(defaultMessage);

  useEffect(() => {
    setMessageText(defaultMessage);
  }, [defaultMessage]);

  useEffect(() => {
    if (!editingContact) {
      setCaregiverName(resolved.name);
      setCaregiverPhone(resolved.phone);
    }
  }, [editingContact, resolved.name, resolved.phone]);

  const smsPhone = sanitizePhoneForSms(caregiverPhone);
  const waPhone = sanitizePhoneForWhatsApp(caregiverPhone);
  const encodedMessage = encodeURIComponent(messageText.trim() || defaultMessage);

  const smsHref = smsPhone ? `sms:${smsPhone}?body=${encodedMessage}` : undefined;
  const whatsappHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodedMessage}`
    : undefined;

  const takeableMeds = medications.filter((m) => !m.paused && m.stock >= m.dosePerIntake);

  const handleSaveContact = () => {
    const cleanPhone = caregiverPhone.trim();
    if (!cleanPhone) return;
    onSaveCaregiverContact(caregiverName.trim() || 'Cuidador', cleanPhone);
    setEditingContact(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText.trim() || defaultMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center bg-slate-950/85 sm:p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label="Aviso al cuidador por medicación no tomada"
    >
      <div className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[92vh] sm:rounded-2xl border border-amber-300/80 bg-white shadow-2xl dark:border-amber-800/70 dark:bg-slate-900">
        <div className="flex justify-center bg-amber-50/90 pt-2.5 pb-1 dark:bg-amber-950/45 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-amber-300/90 dark:bg-amber-800" />
        </div>
        {/* Header */}
        <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-amber-900/60 dark:bg-amber-950/45">
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-sm">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold tabular-nums text-amber-800 dark:text-amber-300">
                  Pasaron {delayMinutes} min · Toma de las {scheduledTime} hs
                </p>
                <h2 className="mt-0.5 text-xl sm:text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                  Avisar al cuidador
                </h2>
                <p className="mt-1 text-[13px] sm:text-xs leading-snug text-slate-600 dark:text-slate-300">
                  Paciente: <strong>{profile.name}</strong> ·{' '}
                  {medications.length === 1
                    ? '1 medicación sin confirmar'
                    : `${medications.length} medicaciones sin confirmar`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(alertId)}
              aria-label="Cerrar aviso al cuidador"
              className="flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {autoSendStatus === 'sending' && (
            <div className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-3 text-xs font-medium text-blue-900 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-200">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600 dark:text-blue-400" />
              <span>Enviando mensaje automáticamente al cuidador...</span>
            </div>
          )}
          {autoSendStatus === 'sent' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/85 px-3.5 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Mensaje automático enviado por{' '}
                <strong>{autoSendChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'}</strong>
                {autoSentAt
                  ? ` a las ${new Date(autoSentAt).toLocaleTimeString('es-AR', {hour: '2-digit', minute: '2-digit'})} hs`
                  : ''}
                .
              </span>
            </div>
          )}
          {autoSendStatus === 'failed' && (
            <div className="rounded-xl border border-red-200 bg-red-50/85 px-3.5 py-3 text-xs font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              <p>{autoSendError || 'No se pudo enviar automáticamente el mensaje.'}</p>
              <p className="mt-1 text-[11px] opacity-85">
                Podés reintentar el envío automático o abrirlo manualmente en SMS / WhatsApp abajo.
              </p>
            </div>
          )}
          {autoSendStatus === 'not_configured' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-3 text-xs leading-snug text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
              Para enviar el SMS/WhatsApp automáticamente sin tocar la pantalla, configurá las
              credenciales de Twilio en <strong>Secretos</strong> del proyecto. Mientras tanto,
              envialo en un toque con los botones de abajo.
            </div>
          )}
          {autoSendStatus === 'no_phone' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-3 text-xs leading-snug text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
              Cargá el número de celular del cuidador abajo (o en <strong>Editar perfil</strong>)
              para poder enviarle el aviso.
            </div>
          )}

          {/* Untaken Medications */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              {medications.length === 1
                ? 'Medicación no tomada de esta hora:'
                : 'Medicaciones no tomadas de esta hora:'}
            </p>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
              {medications.map((med) => (
                <div
                  key={med.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 sm:py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] sm:text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {formatMedicationTitle(med)}
                    </p>
                    <p className="mt-0.5 font-mono text-[13px] sm:text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      Dosis: {med.dosePerIntake} {med.unit} · Stock: {med.stock} {med.unit}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Caregiver Recipient */}
          <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Phone className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Destinatario (cuidador)</span>
              </div>
              {resolved.phone && !editingContact && (
                <button
                  type="button"
                  onClick={() => setEditingContact(true)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  Cambiar
                </button>
              )}
            </div>

            {editingContact ? (
              <div className="mt-2.5 space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={caregiverName}
                    onChange={(e) => setCaregiverName(e.target.value)}
                    placeholder="Nombre del cuidador"
                    className="h-11 sm:h-10 rounded-lg border border-slate-200 bg-white px-3 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <input
                    type="tel"
                    value={caregiverPhone}
                    onChange={(e) => setCaregiverPhone(e.target.value)}
                    placeholder="Ej.: +54 9 11 4555-0192"
                    className="h-11 sm:h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-base sm:text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {resolved.phone && (
                    <button
                      type="button"
                      onClick={() => {
                        setCaregiverName(resolved.name);
                        setCaregiverPhone(resolved.phone);
                        setEditingContact(false);
                      }}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!caregiverPhone.trim()}
                    onClick={handleSaveContact}
                    className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    Guardar contacto
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-1.5">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {caregiverName || 'Cuidador'}{' '}
                  <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                    {caregiverPhone}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {resolved.source === 'profile_caregiver'
                    ? 'Configurado en el perfil del paciente'
                    : resolved.source === 'alarm'
                      ? 'Configurado en Alarma'
                      : 'Tomado de contactos de emergencia del perfil'}
                </p>
              </div>
            )}
          </div>

          {/* Pre-composed Message */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="caregiver-sms-body"
                className="text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Mensaje de texto listo para enviar
              </label>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <textarea
              id="caregiver-sms-body"
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[15px] sm:text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-100 dark:focus:bg-slate-900"
            />
            <p className="mt-1.5 text-xs sm:text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {gatewayConfigured
                ? 'El envío automático está disponible desde el servidor. También podés enviarlo desde tu app de Mensajes (SMS) o WhatsApp.'
                : 'Al tocar los botones de abajo se abrirá tu app de Mensajes (SMS) o WhatsApp con este texto listo para enviar.'}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5 border-t border-slate-200 bg-slate-50/80 px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-slate-950/45">
          {gatewayConfigured && smsPhone && onRetryAutoSend && autoSendStatus !== 'sent' && (
            <button
              type="button"
              disabled={autoSendStatus === 'sending'}
              onClick={() => onRetryAutoSend(alertId, smsPhone, messageText.trim() || defaultMessage)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {autoSendStatus === 'sending' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {autoSendStatus === 'failed'
                ? 'Reintentar envío automático'
                : 'Enviar automáticamente ahora'}
            </button>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {smsHref ? (
              <a
                href={smsHref}
                onClick={() => onMarkSent(alertId, 'sms')}
                className="inline-flex h-12 sm:h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm sm:text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <MessageSquare className="h-4 w-4" />
                Enviar SMS al cuidador
              </a>
            ) : (
              <span className="inline-flex h-12 sm:h-11 items-center justify-center gap-2 rounded-xl bg-blue-600/40 px-4 text-sm sm:text-xs font-semibold text-white/90 whitespace-nowrap">
                <MessageSquare className="h-4 w-4" />
                Ingresá un teléfono arriba
              </span>
            )}

            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onMarkSent(alertId, 'whatsapp')}
                className="inline-flex h-12 sm:h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm sm:text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                Enviar por WhatsApp
              </a>
            ) : (
              <span className="inline-flex h-12 sm:h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600/40 px-4 text-sm sm:text-xs font-semibold text-white/90 whitespace-nowrap">
                <Send className="h-4 w-4" />
                WhatsApp (requiere número)
              </span>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => onDismiss(alertId)}
              className="inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm sm:text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              Cerrar aviso
            </button>

            {takeableMeds.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onTakeMedsNow(
                    alertId,
                    takeableMeds.map((m) => m.id)
                  )
                }
                className="inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm sm:text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50 whitespace-nowrap"
              >
                <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                {takeableMeds.length > 1
                  ? 'Ya las tomó (descontar stock)'
                  : 'Ya la tomó (descontar stock)'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
