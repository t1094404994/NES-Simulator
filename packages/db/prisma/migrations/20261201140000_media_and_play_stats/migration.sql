-- RedefineTables
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_Game" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "cover" BLOB,
    "coverExt" TEXT,
    "coverRev" INTEGER NOT NULL DEFAULT 0,
    "rom" BLOB,
    "sourceName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastPlayedAt" DATETIME
);

INSERT INTO "new_Game" ("id", "title", "cover", "coverExt", "coverRev", "rom", "sourceName", "createdAt", "lastPlayedAt")
SELECT "id", "title", "cover", "coverExt", 0, "rom", "sourceName", "createdAt", NULL FROM "Game";

DROP TABLE "Game";
ALTER TABLE "new_Game" RENAME TO "Game";

CREATE UNIQUE INDEX "Game_sourceName_key" ON "Game"("sourceName");

CREATE TABLE "PlayDaily" (
    "gameId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "plays" INTEGER NOT NULL,
    PRIMARY KEY ("gameId", "day"),
    CONSTRAINT "PlayDaily_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "GamePlayer" (
    "gameId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    PRIMARY KEY ("gameId", "visitorId"),
    CONSTRAINT "GamePlayer_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

PRAGMA foreign_keys=ON;
