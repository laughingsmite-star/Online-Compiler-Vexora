import '@testing-library/jest-dom/vitest';
import React from 'react';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
}

vi.mock('@/lib/monacoSetup', () => ({
  configureMonacoLocal: () => {},
}));

vi.mock('@monaco-editor/react', () => ({
  default: ({
    value,
    onChange,
    path,
  }: {
    value?: string;
    onChange?: (val: string) => void;
    path?: string;
  }) =>
    React.createElement('textarea', {
      'data-testid': 'monaco-mock',
      'aria-label': `Code editor ${path ?? ''}`,
      value: value ?? '',
      onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange?.(e.target.value),
    }),
}));
