-- SES-55: trade-in reference, membership number and burned points on a session (no money amounts, D58)
ALTER TABLE `CustomerSession`
  ADD COLUMN `tradeInRef` VARCHAR(64) NULL,
  ADD COLUMN `memberNo` VARCHAR(32) NULL,
  ADD COLUMN `burnedPoints` INTEGER NULL;
