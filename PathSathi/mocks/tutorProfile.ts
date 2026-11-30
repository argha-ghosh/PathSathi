import type { TutorProfile } from '../types/tutor';

const INITIAL_VERIFICATION: TutorProfile['verification'] = {
  status: 'rejected',
  reason:
    'Your national ID document was not clearly visible. Please re-upload a high-quality scan.',
};

export const PROFILE_STORE: { value: TutorProfile } = {
  value: {
    id: 'tutor-001',
    name: 'Argha Ghosh',
    university: 'American International University-Bangladesh (AIUB)',
    department: 'Computer Science and Engineering',
    year: '3rd Year',
    subjects: ['Math', 'Physics', 'ICT'],
    classLevels: ['Class 8', 'Class 9', 'Class 10', 'SSC', 'HSC'],
    areas: ['Mirpur', 'Dhanmondi', 'Mohammadpur'],
    expectedSalary: 5000,
    experience:
      'Two years of tutoring experience with 8 students. Specialise in helping students build problem-solving skills for board exams.',
    availability: ['Sat', 'Sun', 'Mon', 'Wed'],
    bio: 'CSE student at AIUB passionate about teaching. I believe every student can excel with the right guidance and practice.',
    verification: INITIAL_VERIFICATION,
  },
};
