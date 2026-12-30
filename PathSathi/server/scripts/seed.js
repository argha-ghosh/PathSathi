// scripts/seed.js
// Re-runnable seed — safe to run multiple times.
// Uses INSERT ... ON CONFLICT DO NOTHING with stable UUIDs so rows are
// never duplicated.  Wipes nothing.

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const pool   = require('../lib/db');

// ── Stable seed IDs ───────────────────────────────────────────────
// Keeping these fixed means re-running never inserts duplicates.
const IDS = {
  // users
  adminUser:     'a0000000-0000-0000-0000-000000000001',
  mod1:          'a0000000-0000-0000-0000-000000000002',
  student1:      'a0000000-0000-0000-0000-000000000003',
  student2:      'a0000000-0000-0000-0000-000000000004',
  student3:      'a0000000-0000-0000-0000-000000000005',
  tutor1:        'a0000000-0000-0000-0000-000000000006', // approved
  tutor2:        'a0000000-0000-0000-0000-000000000007', // pending
  tutor3:        'a0000000-0000-0000-0000-000000000008', // rejected
  tutor4:        'a0000000-0000-0000-0000-000000000009', // approved, accepted but not reviewed
  warnedUser:    'a0000000-0000-0000-0000-000000000010', // student with warnings

  // tutor_profiles
  tprofile1:     'b0000000-0000-0000-0000-000000000001',
  tprofile2:     'b0000000-0000-0000-0000-000000000002',
  tprofile3:     'b0000000-0000-0000-0000-000000000003',
  tprofile4:     'b0000000-0000-0000-0000-000000000004',

  // categories
  catMath:       'c0000000-0000-0000-0000-000000000001',
  catPhysics:    'c0000000-0000-0000-0000-000000000002',
  catEnglish:    'c0000000-0000-0000-0000-000000000003',
  catChemistry:  'c0000000-0000-0000-0000-000000000004',
  catBiology:    'c0000000-0000-0000-0000-000000000005',
  catClass9:     'c0000000-0000-0000-0001-000000000001',
  catClass10:    'c0000000-0000-0000-0001-000000000002',
  catHSC:        'c0000000-0000-0000-0001-000000000003',
  catO:          'c0000000-0000-0000-0001-000000000004',
  catA:          'c0000000-0000-0000-0001-000000000005',

  // tuition_posts
  post1:         'd0000000-0000-0000-0000-000000000001', // open
  post2:         'd0000000-0000-0000-0000-000000000002', // open
  post3:         'd0000000-0000-0000-0000-000000000003', // closed

  // applications
  app1:          'e0000000-0000-0000-0000-000000000001', // pending
  app2:          'e0000000-0000-0000-0000-000000000002', // accepted
  app3:          'e0000000-0000-0000-0000-000000000003', // rejected
  app4:          'e0000000-0000-0000-0000-000000000004', // accepted, not yet reviewed

  // reviews
  rev1:          'f0000000-0000-0000-0000-000000000001',

  // saved_tutors
  saved1:        'f1000000-0000-0000-0000-000000000001',
  saved2:        'f1000000-0000-0000-0000-000000000002',

  // reports
  reportOnPost:  'f2000000-0000-0000-0000-000000000001', // open
  reportOnUser:  'f2000000-0000-0000-0000-000000000002', // actioned
  reportDismiss: 'f2000000-0000-0000-0000-000000000003', // dismissed
  reportEscalat: 'f2000000-0000-0000-0000-000000000004', // escalated

  // warnings
  warn1:         'f3000000-0000-0000-0000-000000000001', // active low
  warn2:         'f3000000-0000-0000-0000-000000000002', // active high
  warn3:         'f3000000-0000-0000-0000-000000000003', // revoked

  // tutor_documents
  doc1:          'f4000000-0000-0000-0000-000000000001', // approved
  doc2:          'f4000000-0000-0000-0000-000000000002', // pending
  doc3:          'f4000000-0000-0000-0000-000000000003', // rejected

  // escalations
  esc1:          'f5000000-0000-0000-0000-000000000001', // open, auto
  esc2:          'f5000000-0000-0000-0000-000000000002', // resolved, moderator

  // announcements
  ann1:          'f6000000-0000-0000-0000-000000000001', // active, all
  ann2:          'f6000000-0000-0000-0000-000000000002', // active, student
  ann3:          'f6000000-0000-0000-0000-000000000003', // active, tutor
  ann4:          'f6000000-0000-0000-0000-000000000004', // expired, all
};

async function seed() {
  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const client = await pool.connect();

  try {
    // ── 1. Users ───────────────────────────────────────────────────
    console.log('Seeding users...');
    await client.query(`
      INSERT INTO users (id, name, email, password_hash, phone, role, status) VALUES
        ($1,  'Platform Admin',   'admin@pathsathi.com',   $2,  NULL,           'admin',     'active'),
        ($3,  'Fatima Noor',      'fatima@pathsathi.com',  $4,  '01811111111',  'moderator', 'active'),
        ($5,  'Rahim Uddin',      'rahim@example.com',     $6,  '01712345678',  'student',   'active'),
        ($7,  'Priya Das',        'priya@example.com',     $8,  '01798765432',  'student',   'active'),
        ($9,  'Karim Hossain',    'karim@example.com',     $10, '01655544433',  'student',   'suspended'),
        ($11, 'Arif Hassan',      'arif@example.com',      $12, '01911223344',  'tutor',     'active'),
        ($13, 'Mitu Akter',       'mitu@example.com',      $14, '01722334455',  'tutor',     'active'),
        ($15, 'Hasan Mahmud',     'hasan@example.com',     $16, '01633445566',  'tutor',     'active'),
        ($17, 'Nila Islam',       'nila@example.com',      $18, '01544556677',  'tutor',     'active'),
        ($19, 'Rafiq Ahmed',      'rafiq@example.com',     $20, '01455667788',  'student',   'active')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.adminUser,  hash('admin123'),
      IDS.mod1,       hash('mod123'),
      IDS.student1,   hash('password123'),
      IDS.student2,   hash('password123'),
      IDS.student3,   hash('password123'),
      IDS.tutor1,     hash('password123'),
      IDS.tutor2,     hash('password123'),
      IDS.tutor3,     hash('password123'),
      IDS.tutor4,     hash('password123'),
      IDS.warnedUser, hash('password123'),
    ]);

    // ── 2. Tutor profiles ─────────────────────────────────────────
    console.log('Seeding tutor_profiles...');
    await client.query(`
      INSERT INTO tutor_profiles
        (id, user_id, bio, education, experience, subjects, class_levels, areas,
         expected_salary, availability, verification_status, rejection_reason, is_verified)
      VALUES
        ($1,  $2,  'Passionate math and physics tutor with 3 years experience.',
         'BSc Computer Science, BUET', '3 years',
         ARRAY['Mathematics','Physics'], ARRAY['Class 9','Class 10','HSC'],
         ARRAY['Dhanmondi','Mirpur'], 3500, 'Weekdays',
         'approved', NULL, TRUE),

        ($3,  $4,  'English and Bengali literature tutor.',
         'BA English, Dhaka University', '1 year',
         ARRAY['English','Bengali'], ARRAY['Class 9','Class 10'],
         ARRAY['Gulshan','Banani'], 2500, 'Weekends',
         'pending', NULL, FALSE),

        ($5,  $6,  'Chemistry graduate seeking tutoring opportunities.',
         'BSc Chemistry, KUET', '0 years',
         ARRAY['Chemistry'], ARRAY['HSC','O Level'],
         ARRAY['Uttara'], 2000, 'Flexible',
         'rejected', 'Incomplete documents submitted.', FALSE),

        ($7,  $8,  'Experienced biology and chemistry tutor.',
         'MBBS (ongoing), Dhaka Medical College', '2 years',
         ARRAY['Biology','Chemistry'], ARRAY['Class 9','Class 10','HSC'],
         ARRAY['Dhanmondi','Mohammadpur'], 4000, 'Evenings',
         'approved', NULL, TRUE)
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.tprofile1, IDS.tutor1,
      IDS.tprofile2, IDS.tutor2,
      IDS.tprofile3, IDS.tutor3,
      IDS.tprofile4, IDS.tutor4,
    ]);

    // ── 3. Categories ─────────────────────────────────────────────
    console.log('Seeding categories...');
    await client.query(`
      INSERT INTO categories (id, type, name) VALUES
        ($1,  'subject',     'Mathematics'),
        ($2,  'subject',     'Physics'),
        ($3,  'subject',     'English'),
        ($4,  'subject',     'Chemistry'),
        ($5,  'subject',     'Biology'),
        ($6,  'class_level', 'Class 9'),
        ($7,  'class_level', 'Class 10'),
        ($8,  'class_level', 'HSC'),
        ($9,  'class_level', 'O Level'),
        ($10, 'class_level', 'A Level')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.catMath, IDS.catPhysics, IDS.catEnglish, IDS.catChemistry, IDS.catBiology,
      IDS.catClass9, IDS.catClass10, IDS.catHSC, IDS.catO, IDS.catA,
    ]);

    // ── 4. Tuition posts ──────────────────────────────────────────
    console.log('Seeding tuition_posts...');
    await client.query(`
      INSERT INTO tuition_posts
        (id, student_id, title, subject, subjects, class_level, area, salary, days_per_week, details, status)
      VALUES
        ($1, $2, 'Need Math tutor for Class 10',
         'Mathematics', ARRAY['Mathematics'], 'Class 10', 'Dhanmondi', 2500, 3,
         'Looking for a patient tutor for my daughter. Focus on algebra and geometry.', 'open'),

        ($3, $4, 'HSC Physics and Chemistry',
         'Physics', ARRAY['Physics', 'Chemistry'], 'HSC', 'Gulshan', 3500, 4,
         'Need tutor who can cover both Physics and Chemistry for HSC exams.', 'open'),

        ($5, $6, 'Class 9 English',
         'English', ARRAY['English'], 'Class 9', 'Mirpur', 2000, 2,
         'Basic grammar and writing skills improvement needed.', 'closed')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.post1, IDS.student1,
      IDS.post2, IDS.student2,
      IDS.post3, IDS.student1,
    ]);

    // ── 5. Applications ───────────────────────────────────────────
    console.log('Seeding applications...');
    await client.query(`
      INSERT INTO applications (id, post_id, tutor_id, message, status) VALUES
        ($1, $2, $3,
         'I have 3 years of experience teaching Class 10 Mathematics. I can help significantly.',
         'pending'),

        ($4, $5, $6,
         'I specialize in HSC Physics and Chemistry. Happy to provide sample lesson.',
         'accepted'),

        ($7, $8, $9,
         'Available to teach Class 9 English on weekends.',
         'rejected'),

        ($10, $11, $12,
         'I have strong biology and chemistry background and can start immediately.',
         'accepted')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.app1, IDS.post1, IDS.tutor2,
      IDS.app2, IDS.post2, IDS.tutor1,
      IDS.app3, IDS.post3, IDS.tutor2,
      IDS.app4, IDS.post1, IDS.tutor4,
    ]);

    // ── 6. Reviews ────────────────────────────────────────────────
    console.log('Seeding reviews...');
    // tutor4 (nila) was accepted but NOT reviewed — intentional gap for testing
    await client.query(`
      INSERT INTO reviews (id, tutor_id, student_id, rating, comment) VALUES
        ($1, $2, $3, 5,
         'Arif is an excellent tutor. My son improved a lot in Physics.')
      ON CONFLICT (id) DO NOTHING;
    `, [IDS.rev1, IDS.tutor1, IDS.student2]);

    // ── 7. Saved tutors ───────────────────────────────────────────
    console.log('Seeding saved_tutors...');
    await client.query(`
      INSERT INTO saved_tutors (id, student_id, tutor_id) VALUES
        ($1, $2, $3),
        ($4, $5, $6)
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.saved1, IDS.student1, IDS.tutor1,
      IDS.saved2, IDS.student2, IDS.tutor4,
    ]);

    // ── 8. Reports ────────────────────────────────────────────────
    console.log('Seeding reports...');
    await client.query(`
      INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, status) VALUES
        ($1, $2, 'post', $3,
         'Spam', 'This post appears to be a duplicate spam post.', 'open'),

        ($4, $5, 'user', $6,
         'Inappropriate behaviour', 'User sent offensive messages.', 'actioned'),

        ($7, $8, 'user', $9,
         'Fake profile', 'Profile information does not match documents.', 'dismissed'),

        ($10, $11, 'post', $12,
         'Misleading information', 'Post salary stated is unrealistic.', 'escalated')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.reportOnPost,  IDS.student1,   IDS.post2,
      IDS.reportOnUser,  IDS.student2,   IDS.tutor3,
      IDS.reportDismiss, IDS.student3,   IDS.tutor2,
      IDS.reportEscalat, IDS.warnedUser, IDS.post1,
    ]);

    // ── 9. Warnings ───────────────────────────────────────────────
    console.log('Seeding warnings...');
    // warnedUser gets 2 active + 1 revoked
    await client.query(`
      INSERT INTO warnings (id, user_id, moderator_id, reason, severity, status) VALUES
        ($1, $2, $3, 'Posting misleading tuition requirements.', 'low',    'active'),
        ($4, $5, $6, 'Sending spam messages to tutors.',         'high',   'active'),
        ($7, $8, $9, 'Minor language issue in post.',            'medium', 'revoked')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.warn1, IDS.warnedUser, IDS.mod1,
      IDS.warn2, IDS.warnedUser, IDS.mod1,
      IDS.warn3, IDS.warnedUser, IDS.mod1,
    ]);

    // ── 10. Tutor documents ───────────────────────────────────────
    console.log('Seeding tutor_documents...');
    // Using fake sample file paths — real files do not need to exist for the seed
    await client.query(`
      INSERT INTO tutor_documents
        (id, tutor_id, doc_type, file_path, status, review_comment, reviewed_by)
      VALUES
        ($1, $2, 'nid',        'uploads/samples/sample_nid.pdf',      'approved',
         'Verified successfully.', $3),

        ($4, $5, 'student_id', 'uploads/samples/sample_student_id.pdf', 'pending',
         NULL, NULL),

        ($6, $7, 'certificate','uploads/samples/sample_certificate.pdf','rejected',
         'Certificate appears to be altered.', $8)
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.doc1, IDS.tutor1, IDS.mod1,
      IDS.doc2, IDS.tutor2,
      IDS.doc3, IDS.tutor3, IDS.mod1,
    ]);

    // ── 11. Tutor preferences ─────────────────────────────────────
    console.log('Seeding tutor_preferences...');
    await client.query(`
      INSERT INTO tutor_preferences (tutor_id, subjects, class_levels, areas, min_salary) VALUES
        ($1, ARRAY['Mathematics','Physics'], ARRAY['Class 9','Class 10','HSC'],
         ARRAY['Dhanmondi','Mirpur'], 3000),
        ($2, ARRAY['Biology','Chemistry'],   ARRAY['Class 9','Class 10','HSC'],
         ARRAY['Dhanmondi','Mohammadpur'], 3500)
      ON CONFLICT (tutor_id) DO NOTHING;
    `, [IDS.tutor1, IDS.tutor4]);

    // ── 12. Moderation actions ────────────────────────────────────
    console.log('Seeding moderation_actions...');
    await client.query(`
      INSERT INTO moderation_actions
        (id, moderator_id, action, target_type, target_id, note)
      VALUES
        (gen_random_uuid(), $1, 'warned_user',   'user', $2,
         'Issued low-severity warning for misleading post.'),
        (gen_random_uuid(), $1, 'dismissed_report', 'report', $3,
         'Report reviewed — found to be unsubstantiated.')
      ON CONFLICT DO NOTHING;
    `, [IDS.mod1, IDS.warnedUser, IDS.reportDismiss]);

    // ── 13. Escalations ───────────────────────────────────────────
    console.log('Seeding escalations...');
    await client.query(`
      INSERT INTO escalations
        (id, user_id, report_id, source, reason, status, resolution, note, resolved_by)
      VALUES
        ($1, $2, $3, 'auto',
         'User accumulated more than 2 active warnings in 7 days.',
         'open', NULL, NULL, NULL),

        ($4, $5, $6, 'moderator',
         'Repeated offensive behaviour confirmed by moderator review.',
         'resolved', 'User issued final warning and post removed.', 'Admin reviewed and confirmed.', $7)
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.esc1, IDS.warnedUser, IDS.reportEscalat,
      IDS.esc2, IDS.student3,   IDS.reportDismiss, IDS.adminUser,
    ]);

    // ── 14. Announcements ─────────────────────────────────────────
    console.log('Seeding announcements...');
    await client.query(`
      INSERT INTO announcements (id, admin_id, title, body, audience, expires_at) VALUES
        ($1, $2,
         'Welcome to PathSathi!',
         'PathSathi is now live. Find your perfect tutor or student today.',
         'all', NULL),

        ($3, $4,
         'Post your requirements now',
         'Students: post your tuition needs and get matched with verified tutors in your area.',
         'student', NOW() + INTERVAL '30 days'),

        ($5, $6,
         'Complete your profile to get more students',
         'Tutors with complete profiles and verified documents get 3x more inquiries.',
         'tutor', NOW() + INTERVAL '30 days'),

        ($7, $8,
         'Maintenance notice — March 2024',
         'The platform was down briefly for maintenance. All data is intact.',
         'all', NOW() - INTERVAL '1 day')
      ON CONFLICT (id) DO NOTHING;
    `, [
      IDS.ann1, IDS.adminUser,
      IDS.ann2, IDS.adminUser,
      IDS.ann3, IDS.adminUser,
      IDS.ann4, IDS.adminUser,
    ]);

    console.log('\nSeed complete. Summary:');
    console.log('  Users         : 10 (1 admin, 1 moderator, 3 students, 4 tutors, 1 warned student)');
    console.log('  Tutor profiles: 4  (approved ×2, pending ×1, rejected ×1)');
    console.log('  Categories    : 10 (5 subjects, 5 class levels)');
    console.log('  Tuition posts : 3  (open ×2, closed ×1)');
    console.log('  Applications  : 4  (pending, accepted, rejected, accepted-not-reviewed)');
    console.log('  Reviews       : 1  (tutor4 accepted but NOT reviewed — test gap)');
    console.log('  Saved tutors  : 2');
    console.log('  Reports       : 4  (open, actioned, dismissed, escalated)');
    console.log('  Warnings      : 3  (2 active, 1 revoked — same user)');
    console.log('  Documents     : 3  (approved, pending, rejected)');
    console.log('  Preferences   : 2');
    console.log('  Mod actions   : 2');
    console.log('  Escalations   : 2  (open auto, resolved moderator)');
    console.log('  Announcements : 4  (all ×2, student ×1, tutor ×1; 1 expired)');

  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seed error:', err.message);
  process.exit(1);
});
