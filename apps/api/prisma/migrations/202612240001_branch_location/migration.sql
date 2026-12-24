-- D221: where a branch is, so the stock check can list the nearest branches first (set by ADMIN, null = not set)
ALTER TABLE `Branch` ADD COLUMN `latitude` DOUBLE NULL,
    ADD COLUMN `longitude` DOUBLE NULL;
