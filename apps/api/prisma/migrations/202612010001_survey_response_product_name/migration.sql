-- D203: Add productName to SurveyResponse for per-product NOT_BUY survey answers
ALTER TABLE `SurveyResponse` ADD COLUMN `productName` VARCHAR(255) NULL;

-- CreateIndex
CREATE INDEX `SurveyResponse_sessionId_target_productName_idx` ON `SurveyResponse`(`sessionId`, `target`, `productName`);
