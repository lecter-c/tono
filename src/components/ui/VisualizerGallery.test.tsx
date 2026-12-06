import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { VISUALIZER_CATALOG } from '../../data/visualizerCatalog';
import { VisualizerGallery } from './VisualizerGallery';

describe('VisualizerGallery', () => {
  it('renders all catalog visualizers with SVG silhouettes and highlights the selected one', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<VisualizerGallery value="gyroscope3d" onChange={onChange} />);

    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(VISUALIZER_CATALOG.length);

    const activeBtn = screen.getByRole('button', { name: /Jiroskop/i });
    expect(activeBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Çift Sarmal/i }));
    expect(onChange).toHaveBeenCalledWith('doubleHelix3d');
  });
});
