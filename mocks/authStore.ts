// mocks/authStore.ts — Student auth store

export interface MockStudent {
  id: string;
  email: string;
  password: string;
  name: string;
  phone: string;
  role: 'student';
}

export const STUDENTS_STORE: MockStudent[] = [
  {
    id: 'student-001',
    email: 'rahim@example.com',
    password: 'password123',
    name: 'Rahim Uddin',
    phone: '01712345678',
    role: 'student',
  },
];

let _currentStudentId: string | null = null;

export function getCurrentStudentId(): string | null {
  return _currentStudentId;
}

export function setCurrentStudentId(id: string | null): void {
  _currentStudentId = id;
}

export function findStudentByEmail(email: string): MockStudent | undefined {
  return STUDENTS_STORE.find((s) => s.email.toLowerCase() === email.toLowerCase());
}

export function updateStudentById(
  id: string,
  data: Partial<Pick<MockStudent, 'name' | 'phone'>>,
): MockStudent | undefined {
  const index = STUDENTS_STORE.findIndex((s) => s.id === id);
  if (index === -1) return undefined;
  STUDENTS_STORE[index] = { ...STUDENTS_STORE[index], ...data };
  return STUDENTS_STORE[index];
}
