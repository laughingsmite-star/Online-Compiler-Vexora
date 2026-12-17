import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearByokConfig, loadByokConfig, maskApiKey, saveByokConfig } from '../src/lib/ai/byokStore';
import { AiAssistantPanel } from '../src/components/ide/AiAssistantPanel';

describe('BYOK Storage & Guided AI Assistant', () => {
  beforeEach(() => {
    clearByokConfig();
  });

  it('stores keys in sessionStorage or localStorage as requested and masks keys safely', () => {
    saveByokConfig({
      provider: 'gemini',
      apiKey: 'AIzaTestSecretKey1234',
      model: 'gemini-4-hydrogen',
      storageMode: 'session',
    });
    expect(window.sessionStorage.getItem('vexora.ai.byok.v1')).toBeTruthy();
    expect(window.localStorage.getItem('vexora.ai.byok.v1')).toBeNull();
    expect(loadByokConfig()?.provider).toBe('gemini');
    expect(maskApiKey('AIzaTestSecretKey1234')).toBe('AIza••••1234');

    clearByokConfig();
    expect(loadByokConfig()).toBeNull();
  });

  it('renders Guided Setup instructions and honest unavailable error when no key is set', async () => {
    const user = userEvent.setup();
    render(
      <AiAssistantPanel
        language="python"
        fileName="main.py"
        code="print(42)"
        selectedCode=""
        trace={null}
      />
    );

    expect(screen.getByText(/Guided API Key Setup \(BYOK\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Key Portal/i })).toHaveAttribute(
      'href',
      'https://aistudio.google.com/apikey'
    );

    await user.click(screen.getByRole('button', { name: /Explain Program/i }));
    expect(await screen.findByText('AI Provider Unavailable')).toBeInTheDocument();
  });
});
