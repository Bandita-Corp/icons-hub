-- CreateTable
CREATE TABLE "IconCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "previewUrl" TEXT NOT NULL,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "author" TEXT,
    "pack" TEXT,
    "mimeType" TEXT NOT NULL DEFAULT 'image/svg+xml',
    "width" INTEGER,
    "height" INTEGER,
    "svgContent" TEXT,
    "source" TEXT NOT NULL DEFAULT 'flaticon',
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "IconCache_updatedAt_idx" ON "IconCache"("updatedAt");
