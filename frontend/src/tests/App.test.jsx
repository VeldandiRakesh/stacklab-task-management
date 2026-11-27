import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from '../pages/LoginPage';
import ConflictAlert from '../components/ConflictAlert';
import ForbiddenPage from '../pages/ForbiddenPage';
import NotFoundPage from '../pages/NotFoundPage';
import { AuthProvider } from '../context/AuthContext';
import api from '../services/api';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  },
}));

describe('Frontend Core Components & Pages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  test('renders LoginPage and validates empty form submission', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Stacklab Workspace/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
    });
  });

  test('displays server error on invalid login', async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'Invalid email or password' } },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/you@stacklab.io/i), {
      target: { value: 'wrong@stacklab.io' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: 'BadPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument();
    });
  });

  test('renders ConflictAlert on 409 conflict and triggers refresh', () => {
    const onRefresh = jest.fn();
    render(
      <ConflictAlert
        message="This task was modified by another user."
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Concurrent Update Conflict/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Refresh Latest Task/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('renders 403 Forbidden and 404 Not Found pages', () => {
    const { unmount } = render(
      <MemoryRouter>
        <ForbiddenPage />
      </MemoryRouter>
    );
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText(/Unauthorized Access/i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument();
  });
});
