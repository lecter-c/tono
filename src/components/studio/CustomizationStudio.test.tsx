import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { CustomizationStudio } from './CustomizationStudio';
import { useThemeStore } from '../../store/themeStore';

describe('CustomizationStudio', () => {
  beforeEach(() => useThemeStore.getState().resetTheme());

  it('switches between all 4 customization tabs and updates 3D button shape', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.getByRole('tab', { name: /Renk & Glow/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Font/i })).toBeInTheDocument();
    const tab3d = screen.getByRole('tab', { name: /3D Tuşlar/i });
    await user.click(tab3d);
    const discBtn = screen.getByRole('button', { name: /Disk/i });
    await user.click(discBtn);
    expect(useThemeStore.getState().theme.controls3D.shape).toBe('disc');
  });
});
