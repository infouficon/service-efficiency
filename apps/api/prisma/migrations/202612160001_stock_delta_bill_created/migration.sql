-- D209: a bill line sells its serial only when created after the snapshot; read the delta again from the snapshot
ALTER TABLE `ErpStockUnit` ADD COLUMN `billCreatedAt` DATETIME(3) NULL;

DELETE FROM `ErpStockUnit`;
UPDATE `BranchInventory` SET `erpDelta` = NULL, `erpDeltaBase` = NULL WHERE `erpDeltaBase` IS NOT NULL;
UPDATE `ErpStockDeltaState`
   SET `baseAsOf` = NULL, `stockFrom` = NULL, `stockTo` = NULL, `stockSkip` = 0, `stockDone` = NULL,
       `billFrom` = NULL, `billTo` = NULL, `billSkip` = 0, `billDone` = NULL, `readUpTo` = NULL;
