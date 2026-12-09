import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { DiagnosticsModal } from './DiagnosticsModal';

describe('DiagnosticsModal', () => {
  it('is marked aria-modal so global shortcuts are suspended while open', () => {
    render(<DiagnosticsModal open onOpenChange={() => {}} />);
    expect(document.querySelector('[role="dialog"][aria-modal="true"]')).not.toBeNull();
  });
});
