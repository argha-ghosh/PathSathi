// services/authApi.ts — Student auth service (mock)
import { STUDENTS_STORE, findStudentByEmail, setCurrentStudentId, type MockStudent } from '../mocks/authStore';
import type { StudentUser } from '../types';

function delay(ms = 700): Promise<void> {
  return new Promise((res) => setTimeout(res, ms));
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

// POST /auth/login
export async function login(email: string, password: string): Promise<StudentUser> {
  await delay();
  const user = findStudentByEmail(email);
  if (!user || user.password !== password) {
    throw new AuthError('Invalid email or password. Please try again.');
  }
  setCurrentStudentId(user.id);
  return { id: user.id, email: user.email, name: user.name, role: 'student' };
}

// POST /auth/register
export async function register(
  name: string,
  email: string,
  password: string,
  phone: string,
): Promise<StudentUser> {
  await delay();
  const existing = findStudentByEmail(email);
  if (existing) {
    throw new AuthError('An account with this email already exists.');
  }
  const newStudent: MockStudent = {
    id: `student-${Date.now()}`,
    email: email.toLowerCase().trim(),
    password,
    name: name.trim(),
    phone: phone.trim(),
    role: 'student',
  };
  STUDENTS_STORE.push(newStudent);
  setCurrentStudentId(newStudent.id);
  return { id: newStudent.id, email: newStudent.email, name: newStudent.name, role: 'student' };
}

// POST /auth/logout
export async function logout(): Promise<void> {
  await delay(200);
  setCurrentStudentId(null);
}

// PUT /auth/profile
export async function updateProfile(
  id: string,
  data: { name: string; phone: string },
): Promise<StudentUser> {
  await delay(500);
  const { updateStudentById } = await import('../mocks/authStore');
  const updated = updateStudentById(id, data);
  if (!updated) throw new AuthError('User not found.');
  return { id: updated.id, email: updated.email, name: updated.name, role: 'student' };
}
