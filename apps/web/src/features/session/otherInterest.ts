/** D226: the 9th tile of Step 1, "อื่นๆ"; its Accessories detail is optional (empty = only the word is kept). */
export const OTHER_INTEREST = 'อื่นๆ';

export interface OtherInterest {
  /** accessory name → quantity, as the Step 3 accessories use */
  accessories: Record<string, string>;
}
