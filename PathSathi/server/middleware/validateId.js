// middleware/validateId.js
// Guards any route that has a UUID id parameter.
//
// Accepts any UUID in standard 8-4-4-4-12 hex format (not only version 4),
// because seed IDs use non-v4 UUIDs such as a0000000-0000-0000-0000-000000000003.
//
// If the parameter is not a valid UUID, calls next('route') to skip the current
// route handler and fall through to the next matching route.  This prevents a
// literal path segment like "mine" or "pending" from being matched as :id when
// a literal route is declared after a param route by mistake.
//
// Default usage — checks :id:
//
//   router.get('/mine',  requireAuth, getMinePosts);
//   router.get('/:id',   validateId,  requireAuth, getPostById);
//
// Named-param usage — checks any other param, e.g. :tutorId:
//
//   router.delete('/:tutorId', validateId.param('tutorId'), requireAuth, deleteSaved);
//
// In both cases, if the target param is not a UUID the handler is skipped and
// Express keeps looking for a better match.

'use strict';

// Accepts any UUID: 8-4-4-4-12 hex groups, any variant/version.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Default middleware: validates req.params.id
function validateId(req, res, next) {
  const id = req.params.id;
  if (!id || !UUID_RE.test(id)) {
    return next('route');
  }
  return next();
}

// Factory: validates any named param
validateId.param = function (paramName) {
  return function (req, res, next) {
    const val = req.params[paramName];
    if (!val || !UUID_RE.test(val)) {
      return next('route');
    }
    return next();
  };
};

module.exports = validateId;
