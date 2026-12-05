import '@testing-library/jest-dom';

if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = () => {};
}

if (typeof ResizeObserver === 'undefined') {
  class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
}
