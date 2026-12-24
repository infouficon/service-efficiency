import { Equals, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const PRE_INTEREST_STATUSES = ['WAITING', 'CONTACTED', 'CLOSED'] as const;

export class CreatePreInterestDto {
  @IsString() @MinLength(1) @MaxLength(100) firstName!: string;
  @IsString() @MinLength(1) @MaxLength(100) lastName!: string;
  @IsString() @MinLength(1) @MaxLength(32) phone!: string;
  @IsOptional() @IsEmail() @MaxLength(191) email?: string;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
  /** the customer agreed to be contacted: must be true */
  @IsBoolean() @Equals(true, { message: 'ต้องได้รับความยินยอมจากลูกค้าก่อนบันทึก' }) consent!: boolean;
}

export class SetPreInterestStatusDto {
  @IsIn(PRE_INTEREST_STATUSES) status!: (typeof PRE_INTEREST_STATUSES)[number];
}
