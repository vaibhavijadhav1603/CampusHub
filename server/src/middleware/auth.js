const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../utils/tokens');

function readToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Requires a valid access token; sets req.user = { id, role }.
function authenticate(req, res, next) {
  const token = readToken(req);
  if (!token) return next(new ApiError(401, 'Authentication required'));

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    // Expired or tampered token. The client reacts to 401 by calling /auth/refresh.
    next(new ApiError(401, 'Invalid or expired access token'));
  }
}

// For public routes that show extra data to logged-in users (e.g. course detail).
// A missing or bad token just means "anonymous", never an error.
function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const payload = verifyAccessToken(token);
      req.user = { id: payload.sub, role: payload.role };
    } catch {
      // ignore - treat as anonymous
    }
  }
  next();
}

module.exports = { authenticate, optionalAuth };
