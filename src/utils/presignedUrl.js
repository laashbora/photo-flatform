const {
  PutObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");

const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const b2Client = require("../config/b2");

const BUCKET_NAME = process.env.B2_BUCKET_NAME;

// Generate upload URL
async function generateUploadUrl(key, contentType) {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  return await getSignedUrl(b2Client, command, {
    expiresIn: 600, // 5 minutes
  });
}

// Generate download URL
async function generateDownloadUrl(key) {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(b2Client, command, {
    expiresIn: 3600, // 1 hour
  });
}

module.exports = {
  generateUploadUrl,
  generateDownloadUrl,
};