// middleware/validateId.js
// Guards any route that has an :id parameter.
// If :id is not a valid UUID v4, calls next('route') to skip the current
// route handler and fall through to the next matching route.
//
// This prevents a literal path segment like "mine" or "board" from being
// matched as an :id when the developer places a literal route after a param
// route by mistake.  With validateId the router safely skips the :id handler
// and keeps looking, so /api/posts/mine hits the correct GET /mine handler
// instead of the GET /:id handler.
//
// Usage (place it immediately before the handler for the :id route):
//
//   router.get('/mine', requireAuth, requireRole('student'), getMinePosts);
//   router.get('/:id',  validateId,  requireAuth, getPostById);
//
// If :id is not a UUID the request falls through to the next route.
// If nothing else matches, Express returns 404 normally.

'use strict';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateId(req, res, next) {
  const id = req.params.id;
  if (!id || !UUID_RE.test(id)) {
    // Skip this route handler; keep looking for a better match.
    return next('route');
  }
  return next();
}

module.exports = validateId;
