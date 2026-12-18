-- Switched media storage from Cloudinary to S3-compatible storage (MinIO).
-- Rename the columns in place instead of drop + add, so existing data is kept.
ALTER TABLE "Course" RENAME COLUMN "thumbnailPublicId" TO "thumbnailKey";
ALTER TABLE "Lecture" RENAME COLUMN "mediaPublicId" TO "mediaKey";
