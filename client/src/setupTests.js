// Jest setup file
require('@testing-library/jest-dom');

// Mock ResizeObserver for jsdom environment used by @react-three/fiber
class ResizeObserver {
  constructor(callback) {}
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserver;
