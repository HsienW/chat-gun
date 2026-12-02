import { i18n } from '@/i18n';
import { translateEnumLabel } from '@/i18n/localized-text';
import type {
  DedupReason,
  OperationStateValue,
  OrderOperationKind,
  OrderOperationState,
} from './commerce-cards';
import type { StreamErrorKind } from './stream-activity-state';

export interface OperationStateDisplay {
  label: string;
  description: string;
  tone: 'pending' | 'progress' | 'success' | 'neutral' | 'warning' | 'danger';
}


const OPERATION_STATE_TONES = {
  "requested": "pending",
  "awaiting_approval": "pending",
  "approved": "progress",
  "executing": "progress",
  "confirmed": "success",
  "deduplicated": "neutral",
  "failed": "danger",
  "approval_denied": "neutral",
  "approval_expired": "neutral",
  "cancelled_before_effect": "neutral",
  "outcome_unknown": "warning",
  "unknown": "neutral"
} as const satisfies Record<OrderOperationState | 'unknown', OperationStateDisplay['tone']>;

export function getOperationStateDisplay(state: OperationStateValue): OperationStateDisplay {
  const value = state.known ? state.value : 'unknown';
  return {
    label: i18n.t(`commerce:state.${value}.label`),
    description: i18n.t(`commerce:state.${value}.description`),
    tone: OPERATION_STATE_TONES[value],
  };
}

const KIND_KEYS = {
  refund_request: 'commerce:kind.refund_request',
  cancel: 'commerce:kind.cancel',
  unknown: 'commerce:kind.unknown',
} as const;
const DEDUP_KEYS = {
  committed_result_reused: 'commerce:dedup.committed_result_reused',
  in_flight_duplicate: 'commerce:dedup.in_flight_duplicate',
  original_outcome_unknown: 'commerce:dedup.original_outcome_unknown',
  unknown: 'commerce:dedup.unknown',
} as const;

export const OPERATION_KIND_LABELS = {
  get refund_request() { return translateEnumLabel(KIND_KEYS, 'refund_request'); },
  get cancel() { return translateEnumLabel(KIND_KEYS, 'cancel'); },
} as const satisfies Record<OrderOperationKind, string>;

export const DEDUP_REASON_LABELS = {
  get committed_result_reused() { return translateEnumLabel(DEDUP_KEYS, 'committed_result_reused'); },
  get in_flight_duplicate() { return translateEnumLabel(DEDUP_KEYS, 'in_flight_duplicate'); },
  get original_outcome_unknown() { return translateEnumLabel(DEDUP_KEYS, 'original_outcome_unknown'); },
} as const satisfies Record<DedupReason, string>;

export const COMMERCE_LABELS = {
  get mockNotice() { return i18n.t('commerce:actions.mockNotice'); },
  get order() { return i18n.t('commerce:actions.order'); },
  get deadline() { return i18n.t('commerce:actions.deadline'); },
  get deadlinePassed() { return i18n.t('commerce:actions.deadlinePassed'); },
  get approve() { return i18n.t('commerce:actions.approve'); },
  get deny() { return i18n.t('commerce:actions.deny'); },
  get cancelRequest() { return i18n.t('commerce:actions.cancelRequest'); },
  get originalOperation() { return i18n.t('commerce:actions.originalOperation'); },
  get originalOperationUnavailable() { return i18n.t('commerce:actions.originalOperationUnavailable'); },
  get reconciliationTask() { return i18n.t('commerce:actions.reconciliationTask'); },
  get reasonCode() { return i18n.t('commerce:actions.reasonCode'); },
  get externalOperation() { return i18n.t('commerce:actions.externalOperation'); },
  get errorCode() { return i18n.t('commerce:actions.errorCode'); },
  unsupportedCards: (count: number) => i18n.t('commerce:actions.unsupportedCards', { count }),
} as const;

export type ConfirmationSubmitError = { kind: StreamErrorKind; code?: string };

export type ConfirmationSubmission =
  | { approvalId: string; status: 'submitting' }
  | { approvalId: string; status: 'failed'; error: ConfirmationSubmitError };

const SUBMIT_ERROR_MESSAGES = {
  timeout: 'commerce:submit.timeout',
  abort: 'commerce:submit.abort',
  generic: 'commerce:submit.generic',
  unknown: 'commerce:submit.unknown',
} as const;

export function getSubmitErrorMessage(error: ConfirmationSubmitError): string {
  return translateEnumLabel(SUBMIT_ERROR_MESSAGES, error.kind);
}
