import { formatDateTime } from '@/i18n/locale-format';
import { useTranslation } from 'react-i18next';
import { translateEnumLabel } from '@/i18n/localized-text';
import { ADMISSION_CODE_LABELS, type AdmissionFailure } from '@/lib/admission-error';

export function AdmissionNotice({ failure }: { failure: AdmissionFailure }) {
  const { t } = useTranslation('admission');
  const retryDate = failure.retryAt === undefined ? undefined : new Date(failure.retryAt);
  const message = translateEnumLabel(ADMISSION_CODE_LABELS, failure.code);
  return <div role="status" className="mx-auto mt-16 max-w-3xl rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground">
    <p>{failure.code === 'usage_budget_exhausted' && failure.budgetScope === 'deep_research' ? t('deepResearchPaused') : message}</p>
    {failure.retryAt !== undefined && <p className="mt-1 text-muted-foreground">{t('retryTime')}<time dateTime={retryDate && Number.isFinite(retryDate.getTime()) ? retryDate.toISOString() : undefined}>{formatDateTime(failure.retryAt)}</time></p>}
  </div>;
}
