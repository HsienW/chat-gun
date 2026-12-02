import type { AgentRuntimeEvent } from '@/types/agent-runtime-events';
import { i18n } from '@/i18n';
// Display dispatch marker only. Real tools must not use this name.
export const IMAGE_RECOGNITION_TOOL_NAME = 'analyze_images';

export const RUNTIME_EVENT_NODE_KEYS = {
  analyzeImages: IMAGE_RECOGNITION_TOOL_NAME,
  buildContextPack: 'build_context_pack',
  planResearch: 'plan_research',
  targetedTools: 'targeted_tools',
  searchWeb: 'search_web',
  fetchSources: 'fetch_sources',
  rankSources: 'rank_sources',
  extractEvidence: 'extract_evidence',
  verifyCitations: 'verify_citations',
  synthesizeAnswer: 'synthesize_answer',
} as const;

export const RUNTIME_EVENT_LABELS = {
  get timelineTitle() { return i18n.t('runtimeEvents:timelineTitle'); },
  get loadingStart() { return i18n.t('runtimeEvents:loadingStart'); },
  get loading() { return i18n.t('runtimeEvents:loading'); },
  get emptyTitle() { return i18n.t('runtimeEvents:emptyTitle'); },
  get emptyDescription() { return i18n.t('runtimeEvents:emptyDescription'); },
  get imageRecognitionFailureMessage() { return i18n.t('runtimeEvents:imageRecognitionFailureMessage'); },
  contextSources: {
    message: (index: number, role: string) => i18n.t('runtimeEvents:contextSources.message', { index, role }),
    asset: (index: number) => i18n.t('runtimeEvents:contextSources.asset', { index }),
    tool: (index: number) => i18n.t('runtimeEvents:contextSources.tool', { index }),
    get fallback() { return i18n.t('runtimeEvents:contextSources.fallback'); },
  },
} as const;

export const RUNTIME_EVENT_ICON_BY_TYPE: Partial<
  Record<AgentRuntimeEvent['type'], 'loading' | 'plan' | 'tool' | 'context' | 'answer'>
> = {
  'agent.tool.start': 'loading',
  'agent.plan.start': 'plan',
  'agent.tool.success': 'tool',
  'agent.tool.error': 'tool',
  'agent.context.build': 'context',
  'agent.answer.stream': 'answer',
};
