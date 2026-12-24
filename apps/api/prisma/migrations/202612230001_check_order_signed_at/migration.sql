-- D217: when the customer signed FileMaker's goods-receipt form for the session's bill (POS_front_sale.checkorderTS).
ALTER TABLE `CustomerSession` ADD COLUMN `checkOrderSignedAt` DATETIME(3) NULL;
