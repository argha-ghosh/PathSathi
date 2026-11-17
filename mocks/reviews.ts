// mocks/reviews.ts — Seed reviews for tutors
import type { Review } from '../types';

export const REVIEWS_STORE: Review[] = [
  // tutor-001 Arif Hassan
  { id: 'rev-01', tutorId: 'tutor-001', studentId: 'student-001', studentName: 'Rahim Uddin',    rating: 5, comment: 'Excellent teacher! My son improved significantly in Math within a month.', createdAt: '2026-10-01T10:00:00Z' },
  { id: 'rev-02', tutorId: 'tutor-001', studentId: 'student-002', studentName: 'Karim Ahmed',    rating: 4, comment: 'Very patient and explains concepts clearly. Highly recommended.', createdAt: '2026-10-05T14:00:00Z' },
  { id: 'rev-03', tutorId: 'tutor-001', studentId: 'student-003', studentName: 'Fatema Begum',   rating: 5, comment: 'Great with ICT. My daughter got A+ in her exams after his classes.', createdAt: '2026-10-10T09:00:00Z' },

  // tutor-002 Nadia Islam
  { id: 'rev-04', tutorId: 'tutor-002', studentId: 'student-004', studentName: 'Sumon Islam',    rating: 5, comment: 'Outstanding Physics tutor. She makes complex topics very easy to understand.', createdAt: '2026-10-02T11:00:00Z' },
  { id: 'rev-05', tutorId: 'tutor-002', studentId: 'student-005', studentName: 'Riya Das',        rating: 5, comment: 'Helped my son crack HSC Physics. Very dedicated and punctual.', createdAt: '2026-10-08T16:00:00Z' },

  // tutor-003 Rakib Ahmed
  { id: 'rev-06', tutorId: 'tutor-003', studentId: 'student-006', studentName: 'Habib Rahman',   rating: 5, comment: 'BUET grad — his Higher Math classes are truly premium quality.', createdAt: '2026-09-28T10:00:00Z' },
  { id: 'rev-07', tutorId: 'tutor-003', studentId: 'student-007', studentName: 'Nasrin Akter',   rating: 4, comment: 'Good teacher but sometimes sessions run a bit short.', createdAt: '2026-10-03T13:00:00Z' },

  // tutor-004 Sumaiya Akter
  { id: 'rev-08', tutorId: 'tutor-004', studentId: 'student-008', studentName: 'Mitu Khanam',    rating: 4, comment: 'Very friendly and encouraging. My daughter loves her English classes.', createdAt: '2026-10-07T15:00:00Z' },

  // tutor-005 Jahid Hossain
  { id: 'rev-09', tutorId: 'tutor-005', studentId: 'student-009', studentName: 'Polash Miah',    rating: 3, comment: 'Decent for Accounting basics. Could improve explanation depth.', createdAt: '2026-10-12T10:00:00Z' },

  // tutor-006 Farhan Kabir
  { id: 'rev-10', tutorId: 'tutor-006', studentId: 'student-010', studentName: 'Liza Sultana',   rating: 5, comment: 'Makes Chemistry so fun! Real-life examples are very helpful.', createdAt: '2026-10-15T09:00:00Z' },

  // tutor-007 Tania Begum
  { id: 'rev-11', tutorId: 'tutor-007', studentId: 'student-011', studentName: 'Arman Hossain',  rating: 5, comment: '5 years experience shows. Best Math tutor I have found in Dhaka.', createdAt: '2026-09-20T14:00:00Z' },
  { id: 'rev-12', tutorId: 'tutor-007', studentId: 'student-012', studentName: 'Shirin Akter',   rating: 5, comment: 'Helped my son get A+ in SSC Higher Math. Extremely professional.', createdAt: '2026-09-25T11:00:00Z' },
  { id: 'rev-13', tutorId: 'tutor-007', studentId: 'student-013', studentName: 'Mosaddek Ali',   rating: 4, comment: 'Very good at breaking down hard problems step by step.', createdAt: '2026-10-01T16:00:00Z' },

  // tutor-008 Imran Chowdhury
  { id: 'rev-14', tutorId: 'tutor-008', studentId: 'student-014', studentName: 'Rubina Parvin',  rating: 4, comment: 'Great Physics tutor, very enthusiastic and relatable for teenagers.', createdAt: '2026-10-11T10:00:00Z' },

  // tutor-009 Priya Das
  { id: 'rev-15', tutorId: 'tutor-009', studentId: 'student-015', studentName: 'Tamim Iqbal',    rating: 5, comment: 'Medical student with incredible Biology knowledge. My daughter got into her first choice college!', createdAt: '2026-10-09T09:00:00Z' },
  { id: 'rev-16', tutorId: 'tutor-009', studentId: 'student-016', studentName: 'Samia Haque',    rating: 5, comment: 'Best Biology tutor for HSC. Very thorough and organized.', createdAt: '2026-10-14T14:00:00Z' },

  // tutor-010 Sabbir Rahman
  { id: 'rev-17', tutorId: 'tutor-010', studentId: 'student-017', studentName: 'Tahmid Hossain', rating: 4, comment: 'Good affordable tutoring for Class 6–8 students. Very patient with kids.', createdAt: '2026-10-16T11:00:00Z' },
];
