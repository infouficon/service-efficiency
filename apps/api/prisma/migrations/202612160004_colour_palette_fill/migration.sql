-- D211: fill the colour palette so every colour SES shows has a swatch, in DAPP's look (2026-12-16).
-- 1. Colours with no swatch yet: DAPP's own swatch image for the same part number (public PDP API), else an approximate Apple
--    colour for parts DAPP no longer sells. A name that exists with a swatch is left alone.
INSERT INTO `ProductColor` (`id`, `name`, `hexCode`, `createdAt`, `updatedAt`) VALUES
  (UUID(), 'Alaskan Blue', '#8FA9C5', NOW(3), NOW(3)),
  (UUID(), 'Apricot', '#F4C6A5', NOW(3), NOW(3)),
  (UUID(), 'Baltic Blue', '#3E5F7A', NOW(3), NOW(3)),
  (UUID(), 'Black Multi', 'https://api.uficon.com/storage/products/media/caas/c58abda18e7d69ccbb93df37936b6c2cb8e64930.webp', NOW(3), NOW(3)),
  (UUID(), 'Black Titanium', '#3C3C3E', NOW(3), NOW(3)),
  (UUID(), 'Black Titanium Finish', '#3C3C3E', NOW(3), NOW(3)),
  (UUID(), 'Blackberry', '#4A2C3F', NOW(3), NOW(3)),
  (UUID(), 'Chambray Blue', 'https://api.uficon.com/storage/products/media/caas/15f48b2100b0cbed688e4400b90474955104d7b0.webp', NOW(3), NOW(3)),
  (UUID(), 'Charcoal Gray', 'https://api.uficon.com/storage/products/media/caas/a89a9404f5493310358638b2c10177671f147cc1.webp', NOW(3), NOW(3)),
  (UUID(), 'Charcoal Grey', 'https://api.uficon.com/storage/products/media/caas/a89a9404f5493310358638b2c10177671f147cc1.webp', NOW(3), NOW(3)),
  (UUID(), 'Cypress', '#5B6B4E', NOW(3), NOW(3)),
  (UUID(), 'Cyprus Green', '#6E8B74', NOW(3), NOW(3)),
  (UUID(), 'Dark Bronze', 'https://api.uficon.com/storage/products/media/caas/7c1a6169475eba6a32539b5260b2e03831d15079.webp', NOW(3), NOW(3)),
  (UUID(), 'Dark Cherry', '#5C1E2E', NOW(3), NOW(3)),
  (UUID(), 'Dark Gray', 'https://api.uficon.com/storage/products/media/caas/81b808fa1fd9cf49715c9cf41768445476019de2.webp', NOW(3), NOW(3)),
  (UUID(), 'Dark Green', '#2F4A3A', NOW(3), NOW(3)),
  (UUID(), 'Deep Navy', '#2C3445', NOW(3), NOW(3)),
  (UUID(), 'Elderberry', '#4B2E3F', NOW(3), NOW(3)),
  (UUID(), 'Electric Orange', '#F25C2A', NOW(3), NOW(3)),
  (UUID(), 'Eucalyptus', '#7A8E78', NOW(3), NOW(3)),
  (UUID(), 'Evergreen', '#2E4A3E', NOW(3), NOW(3)),
  (UUID(), 'Forest Green', '#2F5D4A', NOW(3), NOW(3)),
  (UUID(), 'Frost/Black Frame', '#E6EBEE', NOW(3), NOW(3)),
  (UUID(), 'Guava', '#F07B79', NOW(3), NOW(3)),
  (UUID(), 'Ink', '#2C3341', NOW(3), NOW(3)),
  (UUID(), 'Lemonade', 'https://api.uficon.com/storage/products/media/caas/86ff73f2f995ebac57388f1648b498a376fdf86b.webp', NOW(3), NOW(3)),
  (UUID(), 'Light Violet', 'https://api.uficon.com/storage/products/media/caas/9037f9998883c352067402dc4b6204dd5fa7de70.webp', NOW(3), NOW(3)),
  (UUID(), 'Marigold', '#F2A33A', NOW(3), NOW(3)),
  (UUID(), 'Marine Blue', '#3A4A6B', NOW(3), NOW(3)),
  (UUID(), 'Midnight Blue', '#2A3B55', NOW(3), NOW(3)),
  (UUID(), 'Midnight Purple', 'https://api.uficon.com/storage/products/media/caas/a346a846b06826e41a7402881c493bbe8ae136fb.webp', NOW(3), NOW(3)),
  (UUID(), 'Mint', '#B8E3D0', NOW(3), NOW(3)),
  (UUID(), 'Mulberry', 'https://api.uficon.com/storage/products/media/caas/1e503b4f0023c8e52b96f5e5b6e5224b2ab79c6f.webp', NOW(3), NOW(3)),
  (UUID(), 'Natural', 'https://api.uficon.com/storage/products/media/caas/bc820ac9372c92096d80fdb8bdab1347dc712745.webp', NOW(3), NOW(3)),
  (UUID(), 'Natural Titanium', '#BEB8AE', NOW(3), NOW(3)),
  (UUID(), 'Natural Titanium Finish', '#BEB8AE', NOW(3), NOW(3)),
  (UUID(), 'Nectarine', '#F39B6D', NOW(3), NOW(3)),
  (UUID(), 'Night Blue', 'https://api.uficon.com/storage/products/media/caas/a8aa3b5d097644c2f3dbf3caee8c8b75d5a4b09c.webp', NOW(3), NOW(3)),
  (UUID(), 'Pacific Blue', '#2E6F9E', NOW(3), NOW(3)),
  (UUID(), 'Papaya', '#F6A57F', NOW(3), NOW(3)),
  (UUID(), 'Pink Citrus', '#F6B8B0', NOW(3), NOW(3)),
  (UUID(), 'Pink Sand', '#F1D3C8', NOW(3), NOW(3)),
  (UUID(), 'Radiant Gold', 'https://api.uficon.com/storage/products/media/caas/0070e7b43297fcd74db91e9cb09741b5fe892bad.webp', NOW(3), NOW(3)),
  (UUID(), 'Red', '#BA0C2F', NOW(3), NOW(3)),
  (UUID(), 'Royal Blue', '#2A4DA0', NOW(3), NOW(3)),
  (UUID(), 'Saddle Brown', '#8B4A2B', NOW(3), NOW(3)),
  (UUID(), 'Sienna', 'https://api.uficon.com/storage/products/media/caas/6c8e999a9689ddd834c320052014c7e9aad4bbbf.webp', NOW(3), NOW(3)),
  (UUID(), 'Sky', 'https://api.uficon.com/storage/products/media/caas/1f84079c14cb6576fa0859c0e26752732dd3ca2a.webp', NOW(3), NOW(3)),
  (UUID(), 'Stone', 'https://api.uficon.com/storage/products/media/caas/c529aa5ec85a4e52729507ae8a246f2dbf6b5096.webp', NOW(3), NOW(3)),
  (UUID(), 'Storm Blue', '#4A6071', NOW(3), NOW(3)),
  (UUID(), 'Surf Blue', '#5A8EB5', NOW(3), NOW(3)),
  (UUID(), 'Umber', '#5B3A2C', NOW(3), NOW(3)),
  (UUID(), 'Watermelon', 'https://api.uficon.com/storage/products/media/caas/460b1999c5f792338491a986047772bcb3c8bc6e.webp', NOW(3), NOW(3)),
  (UUID(), 'Yellow', '#F5D33C', NOW(3), NOW(3)),
  (UUID(), 'White Multi', 'https://api.uficon.com/storage/products/media/caas/cba76550e8d1d8d70ad23b2a03b7de2e524e4acf.webp', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `hexCode` = IF(`hexCode` = '', VALUES(`hexCode`), `hexCode`);

-- 2. Flat hex swatches DAPP has an image for (same part numbers): only while the row still holds the hex read on 2026-12-16,
--    so a value ADMIN changed since is kept. To go back, set the hex shown on each line.
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/4f9638ca69a1545a2fa435583de7f0944d9a4ceb.webp', `updatedAt` = NOW(3) WHERE `name` = 'Black' AND `hexCode` = '#3C3C3C';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/9fe946c9873aadddd5145cf33700b5384051389b.webp', `updatedAt` = NOW(3) WHERE `name` = 'Burgundy' AND `hexCode` = '#4D1821';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/85df2e505b32e6a1820117dca0561b231a92650c.webp', `updatedAt` = NOW(3) WHERE `name` = 'Cloud White' AND `hexCode` = '#FCFCFC';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/f02274339a49811e283ffe73e06c2d41f66dd605.webp', `updatedAt` = NOW(3) WHERE `name` = 'Cosmic Orange' AND `hexCode` = '#F77E2D';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/7c1a6169475eba6a32539b5260b2e03831d15079.webp', `updatedAt` = NOW(3) WHERE `name` = 'Dark Bronze' AND `hexCode` = '#5B4636';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/e5e3f63132ae276fcde5fb37bb8a14e563048a88.webp', `updatedAt` = NOW(3) WHERE `name` = 'Deep Blue' AND `hexCode` = '#394673';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/66e7e75b9e0d5871600b6ccae66855f3ea975f7f.webp', `updatedAt` = NOW(3) WHERE `name` = 'Glacier' AND `hexCode` = '#E8F2FF';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/96f3ef81325816046f3224eea489313e7cd2b405.webp', `updatedAt` = NOW(3) WHERE `name` = 'Lavender' AND `hexCode` = '#E6D5F1';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/bae7d7e901899a85187a34579827af9174763631.webp', `updatedAt` = NOW(3) WHERE `name` = 'Light Gold' AND `hexCode` = '#FAF2E3';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/629c3dc4a91fad056ad0db503b55758025df3b4f.webp', `updatedAt` = NOW(3) WHERE `name` = 'Mist Blue' AND `hexCode` = '#A2B9DC';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/bc820ac9372c92096d80fdb8bdab1347dc712745.webp', `updatedAt` = NOW(3) WHERE `name` = 'Natural' AND `hexCode` = '#BEB8AE';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/a8aa3b5d097644c2f3dbf3caee8c8b75d5a4b09c.webp', `updatedAt` = NOW(3) WHERE `name` = 'Night Blue' AND `hexCode` = '#26304A';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/bab9226adc9b41055a72237fe6b77ef02a5f9dc4.webp', `updatedAt` = NOW(3) WHERE `name` = 'Night Sky' AND `hexCode` = '#394452';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/e86909b0951f0696fb31f8790412f64664383e43.webp', `updatedAt` = NOW(3) WHERE `name` = 'Pink' AND `hexCode` = '#F2ADDA';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/0070e7b43297fcd74db91e9cb09741b5fe892bad.webp', `updatedAt` = NOW(3) WHERE `name` = 'Radiant Gold' AND `hexCode` = '#D8BC8A';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/a073a9324227ea6433093de13fbca19ca15ea9de.webp', `updatedAt` = NOW(3) WHERE `name` = 'Sage' AND `hexCode` = '#B4C294';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/c4d2d9fbc18f8f738d882f618a4c58316e63e45b.webp', `updatedAt` = NOW(3) WHERE `name` = 'Silver' AND `hexCode` = '#F7F7F7';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/b1c1a8057428e357e2ac269a37ee99e1d2ca7ec0.webp', `updatedAt` = NOW(3) WHERE `name` = 'Sky Blue' AND `hexCode` = '#E3F1FA';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/85899981eb86462256d1b2f36e4e94719609d645.webp', `updatedAt` = NOW(3) WHERE `name` = 'Soft Pink' AND `hexCode` = '#FCE0DE';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/bb386938c597b4919e2179dcb515c39cdd82535b.webp', `updatedAt` = NOW(3) WHERE `name` = 'Space Black' AND `hexCode` = '#000000';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/e32ae1d63b39f4dce06dde2038f85ea279cd0d63.webp', `updatedAt` = NOW(3) WHERE `name` = 'Star White' AND `hexCode` = '#F5F5F7';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/ddee350d21338900405199c9f3cebffd01b73c74.webp', `updatedAt` = NOW(3) WHERE `name` = 'Starlight' AND `hexCode` = '#F7F6F5';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/ca320e87e4e3f9ba2d21e9cb076e715a319b8c6f.webp', `updatedAt` = NOW(3) WHERE `name` = 'Teal' AND `hexCode` = '#B0D4D2';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/f2bf53b4648f7d6a59f93925eb5d3ece06052265.webp', `updatedAt` = NOW(3) WHERE `name` = 'Ultramarine' AND `hexCode` = '#9AADF6';
UPDATE `ProductColor` SET `hexCode` = 'https://api.uficon.com/storage/products/media/caas/0e475bcfad0979c7b57250aaf988af0b459930bf.webp', `updatedAt` = NOW(3) WHERE `name` = 'White' AND `hexCode` = '#FCFCFC';
