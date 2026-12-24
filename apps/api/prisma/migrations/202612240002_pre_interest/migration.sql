-- D224: customers who asked to be contacted when a product they could not buy is back
CREATE TABLE `PreInterest` (
    `id` VARCHAR(36) NOT NULL,
    `sessionId` VARCHAR(36) NOT NULL,
    `branchId` VARCHAR(36) NOT NULL,
    `firstName` VARCHAR(100) NOT NULL,
    `lastName` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(32) NOT NULL,
    `email` VARCHAR(191) NULL,
    `note` VARCHAR(300) NULL,
    `items` JSON NOT NULL,
    `consentAt` DATETIME(3) NOT NULL,
    `status` ENUM('WAITING', 'CONTACTED', 'CLOSED') NOT NULL DEFAULT 'WAITING',
    `createdBy` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `statusBy` VARCHAR(64) NULL,
    `statusAt` DATETIME(3) NULL,

    UNIQUE INDEX `PreInterest_sessionId_key`(`sessionId`),
    INDEX `PreInterest_branchId_status_idx`(`branchId`, `status`),
    INDEX `PreInterest_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PreInterest` ADD CONSTRAINT `PreInterest_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `CustomerSession`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PreInterest` ADD CONSTRAINT `PreInterest_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
