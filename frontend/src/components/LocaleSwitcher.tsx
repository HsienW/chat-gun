import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { setLocale } from '@/i18n';
import { SUPPORTED_LOCALES } from '@/i18n/locale-config';

export function LocaleSwitcher() {
  const { t, i18n } = useTranslation(['settings'] as const);
  const [switching, setSwitching] = useState(false);
  const [notice, setNotice] = useState<'settings:language.saveFailed' | 'settings:language.switchFailed' | null>(null);

  async function selectLanguage(value: string) {
    const selected = SUPPORTED_LOCALES.find(({ code }) => code === value);
    if (!selected || switching) return;
    setSwitching(true);
    setNotice(null);
    try {
      const { persisted } = await setLocale(selected.code);
      if (!persisted) setNotice('settings:language.saveFailed');
    } catch {
      setNotice('settings:language.switchFailed');
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="fixed top-4 right-4 z-50">
      <Select value={i18n.language} onValueChange={selectLanguage} disabled={switching}>
        <SelectTrigger aria-label={t('settings:language.label')} className="bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {SUPPORTED_LOCALES.map(({ code, name }) => (
            <SelectItem key={code} value={code}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div role="status" className="absolute top-full right-0 mt-2 w-max max-w-[min(18rem,100vw-2rem)] text-right text-sm">
        {notice && <p className="rounded-md border bg-popover p-2 text-popover-foreground shadow-md">{t(notice)}</p>}
      </div>
    </div>
  );
}
