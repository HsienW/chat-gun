import { useTranslation } from 'react-i18next';
import { translateEnumLabel, type TranslationKey } from '@/i18n/localized-text';
import { useState } from 'react';
import { ChevronRight, CircleAlert, ShieldCheck } from 'lucide-react';

import {
  requestSubjectRight,
  type ReceiptPartStatus,
  type SubjectRightWorkflow,
} from '@/lib/subject-rights';

const STATUS_LABELS = {
  requested: 'subjectRights:status.requested',
  in_progress: 'subjectRights:status.in_progress',
  completed: 'subjectRights:status.completed',
  failed: 'subjectRights:status.failed',
  expired: 'subjectRights:status.expired',
  unknown: 'subjectRights:status.unknown',
} as const satisfies Record<SubjectRightWorkflow['status'] | 'unknown', TranslationKey>;

const PART_LABELS = {
  completed: 'subjectRights:part.completed',
  skipped: 'subjectRights:part.skipped',
  retained_by_policy: 'subjectRights:part.retained_by_policy',
  failed: 'subjectRights:part.failed',
  unknown: 'subjectRights:part.unknown',
} as const satisfies Record<ReceiptPartStatus | 'unknown', TranslationKey>;


export function SubjectRightsPanel({
  fetchImpl = fetch,
  confirmAction = (message: string) => window.confirm(message),
}: {
  fetchImpl?: typeof fetch;
  confirmAction?: (message: string) => boolean;
}) {
  const { t } = useTranslation('subjectRights');
  const [workflow, setWorkflow] = useState<SubjectRightWorkflow>();
  const [consentGranted, setConsentGranted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const submit = async (
    kind: 'export' | 'deletion' | 'consent',
    extra: Record<string, unknown> = {},
  ) => {
    setPending(true);
    setError(false);
    try {
      const workflowId = `${kind}-${crypto.randomUUID()}`;
      setWorkflow(await requestSubjectRight(kind, {
        workflowId,
        idempotencyKey: workflowId,
        ...extra,
      }, fetchImpl));
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  const toggleConsent = async () => {
    const nextGranted = !consentGranted;
    if (!nextGranted && !confirmAction(t('consent.confirmWithdrawal'))) return;
    await submit('consent', {
      policyVersion: 1,
      status: nextGranted ? 'granted' : 'withdrawn',
      scope: 'personalization',
    });
    setConsentGranted(nextGranted);
  };

  return (
    <details className="group text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-3 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="flex-1">{t('panelTitle')}</span>
        <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="mx-3 mb-3 mt-1 rounded-lg border border-border bg-background p-3">
        <div className="flex flex-col items-stretch gap-2">
          <button type="button" className="rounded-md border px-3 py-1 disabled:opacity-50" disabled={pending}
            onClick={() => void submit('export')}>{t('export.action')}</button>
          <button type="button" role="switch" aria-checked={consentGranted}
            className="rounded-md border px-3 py-1 disabled:opacity-50" disabled={pending}
            onClick={() => void toggleConsent()}>{t('consent.label')}{consentGranted ? t('consent.on') : t('consent.off')}</button>
          <button type="button" className="flex items-center justify-center gap-2 rounded-md border border-border px-3 py-1 text-white disabled:opacity-50"
            disabled={pending} onClick={() => {
              if (confirmAction(t('deletion.confirm'))) void submit('deletion');
            }}>
            <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
            {t('deletion.action')}
          </button>
        </div>
        {pending && <p className="mt-2" role="status">{t('request.pending')}</p>}
        {error && <p className="mt-2 text-red-700" role="alert">{t('request.failure')}</p>}
        {workflow && (
          <div className="mt-3" aria-live="polite">
            <p>{t('request.status')}{translateEnumLabel(STATUS_LABELS, workflow.status)}</p>
            {workflow.receipt && (
              <ul className="mt-2 space-y-1">
                {workflow.receipt.parts.map((part) => (
                  <li key={part.storeId}>{part.storeId}：{translateEnumLabel(PART_LABELS, part.status)}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
