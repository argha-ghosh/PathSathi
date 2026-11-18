// mocks/studentPosts.ts — Student's tuition posts + applicants
import type { Application, TuitionPost } from '../types';
import { getCurrentStudentId } from './authStore';
import { TUTORS_STORE } from './tutors';

function currentId(): string {
  return getCurrentStudentId() ?? 'student-001';
}

export const STUDENT_POSTS_STORE: TuitionPost[] = [
  {
    id: 'spost-01',
    get studentId() { return currentId(); },
    studentName: 'Samiul',
    title: 'Need Math Tutor for Class 9',
    subject: 'Math',
    classLevel: 'Class 9',
    numberOfStudents: 1,
    tutorGender: 'Any',
    teachingMethod: 'Home Tuition',
    daysPerWeek: 3,
    preferredTime: 'Evening (5pm–9pm)',
    division: 'Dhaka',
    district: 'Dhaka',
    area: 'Mirpur',
    minSalary: 4000,
    maxSalary: 6000,
    description: 'Looking for a dedicated math tutor for my son in Class 9. Needs help with algebra, geometry, and trigonometry.',
    status: 'open',
    createdAt: '2026-10-18T10:00:00Z',
    applicantCount: 3,
  },
  {
    id: 'spost-02',
    get studentId() { return currentId(); },
    studentName: 'Samiul',
    title: 'English Tutor for SSC Preparation',
    subject: 'English',
    classLevel: 'SSC',
    numberOfStudents: 1,
    tutorGender: 'Female',
    teachingMethod: 'Home Tuition',
    daysPerWeek: 2,
    preferredTime: 'Afternoon (12pm–5pm)',
    division: 'Dhaka',
    district: 'Dhaka',
    area: 'Mirpur',
    minSalary: 3500,
    maxSalary: 5000,
    description: 'Need a female English tutor for SSC exam prep. Focus on grammar, writing, and comprehension.',
    status: 'open',
    createdAt: '2026-10-22T09:00:00Z',
    applicantCount: 1,
  },
];

function findTutor(id: string): TuitionPost['studentId'] extends string ? TuitionPost : never {
  return TUTORS_STORE.find((t) => t.id === id) as any;
}

export const APPLICATIONS_STORE: Application[] = [
  {
    id: 'appl-01',
    postId: 'spost-01',
    tutorId: 'tutor-001',
    tutor: TUTORS_STORE[0],
    message: 'I am a 3rd-year CSE student at AIUB with 2 years of math tutoring experience. I have helped 8 students pass their SSC exams. I can provide structured lessons with weekly assessments.',
    status: 'pending',
    appliedAt: '2026-10-20T10:00:00Z',
  },
  {
    id: 'appl-02',
    postId: 'spost-01',
    tutorId: 'tutor-007',
    tutor: TUTORS_STORE[6],
    message: 'I am a Math graduate with 5 years of experience teaching Class 9-10 students. I have helped 25+ students achieve A+ in board exams. I am confident I can help your child excel.',
    status: 'pending',
    appliedAt: '2026-10-21T14:00:00Z',
  },
  {
    id: 'appl-03',
    postId: 'spost-01',
    tutorId: 'tutor-010',
    tutor: TUTORS_STORE[9],
    message: 'EEE student at AIUB offering affordable and effective math tutoring for Class 9 students in Mirpur area. Available evenings.',
    status: 'pending',
    appliedAt: '2026-10-23T09:30:00Z',
  },
  {
    id: 'appl-04',
    postId: 'spost-02',
    tutorId: 'tutor-004',
    tutor: TUTORS_STORE[3],
    message: 'I specialize in English and Bangla tutoring for SSC students. Patient and encouraging, I focus on building confidence in writing and grammar.',
    status: 'pending',
    appliedAt: '2026-10-24T11:00:00Z',
  },
];
