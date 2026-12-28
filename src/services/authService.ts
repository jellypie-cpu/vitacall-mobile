import {
  getLocalSessionUid,
  getLocalUsers,
  saveLocalUsers,
  setLocalSessionUid,
  StoredLocalUser,
} from './localDb';
import { RegisterPayload, User } from '../types/models';

function stripPassword(u: StoredLocalUser): User {
  const { password: _removed, ...safe } = u;
  return safe;
}

export async function loginUser(email: string, password: string): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  const users = await getLocalUsers();
  const found = users.find(
    (u) => u.email.toLowerCase() === cleanEmail && u.password === password
  );
  if (!found) {
    throw new Error('Invalid email or password. Register a new account if you are a new user.');
  }
  await setLocalSessionUid(found.id);
  return stripPassword(found);
}

export async function registerStudent(payload: RegisterPayload): Promise<User> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const users = await getLocalUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists on this device.');
  }

  const newUser: StoredLocalUser = {
    id: `USR-${Date.now()}`,
    name: payload.name.trim(),
    email: cleanEmail,
    password: payload.password,
    role: 'requester',
    studentId: payload.studentId.trim(),
    courseAndYear: payload.courseAndYear.trim() || 'BSIT',
    phone: payload.phone.trim(),
    boardingHouse: payload.boardingHouse.trim(),
    address: payload.address.trim(),
    landmark: payload.landmark.trim(),
  };

  await saveLocalUsers([newUser, ...users]);
  await setLocalSessionUid(newUser.id);
  return stripPassword(newUser);
}

export async function getStoredLocalUser(): Promise<User | null> {
  const uid = await getLocalSessionUid();
  if (!uid) return null;
  const users = await getLocalUsers();
  const found = users.find((u) => u.id === uid);
  return found ? stripPassword(found) : null;
}

export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<User> {
  const users = await getLocalUsers();
  const updatedList = users.map((u) => (u.id === uid ? { ...u, ...updates } : u));
  await saveLocalUsers(updatedList);
  const updated = updatedList.find((u) => u.id === uid);
  if (!updated) throw new Error('User profile not found.');
  return stripPassword(updated);
}

export async function logoutUser(): Promise<void> {
  await setLocalSessionUid(null);
}
