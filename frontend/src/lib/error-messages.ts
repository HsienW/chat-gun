import { i18n } from '@/i18n';

export const STREAM_ERROR_FIELDS = {
  source: 'frontend', stage: 'langgraph_stream', unknownCode: 'unknown_error',
} as const;

export const FRONTEND_ERROR_MESSAGES = {
  errorEnvelope: {
    get source() { return i18n.t('errors:errorEnvelope.source'); },
    get stage() { return i18n.t('errors:errorEnvelope.stage'); },
    get provider() { return i18n.t('errors:errorEnvelope.provider'); },
    get code() { return i18n.t('errors:errorEnvelope.code'); },
    get message() { return i18n.t('errors:errorEnvelope.message'); },
    get raw() { return i18n.t('errors:errorEnvelope.raw'); },
    get details() { return i18n.t('errors:errorEnvelope.details'); },
    get cause() { return i18n.t('errors:errorEnvelope.cause'); },
  },
  answerStream: {
    get interrupted() { return i18n.t('errors:answerStream.interrupted'); },
    get timeout() { return i18n.t('errors:answerStream.timeout'); },
    get refused() { return i18n.t('errors:answerStream.refused'); },
    get regenerate() { return i18n.t('errors:answerStream.regenerate'); },
  },
  rateLimit: {
    get title() { return i18n.t('errors:rateLimit.title'); },
    message: (count: number) => i18n.t('errors:rateLimit.message', { count }),
  },
  imageUpload: {
    get dialogTitle() { return i18n.t('errors:imageUpload.dialogTitle'); },
    get close() { return i18n.t('errors:imageUpload.close'); },
    get invalidImage() { return i18n.t('errors:imageUpload.invalidImage'); },
    get emptyFile() { return i18n.t('errors:imageUpload.emptyFile'); },
    get readFailed() { return i18n.t('errors:imageUpload.readFailed'); },
    get encodeFailed() { return i18n.t('errors:imageUpload.encodeFailed'); },
    get contextUnavailable() { return i18n.t('errors:imageUpload.contextUnavailable'); },
    uploadingStatus: {
      get queued() { return i18n.t('errors:imageUpload.uploadingStatus.queued'); },
      get processing() { return i18n.t('errors:imageUpload.uploadingStatus.processing'); },
      get completed() { return i18n.t('errors:imageUpload.uploadingStatus.completed'); },
      get failed() { return i18n.t('errors:imageUpload.uploadingStatus.failed'); },
      get unknown() { return i18n.t('errors:imageUpload.uploadingStatus.unknown'); },
    },
    uploadButtonTitle: (count: number) => i18n.t('errors:imageUpload.uploadButtonTitle', { count }),
    removeImageLabel: (fileName: string) => i18n.t('errors:imageUpload.removeImageLabel', { fileName }),
    tooManyImages: (count: number) => i18n.t('errors:imageUpload.tooManyImages', { count }),
    remainingSlots: (count: number) => i18n.t('errors:imageUpload.remainingSlots', { count }),
    unsupportedExtension: (extension: string) => i18n.t('errors:imageUpload.unsupportedExtension', {
      extension: extension || i18n.t('errors:imageUpload.noExtension'),
    }),
    unsupportedMimeType: (mimeType: string) => i18n.t('errors:imageUpload.unsupportedMimeType', {
      mimeType: mimeType || i18n.t('errors:imageUpload.unknownMimeType'),
    }),
    imageTooLarge: (actual: string, max: string) => i18n.t('errors:imageUpload.imageTooLarge', { actual, max }),
    processedImageTooLarge: (actual: string, max: string) => i18n.t('errors:imageUpload.processedImageTooLarge', { actual, max }),
    dimensionsTooLarge: (width: number, height: number) => i18n.t('errors:imageUpload.dimensionsTooLarge', { width, height }),
  },
} as const;
