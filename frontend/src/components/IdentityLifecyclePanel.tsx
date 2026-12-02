import { useTranslation } from 'react-i18next';
import { translateEnumLabel, type TranslationKey } from '@/i18n/localized-text';
import { useId, useState, type FormEvent } from 'react';
import { ChevronRight, Link2 } from 'lucide-react';

import {
  classifyIdentityFailure,
  migrateAnonymousIdentity,
  type IdentityFailure,
} from '@/lib/identity-lifecycle';

type AccountStatus =
  | 'pending_verification'
  | 'active'
  | 'recovery_restricted'
  | 'suspended'
  | 'deletion_pending'
  | 'deleted';
type SessionStatus = 'active' | 'expired' | 'revoked' | 'compromised';

const ACCOUNT_LABELS = {
  pending_verification: 'identity:account.pending_verification',
  active: 'identity:account.active',
  recovery_restricted: 'identity:account.recovery_restricted',
  suspended: 'identity:account.suspended',
  deletion_pending: 'identity:account.deletion_pending',
  deleted: 'identity:account.deleted',
  unknown: 'identity:account.unknown',
} as const satisfies Record<AccountStatus | 'unknown', TranslationKey>;

const SESSION_LABELS = {
  active: 'identity:session.active',
  expired: 'identity:session.expired',
  revoked: 'identity:session.revoked',
  compromised: 'identity:session.compromised',
  unknown: 'identity:session.unknown',
} as const satisfies Record<SessionStatus | 'unknown', TranslationKey>;

export function IdentityLifecyclePanel({
  accountStatus,
  sessionStatus,
  identityFailure,
  onMigrate,
}: {
  accountStatus?: AccountStatus;
  sessionStatus?: SessionStatus;
  identityFailure?: IdentityFailure;
  onMigrate?: () => Promise<void>;
}) {
  const { t } = useTranslation('identity');
  const [migrationState, setMigrationState] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [migrationFormOpen, setMigrationFormOpen] = useState(false);
  const migrationFormId = useId();
  const recoveryAction = classifyIdentityFailure(identityFailure);

  const handleMigration = async () => {
    if (!onMigrate || migrationState === 'pending') return;
    setMigrationState('pending');
    try {
      await onMigrate();
      setMigrationState('success');
    } catch {
      setMigrationState('error');
    }
  };

  const handleMigrationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (migrationState === 'pending') return;
    const form = new FormData(event.currentTarget);
    setMigrationState('pending');
    try {
      const result = await migrateAnonymousIdentity({
        schemaVersion: '1.0.0',
        anonymousId: String(form.get('anonymousId') ?? ''),
        anonymousSessionId: String(form.get('anonymousSessionId') ?? ''),
        anonymousDeviceId: String(form.get('anonymousDeviceId') ?? ''),
        anonymousCredential: String(form.get('anonymousCredential') ?? ''),
        idempotencyKey: `migration-${crypto.randomUUID()}`,
      });
      if (result.result === 'conflict') throw new Error('IDENTITY_MIGRATION_CONFLICT');
      event.currentTarget.reset();
      setMigrationFormOpen(false);
      setMigrationState('success');
    } catch {
      setMigrationState('error');
    }
  };

  return (
    <section className="text-sm" aria-label={t('panelTitle')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {accountStatus && <span>{t('accountLabel')}{translateEnumLabel(ACCOUNT_LABELS, accountStatus)}</span>}
        {sessionStatus && <span>{t('sessionLabel')}{translateEnumLabel(SESSION_LABELS, sessionStatus)}</span>}
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          aria-expanded={onMigrate ? undefined : migrationFormOpen}
          aria-controls={onMigrate ? undefined : migrationFormId}
          disabled={migrationState === 'pending'}
          onClick={() => onMigrate
            ? void handleMigration()
            : setMigrationFormOpen((open) => !open)}
        >
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="flex-1">{migrationState === 'pending' ? t('link.pending') : t('link.action')}</span>
          {!onMigrate && <ChevronRight className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${migrationFormOpen ? 'rotate-90' : ''}`} aria-hidden="true" />}
        </button>
      </div>
      {migrationFormOpen && !onMigrate && (
        <form id={migrationFormId} className="mx-3 mb-3 mt-1 grid gap-3 rounded-lg border border-border bg-background p-3 [&_input]:min-w-0 [&_input]:bg-background" onSubmit={(event) => void handleMigrationSubmit(event)}>
          <label className="grid gap-1">{t('link.anonymousId')}<input name="anonymousId" required className="rounded border px-2 py-1" /></label>
          <label className="grid gap-1">{t('link.sessionId')}<input name="anonymousSessionId" required className="rounded border px-2 py-1" /></label>
          <label className="grid gap-1">{t('link.deviceId')}<input name="anonymousDeviceId" required className="rounded border px-2 py-1" /></label>
          <label className="grid gap-1">{t('link.credential')}<input name="anonymousCredential" type="password" required autoComplete="off" className="rounded border px-2 py-1" /></label>
          <button type="submit" className="rounded-md border px-3 py-1">{t('link.confirm')}</button>
        </form>
      )}
      {recoveryAction === 'reauth' && <p className="mt-2 text-amber-700">{t('recovery.reauthenticate')}</p>}
      {recoveryAction === 'safe_degrade' && <p className="mt-2 text-amber-700">{t('recovery.restricted')}</p>}
      {migrationState === 'success' && <p className="mt-2 text-green-700">{t('link.success')}</p>}
      {migrationState === 'error' && <p className="mt-2 text-red-700">{t('link.failure')}</p>}
    </section>
  );
}
