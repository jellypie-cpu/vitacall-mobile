import { apiRequest, deleteToken, saveToken } from './api';
import { LoginResponse, RegisterPayload, User } from '../types/models';

export async function loginUser(email: string, password: string): Promise<LoginResponse> {
  const res = await apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
    authenticated: false,
  });
  if (res.token) {
    await saveToken(res.token);
  }
  return res;
}

export async function registerStudent(payload: RegisterPayload): Promise<LoginResponse> {
  const res = await apiRequest<LoginResponse>('/api/auth/register', {
    method: 'POST',
    body: payload,
    authenticated: false,
  });
  if (res.token) {
    await saveToken(res.token);
  }
  return res;
}

export async function fetchCurrentUser(): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/api/auth/me', {
    method: 'GET',
    authenticated: true,
  });
}

export async function updateUserProfile(updates: Partial<User>): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/api/users/profile', {
    method: 'PUT',
    body: updates,
    authenticated: true,
  });
}

export async function logoutUser(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST', authenticated: true });
  } catch {
    // Always clear local secure token even if server is offline
  } finally {
    await deleteToken();
  }
}
