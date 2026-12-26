import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { InputForm } from '@/components/InputForm';
import { ModelProfileContext } from '@/lib/model-profile';
import { AgentId } from '@/types/agents';

function renderForm(
  overrides: Partial<React.ComponentProps<typeof InputForm>> = {},
  shopModel = 'shop-fixture',
) {
  const props: React.ComponentProps<typeof InputForm> = {
    onSubmit: vi.fn(),
    onCancel: vi.fn(),
    isLoading: false,
    hasHistory: false,
    targetAgentId: AgentId.DEEP_RESEARCHER,
    onNewConversation: vi.fn(),
    newConversationDisabled: false,
    ...overrides,
  };
  render(
    <ModelProfileContext value={{ status: 'ready', models: {
      [AgentId.CHATBOT]: 'chat-fixture',
      [AgentId.SHOPPING_ASSISTANT]: shopModel,
      [AgentId.DEEP_RESEARCHER]: 'research-fixture',
    } }}>
      <InputForm {...props} />
    </ModelProfileContext>
  );
  return props;
}

describe('InputForm model selection', () => {
  it('submits effort and attachments without a model', () => {
    const { onSubmit } = renderForm();

    const input = screen.getByPlaceholderText('輸入你的問題...');
    fireEvent.change(input, { target: { value: '幫我查台北今天的天氣' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false });

    expect(onSubmit).toHaveBeenCalledWith('幫我查台北今天的天氣', 'medium', []);
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
    expect(screen.getByRole('combobox', { name: '模型' })).toHaveTextContent('research-fixture');
    expect(screen.getByRole('combobox', { name: '' })).toHaveTextContent('中');
  });

  it.each([
    [AgentId.CHATBOT, 'chat-fixture'],
    [AgentId.SHOPPING_ASSISTANT, 'shop-fixture'],
  ])('shows only the answer model selector for %s', (targetAgentId, model) => {
    renderForm({ targetAgentId });
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    expect(screen.getByRole('combobox', { name: '模型' })).toHaveTextContent(model);
  });

  it.each([
    { hasHistory: false, model: 'qwen-plus' },
    { hasHistory: true, model: 'qwen3.7-plus' },
    { hasHistory: true, model: 'vendor-' + 'x'.repeat(110) },
  ])('keeps the full shop model in the trigger and title (case %#)', ({ hasHistory, model }) => {
    renderForm({ targetAgentId: AgentId.SHOPPING_ASSISTANT, hasHistory }, model);

    const trigger = screen.getByRole('combobox', { name: '模型' });
    expect(trigger.textContent).toBe(model);
    expect(trigger).toHaveAttribute('title', model);
    // jsdom cannot measure clipping. Guard the width rule on the single-control row.
    expect(trigger.parentElement).toHaveClass('max-w-full');
    expect(trigger.parentElement).not.toHaveClass('sm:max-w-[90%]');
  });

  it('keeps the model and cancellation available during a run with history', () => {
    const { onCancel } = renderForm({ hasHistory: true, isLoading: true });
    expect(screen.getByRole('combobox', { name: '模型' })).toHaveTextContent('research-fixture');
    fireEvent.click(screen.getByTestId('chat-cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe('InputForm entry controls', () => {
  it('offers no agent selector', () => {
    renderForm({ targetAgentId: AgentId.CHATBOT });

    expect(screen.queryByText('Agent')).not.toBeInTheDocument();
    expect(screen.queryByText(/Math Solver|MCP Agent/)).not.toBeInTheDocument();
  });

  it('shows the deep research switch only when the entry offers it', () => {
    const onChange = vi.fn();
    renderForm({
      targetAgentId: AgentId.CHATBOT,
      deepResearch: { enabled: false, locked: false, onChange },
    });

    const toggle = screen.getByRole('switch', { name: /深度研究/ });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('locks the deep research switch with an accessible explanation', () => {
    const onChange = vi.fn();
    renderForm({
      targetAgentId: AgentId.DEEP_RESEARCHER,
      deepResearch: { enabled: true, locked: true, onChange },
    });

    const toggle = screen.getByRole('switch', { name: /深度研究/ });
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveAccessibleDescription('回覆進行中或等待澄清時無法切換深度研究');
    fireEvent.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has no deep research switch without the entry option', () => {
    renderForm({ targetAgentId: AgentId.SHOPPING_ASSISTANT });

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('starts a new conversation through the entry instead of reloading the page', () => {
    const { onNewConversation } = renderForm({
      hasHistory: true,
      targetAgentId: AgentId.CHATBOT,
    });

    fireEvent.click(screen.getByRole('button', { name: /新對話/ }));
    expect(onNewConversation).toHaveBeenCalledTimes(1);
  });
});
