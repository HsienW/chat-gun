import { i18n } from './index';
import { formatFileSize } from './locale-format';
import type { LocalizedText, TranslationKey } from './localized-text';

type TextParams = Readonly<NonNullable<LocalizedText['params']>>;
type ParameterFormatter = (params: TextParams, locale?: string) => string | number | undefined;
type ParameterFormatters = Readonly<Record<string, ParameterFormatter>>;

const ENVELOPE_FIELDS = ['source', 'stage', 'provider', 'code', 'message', 'raw', 'details', 'cause'] as const;

const formatEnvelopeLines: ParameterFormatter = (params, locale) =>
  ENVELOPE_FIELDS.flatMap(field => {
    const value = params[field];
    if (value === undefined) return [];
    const label = i18n.t(`errors:errorEnvelope.${field}`, { lng: locale });
    const separator = field === 'details' || field === 'cause' ? ':\n' : ': ';
    return [label + separator + value];
  }).join('\n');

function imageSizeParameter(field: 'actual' | 'max'): ParameterFormatter {
  return (params, locale) => {
    if (typeof params.actual === 'number' && typeof params.max === 'number') {
      return formatFileSize(field === 'actual' ? params.actual : params.max, locale);
    }
    return params[field];
  };
}

const IMAGE_SIZE_FORMATTERS = {
  actual: imageSizeParameter('actual'),
  max: imageSizeParameter('max'),
} as const;

// Each entry names the interpolation parameters expected by its resource.
export const LOCALIZED_TEXT_FORMATTERS: ReadonlyMap<TranslationKey, ParameterFormatters> =
  new Map<TranslationKey, ParameterFormatters>([
    ['errors:errorEnvelope.formatted', { lines: formatEnvelopeLines }],
    ['errors:imageUpload.imageTooLarge', IMAGE_SIZE_FORMATTERS],
    ['errors:imageUpload.processedImageTooLarge', IMAGE_SIZE_FORMATTERS],
  ]);
