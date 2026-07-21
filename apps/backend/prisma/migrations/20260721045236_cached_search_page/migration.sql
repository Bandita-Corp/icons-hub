-- CreateTable
CREATE TABLE "CachedSearchPage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "query" TEXT NOT NULL,
    "offset" INTEGER NOT NULL,
    "limit" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "hasMore" BOOLEAN NOT NULL,
    "itemIds" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'flaticon',
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "CachedSearchPage_query_idx" ON "CachedSearchPage"("query");

-- CreateIndex
CREATE INDEX "CachedSearchPage_updatedAt_idx" ON "CachedSearchPage"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CachedSearchPage_query_offset_limit_key" ON "CachedSearchPage"("query", "offset", "limit");
