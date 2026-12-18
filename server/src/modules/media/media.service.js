const env = require('../../config/env');
const { cloudinary, isCloudinaryConfigured } = require('../../config/cloudinary');
const ApiError = require('../../utils/ApiError');

// What each kind of upload may contain. allowed_formats is part of the signature,
// so Cloudinary itself rejects other formats - the browser can't change it.
// Size limits are checked in the browser before uploading (Cloudinary's free plan
// also caps a single upload at 100 MB).
const UPLOAD_RULES = {
  thumbnail: {
    resourceType: 'image',
    formats: ['jpg', 'jpeg', 'png', 'webp'],
    maxBytes: 5 * 1024 * 1024,
  },
  video: { resourceType: 'video', formats: ['mp4', 'webm', 'mov'], maxBytes: 100 * 1024 * 1024 },
  // PDFs are uploaded as "raw" files: free Cloudinary accounts block PDF delivery
  // when PDFs are stored as images.
  pdf: { resourceType: 'raw', formats: ['pdf'], maxBytes: 20 * 1024 * 1024 },
};

const resourceTypeFor = (lectureType) => (lectureType === 'PDF' ? 'raw' : 'video');

// Signed direct upload: the server signs the upload parameters with the API secret,
// and the browser sends the file straight to Cloudinary. Big video files never pass
// through our server, and the secret never leaves it.
function createUploadSignature(kind, userId) {
  if (!isCloudinaryConfigured) {
    throw new ApiError(503, 'Media uploads are not configured (set CLOUDINARY_* in server/.env)');
  }

  const rule = UPLOAD_RULES[kind];
  const timestamp = Math.round(Date.now() / 1000);
  // Each instructor uploads into their own folder, e.g. campushub/video/<userId>.
  const folder = `${env.CLOUDINARY_FOLDER}/${kind}/${userId}`;

  // These exact params must be sent by the browser, or Cloudinary rejects the signature.
  const paramsToSign = { timestamp, folder };
  if (rule.resourceType !== 'raw') paramsToSign.allowed_formats = rule.formats.join(',');

  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET);

  return {
    signature,
    timestamp,
    folder,
    allowedFormats: paramsToSign.allowed_formats ?? null,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    resourceType: rule.resourceType,
    maxBytes: rule.maxBytes,
    acceptedFormats: rule.formats,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${rule.resourceType}/upload`,
  };
}

// Stops a user from attaching (and later deleting) a file that isn't theirs:
// the public_id must live inside campushub/<kind>/<theirUserId>/.
function assertOwnFolder(publicId, userId) {
  if (!publicId) return;
  const [base, , owner] = publicId.split('/');
  if (base !== env.CLOUDINARY_FOLDER || owner !== userId) {
    throw new ApiError(400, 'Invalid media reference');
  }
}

// Best effort: a failed cleanup should never fail the user's request.
async function deleteAsset(publicId, resourceType) {
  if (!publicId || !isCloudinaryConfigured || env.NODE_ENV === 'test') return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true });
  } catch (err) {
    console.error(`Failed to delete Cloudinary asset ${publicId}:`, err.message);
  }
}

module.exports = {
  UPLOAD_RULES,
  resourceTypeFor,
  createUploadSignature,
  assertOwnFolder,
  deleteAsset,
};
