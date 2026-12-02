import { renderLocalizedText } from '@/i18n/localized-text';
import type { ProcessedEvent } from '@/components/ActivityTimeline';

export function renderActivity(event: ProcessedEvent, locale: string) {
  return {
    eventType: event.eventType,
    title: typeof event.title === 'string' ? event.title : renderLocalizedText(event.title, locale),
    data: event.localizedData ? renderLocalizedText(event.data, locale) : event.data,
  };
}
