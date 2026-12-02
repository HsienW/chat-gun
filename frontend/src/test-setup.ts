import "@testing-library/jest-dom";
import { beforeAll } from 'vitest';
import { initializeI18n } from './i18n';

beforeAll(() => initializeI18n({ locale: 'zh-TW', strict: true }));
