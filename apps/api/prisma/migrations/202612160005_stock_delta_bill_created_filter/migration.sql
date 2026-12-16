-- D212: the bill feed asks only for lines created after the snapshot (minus 30 minutes).
-- A bill window in progress was paged with the old filter: read it again from its start.
-- A stop caused by old bill lines (2026-12-16 10:47) is lifted, and the old lines it kept (no stock row, created before the
-- snapshot) are dropped: they never sell a unit.
UPDATE `ErpStockDeltaState`
   SET `untrusted` = IF(`untrusted` LIKE 'POS_front_sale_detail:%', NULL, `untrusted`),
       `billTo` = NULL, `billSkip` = 0
 WHERE `id` = 1;

DELETE u FROM `ErpStockUnit` u JOIN `ErpStockDeltaState` s ON s.`id` = 1
 WHERE u.`stockModAt` IS NULL
   AND s.`baseAsOf` IS NOT NULL
   AND (u.`billCreatedAt` IS NULL OR u.`billCreatedAt` < s.`baseAsOf` - INTERVAL 30 MINUTE);
