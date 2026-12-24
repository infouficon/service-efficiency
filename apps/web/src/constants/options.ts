export const categories = ['iPhone', 'iPad', 'Mac', 'Watch', 'Accessories'] as const;
/** The main-product lines when the category list cannot be loaded (D72; D112 adds the four devices that left the accessories). */
export const deviceCategories = ['iPhone', 'iPad', 'Mac', 'Watch', 'AirPods', 'Apple TV', 'HomePod', 'AirTag'] as const;
export const accessories = [
  'Apple Pencil',
  'Apple Keyboard',
  'Magic Mouse',
  'Magic Trackpad',
  'Case',
  'Protection',
  'Power & Battery',
  'AirPods & Audio',
  'Adapters & Hubs',
  'Charging',
  'Storage / Connectivity',
  'Headphones & speakers',
  'Apple Care+',
  'iProtect',
  'Software',
] as const;
export const ontop = ['AIS', 'True', 'CATH', 'U Trade'] as const;
export const points = ['MCard', 'The 1', 'UJOY'] as const;
/** The payment types FileMaker knows (D89); the same list as `FMP_PAYMENT_TYPES` in the API (a test keeps them in step). */
export const fmpPaymentTypes = [
  'เงินสด',
  'โอนเงิน',
  'บัตรเครดิต',
  'บัตรเงินผ่อน',
  'ใช้มัดจำ',
  'U-Joy',
  'อื่นๆ',
] as const;
/** The type of a method FileMaker has no own label for; such methods are not offered first when picking (D107). */
export const fmpPaymentTypeOther = 'อื่นๆ';
export const payments = [
  'Cash',
  'Transfer',
  'SPayLater',
  'TrueMoney',
  'Full Credit Card',
  '0% Credit Card',
  'PayNext',
  'UFund',
  'Ulite',
  'Thisshop',
  'Kashjoy',
] as const;
export const notBuyReasons = [
  'ราคา',
  'สินค้าไม่ตรงความต้องการ',
  'ต้องการเปลี่ยนรุ่น สี หรือ ความจุ',
  'พนักงานเลือกสินค้าผิดพลาด',
  'รอนาน',
  'อื่น ๆ',
] as const;
/**
 * F11: cancel reasons for a change of mind about the product itself. A session cancelled with one of them can be bought
 * again ("ซื้อใหม่") with its old data and its old queue number. Keep equal to `CHANGE_REASONS` in the API's sessions.service.ts.
 */
export const changeReasons = [
  'ต้องการเปลี่ยนรุ่น สี หรือ ความจุ',
  'พนักงานเลือกสินค้าผิดพลาด',
] as const;
/** D224: the reason staff pick when the customer leaves because the product is not there (the server knows it by this text). */
export const OUT_OF_STOCK_REASON = 'ไม่มีสินค้า/สินค้าหมด';
export const cancelReasons = [
  'ราคา',
  OUT_OF_STOCK_REASON,
  'สินค้าไม่ตรงความต้องการ',
  ...changeReasons,
  'รอนาน',
  'อื่น ๆ',
] as const;
/** F13: why the cashier sends an order back to stock. */
export const rejectReasons = [
  'หยิบสินค้าผิด',
  'สินค้าชำรุด/มีตำหนิ',
  'อื่น ๆ',
] as const;
export const stages = [
  'ลูกค้าสนใจอะไร',
  'สินค้า Apple ที่ใช้',
  'แนะนำสินค้า',
  'กรอกเบอร์โทร',
  'เลือกสินค้า',
  'ตรวจสอบยืนยัน',
  'ฝ่ายคลัง',
  'แคชเชียร์',
] as const;

/** D134, D135: Apple device categories surveyed in Step 3 of walk-in (8 categories matching Step 1 + haven't used Apple + not sure) */
export const customerAppleCategories = [
  'iPhone',
  'iPad',
  'Mac',
  'Watch',
  'AirPods',
  'Apple TV',
  'HomePod',
  'AirTag',
  'ยังไม่เคยใช้สินค้า Apple',
  'ไม่แน่ใจ / ไม่ได้ถาม',
] as const;
export const cancellationStages = [
  'DEMO',
  'PRODUCT_SELECTION',
  'STOCK',
  'CASHIER',
] as const;
