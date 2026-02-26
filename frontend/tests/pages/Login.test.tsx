import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Login } from '../../src/pages/Login';
import { ApiError } from '../../src/api/client';

describe('Login Page', () => {
  const mockOnLogin = vi.fn();
  const mockOnRegister = vi.fn();

  const defaultProps = {
    onLogin: mockOnLogin,
    onRegister: mockOnRegister,
    loginError: null,
    registerError: null,
    isLoginPending: false,
    isRegisterPending: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderLogin = (props = {}) => {
    return render(<Login {...defaultProps} {...props} />);
  };

  describe('Login Mode', () => {
    it('should render login form by default', () => {
      renderLogin();

      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Email address')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    });

    it('should show demo credentials hint', () => {
      renderLogin();

      expect(screen.getByText(/demo@example.com/)).toBeInTheDocument();
    });

    it('should call onLogin with credentials when form is submitted', () => {
      renderLogin();

      const emailInput = screen.getByPlaceholderText('Email address');
      const passwordInput = screen.getByPlaceholderText('Password');

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password123' } });

      const submitButton = screen.getByRole('button', { name: 'Sign in' });
      fireEvent.click(submitButton);

      expect(mockOnLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    it('should show loading state when login is pending', () => {
      renderLogin({ isLoginPending: true });

      expect(screen.getByRole('button', { name: 'Loading...' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
    });

    it('should display login error', () => {
      const error = new ApiError('Invalid credentials', 401);
      renderLogin({ loginError: error });

      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });

    it('should display generic error message for non-ApiError', () => {
      const error = new Error('Network error');
      renderLogin({ loginError: error });

      expect(screen.getByText('An error occurred')).toBeInTheDocument();
    });
  });

  describe('Register Mode', () => {
    it('should switch to register mode when clicking Register link', () => {
      renderLogin();

      const registerLink = screen.getByText('Register');
      fireEvent.click(registerLink);

      expect(screen.getByText('Create your account')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Register' })).toBeInTheDocument();
    });

    it('should hide demo credentials in register mode', () => {
      renderLogin();

      fireEvent.click(screen.getByText('Register'));

      expect(screen.queryByText(/demo@example.com/)).not.toBeInTheDocument();
    });

    it('should call onRegister with credentials when form is submitted in register mode', () => {
      renderLogin();

      fireEvent.click(screen.getByText('Register'));

      const emailInput = screen.getByPlaceholderText('Email address');
      const passwordInput = screen.getByPlaceholderText('Password');

      fireEvent.change(emailInput, { target: { value: 'newuser@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'newpassword' } });

      const submitButton = screen.getByRole('button', { name: 'Register' });
      fireEvent.click(submitButton);

      expect(mockOnRegister).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'newpassword',
      });
    });

    it('should show loading state when register is pending', () => {
      renderLogin({ isRegisterPending: true });

      fireEvent.click(screen.getByText('Register'));

      expect(screen.getByRole('button', { name: 'Loading...' })).toBeInTheDocument();
    });

    it('should display register error', () => {
      const error = new ApiError('Email already exists', 400);
      renderLogin({ registerError: error });

      fireEvent.click(screen.getByText('Register'));

      expect(screen.getByText('Email already exists')).toBeInTheDocument();
    });

    it('should switch back to login mode when clicking Sign in link', () => {
      renderLogin();

      fireEvent.click(screen.getByText('Register'));
      expect(screen.getByText('Create your account')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Sign in'));
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should have required email field', () => {
      renderLogin();

      const emailInput = screen.getByPlaceholderText('Email address');
      expect(emailInput).toHaveAttribute('required');
    });

    it('should have required password field', () => {
      renderLogin();

      const passwordInput = screen.getByPlaceholderText('Password');
      expect(passwordInput).toHaveAttribute('required');
    });

    it('should have email type for email input', () => {
      renderLogin();

      const emailInput = screen.getByPlaceholderText('Email address');
      expect(emailInput).toHaveAttribute('type', 'email');
    });

    it('should have password type for password input', () => {
      renderLogin();

      const passwordInput = screen.getByPlaceholderText('Password');
      expect(passwordInput).toHaveAttribute('type', 'password');
    });
  });

  describe('Input State', () => {
    it('should update email input value', () => {
      renderLogin();

      const emailInput = screen.getByPlaceholderText('Email address');
      fireEvent.change(emailInput, { target: { value: 'updated@example.com' } });

      expect(emailInput).toHaveValue('updated@example.com');
    });

    it('should update password input value', () => {
      renderLogin();

      const passwordInput = screen.getByPlaceholderText('Password');
      fireEvent.change(passwordInput, { target: { value: 'updatedpassword' } });

      expect(passwordInput).toHaveValue('updatedpassword');
    });

    it('should preserve input values when switching modes', () => {
      renderLogin();

      const emailInput = screen.getByPlaceholderText('Email address');
      const passwordInput = screen.getByPlaceholderText('Password');

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'testpass' } });

      // Switch to register mode
      fireEvent.click(screen.getByText('Register'));

      expect(screen.getByPlaceholderText('Email address')).toHaveValue('test@example.com');
      expect(screen.getByPlaceholderText('Password')).toHaveValue('testpass');
    });
  });
});
