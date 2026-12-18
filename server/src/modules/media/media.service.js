const crypto = require('crypto');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { createPresignedPost } = require('@aws-sdk/s3-presigned-post');
const env = require('../../config/env');
const { s3, signer, publicUrl, presignGet, ensureBucket } = require('../../config/storage');
const ApiError = require('../../utils/ApiError');

const MB = 1024 * 1024;

// What each kind of upload may contain.
const UPLOAD_RULES = {
  thumbnail: {
    extensions: ['jpg', 'jpeg', 'png', 'webp'],
    contentTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 5 * MB,
  },
  video: {
    extensions: ['mp4', 'webm', 'mov'],
    contentTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
    maxBytes: 200 * MB,
  },
  pdf: { extensions: ['pdf'], contentTypes: ['application/pdf'], maxBytes: 20 * MB },
};

// Presigned POST: the server signs an upload *policy* and the browser sends the
// file straight to storage. The policy is enforced by MinIO/S3 itself:
//   - the file is saved under exactly this key (the browser can't choose another path)
//   - the size must be within content-length-range
//   - the Content-Type must match
// Big files never pass through our API, and the storage secret never leaves the server.
async function createUploadUrl(userId, { kind, fileName, contentType, size }) {
  const rule = UPLOAD_RULES[kind];
  const ext = fileName.split('.').pop().toLowerCase();

  if (!rule.extensions.includes(ext) || !rule.contentTypes.includes(contentType)) {
    throw new ApiError(400, `Only ${rule.extensions.join(', ')} files are allowed`);
  }
  if (size > rule.maxBytes) {
    throw new ApiError(400, `File is too large (max ${rule.maxBytes / MB} MB)`);
  }

  // Random file name: no clashes, and users can't guess or overwrite each other's files.
  const key = `${kind}/${userId}/${crypto.randomUUID()}.${ext}`;

  await ensureBucket();
  const { url, fields } = await createPresignedPost(signer, {
    Bucket: env.S3_BUCKET,
    Key: key,
    Fields: { 'Content-Type': contentType },
    Conditions: [
      ['content-length-range', 1, rule.maxBytes],
      ['eq', '$Content-Type', contentType],
    ],
    Expires: 10 * 60, // the signed policy is valid for 10 minutes
  });

  return { uploadUrl: url, fields, key, fileUrl: publicUrl(key), maxBytes: rule.maxBytes };
}

// Stops a user from attaching (and later deleting) a file that isn't theirs:
// the key must look like <kind>/<theirUserId>/<file>.
function assertOwnFolder(key, userId) {
  if (!key) return;
  const parts = key.split('/');
  if (parts.length !== 3 || !UPLOAD_RULES[parts[0]] || parts[1] !== userId) {
    throw new ApiError(400, 'Invalid media reference');
  }
}

// Best effort: a failed cleanup should never fail the user's request.
async function deleteFile(key) {
  if (!key) return;
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  } catch (err) {
    console.error(`Failed to delete stored file ${key}:`, err.message);
  }
}

// URL the browser should use to load a lecture's file. Uploaded files are private, so
// they get a short-lived signed link. Pasted external URLs (mediaKey is null) are
// returned as-is: they live outside our storage and we can't protect them.
async function lectureMediaUrl(lecture) {
  if (lecture.mediaKey) return presignGet(lecture.mediaKey);
  return lecture.mediaUrl;
}

module.exports = { UPLOAD_RULES, createUploadUrl, assertOwnFolder, deleteFile, lectureMediaUrl };
