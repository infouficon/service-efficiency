-- D210: a stock window holding an ERP batch re-stamp is read in slices; a one-minute slice past the cap is skipped
ALTER TABLE `ErpStockDeltaState`
  ADD COLUMN `stockSliceUntil` DATETIME(3) NULL,
  ADD COLUMN `stockSliceMs` INT NULL,
  ADD COLUMN `stockSkippedTo` DATETIME(3) NULL;

-- A delta stopped by a stock re-stamp (2026-12-16 05:02) carries on from where the stock feed was, in slices up to now.
UPDATE `ErpStockDeltaState`
   SET `untrusted` = NULL, `stockTo` = NULL, `stockSkip` = 0,
       `stockSliceUntil` = UTC_TIMESTAMP(3), `stockSliceMs` = 240000
 WHERE `untrusted` LIKE 'ProductStore_detail:%' AND `stockFrom` IS NOT NULL;
