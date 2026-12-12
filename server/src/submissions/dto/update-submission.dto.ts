import { IsOptional, IsString, IsEnum, IsObject, IsBoolean } from 'class-validator';
import { SubmissionStatus } from '../schemas/submission.schema';

export class UpdateSubmissionDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  mobile?: string;

  @IsOptional()
  @IsString()
  dob?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  occupation?: string;

  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @IsOptional()
  @IsObject()
  formData?: Record<string, any>;

  @IsOptional()
  @IsObject()
  reportData?: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}
