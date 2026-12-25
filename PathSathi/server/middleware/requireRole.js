// middleware/requireRole.js
// Role-based access guard.  Must come AFTER requireAuth in the middleware chain.
// Usage:  router.get('/something', requireAuth, requireRole('admin'), handler)
//         router.get('/other',     requireAuth, requireRole('admin', 'moderator'), handler)

'use strict';

const { createError } = require('../lib/errorHandler');

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(createError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        createError(
          403,
          'FORBIDDEN',
          `This action requires one of the following roles: ${roles.join(', ')}.`,
        ),
      );
    }
    return next();
  };
}

module.exports = requireRole;
