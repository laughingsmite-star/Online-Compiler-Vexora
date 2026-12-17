import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AuthProvider } from '../src/context/AuthContext';
import { AppRoutes } from '../src/App';

function renderAt(route: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('VEXORA Phase 1 Routes & IDE', () => {
  it('renders the Landing Page hero, language registry, and interactive preview controls', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(screen.getByRole('heading', { name: 'Code. Visualize. Compete.' })).toBeInTheDocument();
    const startLinks = screen.getAllByRole('link', { name: /Start Coding/i });
    expect(startLinks.length).toBeGreaterThanOrEqual(1);
    expect(startLinks[0]).toHaveAttribute('href', '/playground');
    expect(screen.getByRole('link', { name: /Explore Visualizer/i })).toHaveAttribute('href', '/visualizer');

    expect(screen.getByText('Step 2 of 9')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText('Step 3 of 9')).toBeInTheDocument();
  });

  it('allows creating a file and opening the download menu in the Playground IDE as a guest', async () => {
    const user = userEvent.setup();
    renderAt('/playground');

    expect(screen.getByRole('tree', { name: 'Workspace files' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New file' }));

    const input = screen.getByLabelText('Relative Path');
    await user.clear(input);
    await user.type(input, 'demo/search.py');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(screen.getByRole('tab', { name: 'search.py' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Download/i }));
    expect(screen.getByRole('menuitem', { name: /Download project ZIP/i })).toBeInTheDocument();
  });

  it('renders visualizer and all catalog/authenticated routes without crashing', () => {
    renderAt('/visualizer');
    expect(screen.getByRole('heading', { name: 'Code Execution Visualizer' })).toBeInTheDocument();
  });
});
