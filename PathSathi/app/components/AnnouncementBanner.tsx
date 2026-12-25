// components/AnnouncementBanner.tsx
// Displays active announcements from the server for the current user's role.
//
// Currently returns null — Safin will implement this in the admin/announcements feature.
// It is already placed in the student and tutor layouts so no layout changes are
// needed when Safin fills it in.
//
// Expected API when implemented:
//   GET /api/announcements  →  [{ id, title, body, audience, expires_at }]

import React from 'react';

interface Props {
  /** The current user's role — used to filter announcements by audience. */
  role: 'student' | 'tutor';
}

export default function AnnouncementBanner(_props: Props): React.ReactElement | null {
  // TODO (Safin): fetch GET /api/announcements and render a dismissible banner.
  return null;
}
