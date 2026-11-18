// services/studentApi.ts — Student Module API service (mock with realistic delays)
import { REVIEWS_STORE } from '../mocks/reviews';
import { APPLICATIONS_STORE, STUDENT_POSTS_STORE } from '../mocks/studentPosts';
import { TUTORS_STORE } from '../mocks/tutors';
import type { Application, ApplicationStatus, Review, TuitionPost, TutorFilters, TutorProfile } from '../types';

export class ApiError extends Error {
  constructor(message: string, public readonly code: number = 500) {
    super(message);
    this.name = 'ApiError';
  }
}

function delay(): Promise<void> {
  return new Promise((res) => setTimeout(res, 400 + Math.random() * 400));
}

// ── GET /tutors ──────────────────────────────────────────────────
export async function getTutors(filters?: TutorFilters): Promise<TutorProfile[]> {
  await delay();
  let results = [...TUTORS_STORE];
  if (!filters) return results;

  const { search, subject, classLevel, area, minSalary, maxSalary, teachingMethod } = filters;

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subjects.some((s) => s.toLowerCase().includes(q)) ||
        t.university.toLowerCase().includes(q) ||
        t.areas.some((a) => a.toLowerCase().includes(q)),
    );
  }
  if (subject) results = results.filter((t) => t.subjects.includes(subject));
  if (classLevel) results = results.filter((t) => t.classLevels.includes(classLevel));
  if (area) results = results.filter((t) => t.areas.includes(area));
  if (minSalary !== undefined) results = results.filter((t) => t.expectedSalary >= minSalary);
  if (maxSalary !== undefined) results = results.filter((t) => t.expectedSalary <= maxSalary);
  if (teachingMethod && teachingMethod !== 'Both') {
    results = results.filter(
      (t) => t.teachingMethod === teachingMethod || t.teachingMethod === 'Both',
    );
  }
  return results;
}

// ── GET /tutors/:id ──────────────────────────────────────────────
export async function getTutorById(id: string): Promise<TutorProfile> {
  await delay();
  const tutor = TUTORS_STORE.find((t) => t.id === id);
  if (!tutor) throw new ApiError('Tutor not found.', 404);
  return { ...tutor };
}

// ── POST /tuition-posts ──────────────────────────────────────────
export async function createTuitionPost(
  data: Omit<TuitionPost, 'id' | 'createdAt' | 'applicantCount'>,
): Promise<TuitionPost> {
  await delay();
  const newPost: TuitionPost = {
    ...data,
    id: `spost-${Date.now()}`,
    createdAt: new Date().toISOString(),
    applicantCount: 0,
  };
  STUDENT_POSTS_STORE.push(newPost);
  return { ...newPost };
}

// ── DELETE /tuition-posts/:id ────────────────────────────────────
export async function deletePost(postId: string): Promise<void> {
  await delay();
  const index = STUDENT_POSTS_STORE.findIndex((p) => p.id === postId);
  if (index === -1) throw new ApiError('Post not found.', 404);
  STUDENT_POSTS_STORE.splice(index, 1);
}

// ── GET /student/tuition-posts ───────────────────────────────────
export async function getMyPosts(studentId: string): Promise<TuitionPost[]> {
  await delay();
  return STUDENT_POSTS_STORE.filter((p) => p.studentId === studentId).map((p) => ({ ...p }));
}

// ── GET /tuition-posts/:id/applicants ───────────────────────────
export async function getApplicants(postId: string): Promise<Application[]> {
  await delay();
  return APPLICATIONS_STORE.filter((a) => a.postId === postId).map((a) => ({
    ...a,
    tutor: { ...a.tutor },
  }));
}

// ── PATCH /applications/:id/status ──────────────────────────────
export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
): Promise<Application> {
  await delay();
  const index = APPLICATIONS_STORE.findIndex((a) => a.id === applicationId);
  if (index === -1) throw new ApiError('Application not found.', 404);

  const app = APPLICATIONS_STORE[index];
  if (app.status !== 'pending') {
    throw new ApiError('Only pending applications can be updated.', 409);
  }

  APPLICATIONS_STORE[index] = { ...app, status };
  return { ...APPLICATIONS_STORE[index], tutor: { ...APPLICATIONS_STORE[index].tutor } };
}


// ── GET /tutors/:id/reviews ──────────────────────────────────────
export async function getTutorReviews(tutorId: string): Promise<Review[]> {
  await delay();
  return REVIEWS_STORE.filter((r) => r.tutorId === tutorId).map((r) => ({ ...r }));
}

// ── POST /tutors/:id/reviews ─────────────────────────────────────
export async function submitReview(
  tutorId: string,
  studentId: string,
  studentName: string,
  rating: number,
  comment: string,
): Promise<Review> {
  await delay();

  // Prevent duplicate review from same student
  const existing = REVIEWS_STORE.find(
    (r) => r.tutorId === tutorId && r.studentId === studentId,
  );
  if (existing) throw new ApiError('You have already reviewed this tutor.', 409);

  const newReview: Review = {
    id: `rev-${Date.now()}`,
    tutorId,
    studentId,
    studentName,
    rating,
    comment,
    createdAt: new Date().toISOString(),
  };
  REVIEWS_STORE.push(newReview);

  // Recalculate tutor's average rating in TUTORS_STORE
  const tutorIndex = TUTORS_STORE.findIndex((t) => t.id === tutorId);
  if (tutorIndex !== -1) {
    const allReviews = REVIEWS_STORE.filter((r) => r.tutorId === tutorId);
    const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
    TUTORS_STORE[tutorIndex] = {
      ...TUTORS_STORE[tutorIndex],
      rating: Math.round(avg * 10) / 10,
      reviewCount: allReviews.length,
    };
  }

  return { ...newReview };
}

// ── PATCH /tuition-posts/:id/status ─────────────────────────────
export async function updatePostStatus(
  postId: string,
  status: TuitionPost['status'],
): Promise<TuitionPost> {
  await delay();
  const index = STUDENT_POSTS_STORE.findIndex((p) => p.id === postId);
  if (index === -1) throw new ApiError('Post not found.', 404);
  STUDENT_POSTS_STORE[index] = { ...STUDENT_POSTS_STORE[index], status };
  return { ...STUDENT_POSTS_STORE[index] };
}
