-- D206: amounts and reference numbers per item (each On top, each points card) instead of one box each
ALTER TABLE `CustomerSession`
  ADD COLUMN `ontopDetails` JSON NULL,
  ADD COLUMN `pointDetails` JSON NULL;

-- Copy what the D205 single boxes hold: the on-top amount and trade-in number go to the session's On top (U Trade first
-- when there is a trade-in number), the membership number and burned points to its burn card (else its earn card).
UPDATE `CustomerSession` s
SET s.`ontopDetails` = JSON_ARRAY(JSON_OBJECT(
  'name', COALESCE(
    (SELECT o.`name` FROM `SessionOntop` o WHERE o.`sessionId` = s.`id` ORDER BY (o.`name` = 'U Trade') DESC, o.`name` LIMIT 1),
    'On top'),
  'amount', s.`ontopAmount`,
  'tradeInRef', s.`tradeInRef`))
WHERE s.`ontopAmount` IS NOT NULL OR s.`tradeInRef` IS NOT NULL;

UPDATE `CustomerSession` s
SET s.`pointDetails` = JSON_ARRAY(JSON_OBJECT(
  'card', COALESCE(
    (SELECT b.`name` FROM `SessionBurnPoint` b WHERE b.`sessionId` = s.`id` ORDER BY b.`name` LIMIT 1),
    (SELECT p.`name` FROM `SessionPoint` p WHERE p.`sessionId` = s.`id` ORDER BY p.`name` LIMIT 1),
    'สมาชิก'),
  'memberNo', s.`memberNo`,
  'burned', s.`burnedPoints`))
WHERE s.`memberNo` IS NOT NULL OR s.`burnedPoints` IS NOT NULL;
