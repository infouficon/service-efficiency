-- SES-55 / D205: amount paid, on-top amount, trade-in reference, membership number and burned points on a session
ALTER TABLE `CustomerSession`
  ADD COLUMN `paidAmount` DECIMAL(12, 2) NULL,
  ADD COLUMN `ontopAmount` DECIMAL(12, 2) NULL,
  ADD COLUMN `tradeInRef` VARCHAR(64) NULL,
  ADD COLUMN `memberNo` VARCHAR(32) NULL,
  ADD COLUMN `burnedPoints` INTEGER NULL;
