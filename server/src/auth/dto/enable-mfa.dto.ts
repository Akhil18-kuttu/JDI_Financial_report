import { IsNotEmpty, IsString, Length } from 'class-validator';

export class EnableMfaDto {
  @IsNotEmpty({ message: 'Verification code is required' })
  @IsString()
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  totpCode: string;
}
