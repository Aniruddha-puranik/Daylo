import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('gsap', () => ({
  gsap: {
    context: (fn: () => void) => { fn(); return { revert: () => {} }; },
    from: vi.fn(),
    to: vi.fn((_el, config) => config.onComplete?.()),
    registerPlugin: vi.fn(),
    utils: { toArray: () => [] },
    fromTo: vi.fn(),
  },
}));

import HomePage from '../app/page';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function openWorkspace() {
  localStorage.setItem('daylo_name', JSON.stringify('Aniru'));
  localStorage.setItem('daylo_tour_seen', 'true');
  render(<HomePage />);
  fireEvent.click(screen.getByRole('button', { name: /explore the workspace/i }));
}

describe('accessibility, keyboard interactions, and data backup enhancements', () => {
  it('renders an accessible skip-to-content link that targets the main content landmark', () => {
    openWorkspace();
    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink).toBeInTheDocument();
    expect(skipLink).toHaveAttribute('href', '#main-content');
    const main = document.getElementById('main-content');
    expect(main).toBeInTheDocument();
  });

  it('provides dialog role on creation modal and closes it with the Escape key', () => {
    openWorkspace();
    fireEvent.click(screen.getByRole('button', { name: /add task/i }));
    const dialog = screen.getByRole('dialog', { name: 'Add a task' });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Add a task' })).not.toBeInTheDocument();
  });

  it('submits the creation form when pressing Enter in the title input', async () => {
    openWorkspace();
    fireEvent.click(screen.getByRole('button', { name: /add task/i }));
    const taskInput = screen.getByPlaceholderText('What needs to get done?');
    fireEvent.change(taskInput, { target: { value: 'Keyboard submitted task' } });
    fireEvent.keyDown(taskInput, { key: 'Enter' });

    expect(await screen.findByText('Keyboard submitted task')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Add a task' })).not.toBeInTheDocument();
  });

  it('renders backup export and import controls in Settings', () => {
    openWorkspace();
    fireEvent.click(screen.getAllByRole('button', { name: 'Settings' })[0]);
    expect(screen.getByRole('button', { name: 'Export backup' })).toBeInTheDocument();
    expect(screen.getByText('Import backup')).toBeInTheDocument();
  });
});
