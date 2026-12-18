const {
  S3Client,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketPolicyCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const env = require('./env');

// MinIO speaks the Amazon S3 API, so we use the official AWS SDK.
// Moving to real AWS S3 later only means changing the env values.
const makeClient = (endpoint) =>
  new S3Client({
    endpoint,
    region: env.S3_REGION,
    forcePathStyle: true, // http://localhost:9000/<bucket>/<key> instead of <bucket>.localhost
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });

// s3: used by the server itself (create bucket, delete files).
// signer: used to sign URLs the *browser* will call, so the signature is made for the
// host the browser sees. Locally both are localhost:9000; in Docker/cloud they can differ.
const s3 = makeClient(env.S3_ENDPOINT);
const signer = makeClient(env.S3_PUBLIC_URL || env.S3_ENDPOINT);

// Lecture videos and PDFs are PRIVATE. To play one, the API creates a presigned GET URL:
// a normal link plus a signature and an expiry time. Only people the API decides may
// watch get one, and a shared link stops working once it expires.
const PRIVATE_URL_TTL_SECONDS = 3 * 60 * 60; // long enough to watch a lecture with pauses
const presignGet = (key) =>
  getSignedUrl(signer, new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), {
    expiresIn: PRIVATE_URL_TTL_SECONDS,
  });

// Public URL of a stored file, e.g. http://localhost:9000/campushub/video/<user>/<id>.mp4
const publicUrl = (key) => `${env.S3_PUBLIC_URL || env.S3_ENDPOINT}/${env.S3_BUCKET}/${key}`;

// Creates the bucket on first use. Only thumbnails are publicly readable (the catalog
// shows them to everyone). Videos and PDFs stay private: they're only reachable through
// presigned URLs. Writing always needs a signed upload.
let bucketReady = null;
function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        await s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
      } catch (err) {
        if (err.$metadata?.httpStatusCode !== 404) throw err;
        await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
      }
      await s3.send(
        new PutBucketPolicyCommand({
          Bucket: env.S3_BUCKET,
          Policy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [
              {
                Effect: 'Allow',
                Principal: '*',
                Action: ['s3:GetObject'],
                Resource: [`arn:aws:s3:::${env.S3_BUCKET}/thumbnail/*`],
              },
            ],
          }),
        })
      );
    })().catch((err) => {
      bucketReady = null; // retry next time (e.g. MinIO wasn't up yet)
      throw err;
    });
  }
  return bucketReady;
}

module.exports = { s3, signer, publicUrl, presignGet, ensureBucket, PRIVATE_URL_TTL_SECONDS };
