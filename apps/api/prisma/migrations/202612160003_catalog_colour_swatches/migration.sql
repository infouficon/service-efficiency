-- D211: swatches for colours the cleaned catalog uses that the palette lacked (approximate Apple colours; ADMIN can change
-- them at Admin -> จัดการสีสินค้า). Existing rows are never touched.
INSERT IGNORE INTO `ProductColor` (`id`, `name`, `hexCode`, `createdAt`, `updatedAt`) VALUES
  (UUID(), 'Red', '#BA0C2F', NOW(3), NOW(3)),
  (UUID(), 'Dark Bronze', '#5B4636', NOW(3), NOW(3)),
  (UUID(), 'Natural', '#BEB8AE', NOW(3), NOW(3)),
  (UUID(), 'Night Blue', '#26304A', NOW(3), NOW(3)),
  (UUID(), 'Radiant Gold', '#D8BC8A', NOW(3), NOW(3)),
  (UUID(), 'Black Titanium', '#3C3C3E', NOW(3), NOW(3));
