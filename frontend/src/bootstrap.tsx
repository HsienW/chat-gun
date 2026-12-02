import type { ReactNode } from 'react';
import { initializeI18n } from './i18n';

const INITIALIZATION_ERROR_MESSAGES = {
  title: '無法初始化語言設定 / Unable to initialize language settings',
  reload: '重新載入 / Reload',
} as const;

export async function renderApplication(render: (node: ReactNode) => void, application: ReactNode, initialize = initializeI18n) {
  try {
    await initialize();
  } catch {
    render(<main role="alert">
      <h1>{INITIALIZATION_ERROR_MESSAGES.title}</h1>
      <button onClick={() => window.location.reload()}>{INITIALIZATION_ERROR_MESSAGES.reload}</button>
    </main>);
    return;
  }
  render(application);
}
