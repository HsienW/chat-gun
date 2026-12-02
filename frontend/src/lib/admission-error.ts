import admissionCatalog from '@/i18n/locales/zh-TW/admission.json';
import { parseErrorEnvelope } from '@/types/errors';

// The existing zh-TW regression fixtures also use this canonical catalog.
const { unknown: unknownAdmission, ...knownAdmissionMessages } = admissionCatalog.codes;
export const ADMISSION_MESSAGES = knownAdmissionMessages;
void unknownAdmission;
export const ADMISSION_CODE_LABELS = {
  usage_budget_exhausted: 'admission:codes.usage_budget_exhausted',
  usage_budget_unavailable: 'admission:codes.usage_budget_unavailable',
  run_quota_exhausted: 'admission:codes.run_quota_exhausted',
  run_concurrency_limited: 'admission:codes.run_concurrency_limited',
  feature_disabled: 'admission:codes.feature_disabled',
  unknown: 'admission:codes.unknown',
} as const;
export type AdmissionFailure = { code: string; budgetScope?: string; retryAt?: number };

export function parseAdmissionFailure(value: unknown, now = Date.now()): AdmissionFailure | undefined {
  const candidate = value instanceof Error ? ('text' in value ? value.text : value.message) : value;
  const envelope = parseErrorEnvelope(candidate);
  if (!envelope || (envelope.error.stage !== 'run_admission' && !(envelope.error.code !== 'unknown' && Object.prototype.hasOwnProperty.call(ADMISSION_CODE_LABELS, envelope.error.code)))) return undefined;
  const { code, details } = envelope.error;
  const retryAfter = details?.retryAfter;
  return { code, ...(typeof details?.budgetScope === 'string' ? { budgetScope: details.budgetScope } : {}),
    ...(typeof retryAfter === 'number' && Number.isSafeInteger(retryAfter) && retryAfter > 0 && Number.isSafeInteger(now + retryAfter * 1000)
      ? { retryAt: now + retryAfter * 1000 } : {}),
  };
}

/** SDK 0.0.74 consumes the body before its hook; capture a clone at the fetch boundary. */
export function createAdmissionTransport(baseFetch: typeof fetch) {
  const failures = new WeakMap<Response, unknown>();
  return {
    fetch: (async (input, init) => {
      const response = await baseFetch(input, init);
      if (!response.ok) {
        try {
          const payload: unknown = await response.clone().json();
          if (parseAdmissionFailure(payload)) failures.set(response, payload);
        } catch { /* Other transport errors keep their existing SDK handling. */ }
      }
      return response;
    }) satisfies typeof fetch,
    onFailedResponseHook: async (response?: Response): Promise<boolean> => {
      const payload = response ? failures.get(response) : undefined;
      if (payload !== undefined) throw new Error(JSON.stringify(payload));
      return false;
    },
  };
}
