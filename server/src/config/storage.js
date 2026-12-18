const {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketPolicyCommand,
} = require('@aws-sdk/client-s3');
const env = require('./env');

// MinIO speaks the Amazon S3 API, so we use the official AWS SDK.
// Moving to real AWS S3 later only means changing the env values.
const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: true, // http://localhost:9000/<bucket>/<key> instead of <bucket>.localhost
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
});

// Public URL of a stored file, e.g. http://localhost:9000/campushub/video/<user>/<id>.mp4
const publicUrl = (key) => `${env.S3_PUBLIC_URL || env.S3_ENDPOINT}/${env.S3_BUCKET}/${key}`;

// Creates the bucket on first use and makes its files publicly *readable*
// (so <video> and <img> tags can load them). Writing still needs a signed upload.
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
                Resource: [`arn:aws:s3:::${env.S3_BUCKET}/*`],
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

module.exports = { s3, publicUrl, ensureBucket };
