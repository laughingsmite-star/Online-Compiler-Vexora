import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  clearGuestContributions,
  loadGuestContributions,
  recordGuestContribution,
} from '../src/lib/guestActivity';
import { ContributionHeatmap } from '../src/components/profile/ContributionHeatmap';

describe('Guest Contributions & Heatmap Component', () => {
  beforeEach(() => {
    clearGuestContributions();
  });

  it('deduplicates guest contribution events by category and sourceRef', () => {
    expect(recordGuestContribution('visualization', 'trace:main.py:100', 1, 'UTC')).toBe(true);
    expect(recordGuestContribution('visualization', 'trace:main.py:100', 1, 'UTC')).toBe(false);
    expect(loadGuestContributions().length).toBe(1);
  });

  it('renders ContributionHeatmap with year selector and streak badges', () => {
    const year = new Date().getFullYear();
    render(
      <ContributionHeatmap
        records={[{ date: `${year}-03-15`, category: 'submission', points: 4 }]}
        streak={{
          currentStreak: 3,
          longestStreak: 7,
          lastActiveDate: `${year}-03-15`,
          timezone: 'UTC',
          freezeTokens: 1,
        }}
      />
    );

    expect(screen.getByRole('grid', { name: `Contribution heatmap for ${year}` })).toBeInTheDocument();
    expect(screen.getByText('Streak: 3d')).toBeInTheDocument();
    expect(screen.getByText('Best: 7d')).toBeInTheDocument();
    expect(screen.getByText('Freeze: 1')).toBeInTheDocument();
  });
});
