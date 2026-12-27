import { AsyncLocalStorage } from "node:async_hooks";
import type { ProviderUsage } from "./price-table.js";

const current = new AsyncLocalStorage<UsageObservation>();

/** Child async resources retain their own scope until the run is sealed. */
export class UsageObservation {
  failures = 0;
  private observer?: (event: Readonly<ProviderUsage>) => void;

  constructor(observer: (event: Readonly<ProviderUsage>) => void) {
    this.observer = observer;
  }

  run<T>(work: () => T): T {
    return current.run(this, work);
  }

  close(): void {
    this.observer = undefined;
  }

  static record(event: ProviderUsage): void {
    const scope = current.getStore();
    if (!scope?.observer) return;
    try {
      scope.observer({ ...event });
    } catch {
      scope.failures++;
    }
  }
}
