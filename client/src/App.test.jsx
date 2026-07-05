// src/App.test.jsx
import { render, screen } from '@testing-library/react';
import App from './App';

test('UI layout renders components in correct order', () => {
  render(<App />);
  const header = screen.getByTestId('header');
  const leftSidebar = screen.getByTestId('left-sidebar');
  const centerViewport = screen.getByTestId('center-viewport');
  const rightSidebar = screen.getByTestId('right-sidebar');

  // Ensure each element is in the document
  expect(header).toBeInTheDocument();
  expect(leftSidebar).toBeInTheDocument();
  expect(centerViewport).toBeInTheDocument();
  expect(rightSidebar).toBeInTheDocument();

  // Verify DOM order using compareDocumentPosition
  const order = [header, leftSidebar, centerViewport, rightSidebar];
  for (let i = 0; i < order.length - 1; i++) {
    const pos = order[i].compareDocumentPosition(order[i + 1]);
    // DOCUMENT_POSITION_FOLLOWING = 4
    expect(pos & 4).toBeTruthy();
  }
});
