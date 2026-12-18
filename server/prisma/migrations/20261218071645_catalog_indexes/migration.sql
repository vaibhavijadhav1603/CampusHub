-- CreateIndex
CREATE INDEX "Course_isPublished_avgRating_idx" ON "Course"("isPublished", "avgRating");

-- CreateIndex
CREATE INDEX "Course_isPublished_priceInPaise_idx" ON "Course"("isPublished", "priceInPaise");
