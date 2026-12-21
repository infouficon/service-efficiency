-- D209: stock between warroom snapshots (additive only)
ALTER TABLE `BranchInventory`
  ADD COLUMN `erpDelta` INT NULL,
  ADD COLUMN `erpDeltaBase` DATETIME(3) NULL;

CREATE TABLE `ErpStockUnit` (
  `sn` VARCHAR(64) NOT NULL,
  `status` VARCHAR(32) NULL,
  `erpBranchId` INT NULL,
  `upc` VARCHAR(64) NULL,
  `qty` INT NULL,
  `stockModAt` DATETIME(3) NULL,
  `stockCreatedAt` DATETIME(3) NULL,
  `billNo` VARCHAR(64) NULL,
  `billStatus` VARCHAR(32) NULL,
  `billModAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `ErpStockUnit_updatedAt_idx`(`updatedAt`),
  PRIMARY KEY (`sn`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ErpStockDeltaState` (
  `id` INT NOT NULL,
  `baseAsOf` DATETIME(3) NULL,
  `stockFrom` DATETIME(3) NULL,
  `stockTo` DATETIME(3) NULL,
  `stockSkip` INT NOT NULL DEFAULT 0,
  `stockDone` DATETIME(3) NULL,
  `billFrom` DATETIME(3) NULL,
  `billTo` DATETIME(3) NULL,
  `billSkip` INT NOT NULL DEFAULT 0,
  `billDone` DATETIME(3) NULL,
  `readUpTo` DATETIME(3) NULL,
  `untrusted` VARCHAR(255) NULL,
  `lockedUntil` DATETIME(3) NULL,
  `pausedUntil` DATETIME(3) NULL,
  `lastRunAt` DATETIME(3) NULL,
  `lastOkAt` DATETIME(3) NULL,
  `lastError` TEXT NULL,
  `lastSummary` JSON NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
