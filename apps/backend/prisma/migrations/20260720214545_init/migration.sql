-- CreateTable
CREATE TABLE "SearchHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "query" TEXT NOT NULL,
    "filters" TEXT,
    "results" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SavedIcon" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "flatIconId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "previewUrl" TEXT NOT NULL,
    "downloadUrl" TEXT,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "author" TEXT,
    "pack" TEXT,
    "style" TEXT,
    "isPremium" BOOLEAN NOT NULL DEFAULT false,
    "savedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CollectionIcon" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collectionId" TEXT NOT NULL,
    "savedIconId" TEXT NOT NULL,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionIcon_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionIcon_savedIconId_fkey" FOREIGN KEY ("savedIconId") REFERENCES "SavedIcon" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SearchHistory_query_idx" ON "SearchHistory"("query");

-- CreateIndex
CREATE INDEX "SearchHistory_createdAt_idx" ON "SearchHistory"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SavedIcon_flatIconId_key" ON "SavedIcon"("flatIconId");

-- CreateIndex
CREATE INDEX "SavedIcon_flatIconId_idx" ON "SavedIcon"("flatIconId");

-- CreateIndex
CREATE INDEX "SavedIcon_savedAt_idx" ON "SavedIcon"("savedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CollectionIcon_collectionId_savedIconId_key" ON "CollectionIcon"("collectionId", "savedIconId");
