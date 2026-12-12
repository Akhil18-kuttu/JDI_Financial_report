import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  STAFF = 'STAFF',
  PLANNER = 'PLANNER',
}

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, trim: true, lowercase: true })
  username: string;

  @Prop({ required: true, unique: true, trim: true, lowercase: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop({
    type: String,
    enum: Object.values(UserRole),
    default: UserRole.STAFF,
  })
  role: UserRole;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: false })
  isMfaEnabled: boolean;

  @Prop({ type: String, default: null })
  mfaSecret: string;

  @Prop({ type: [String], default: [] })
  mfaBackupCodes: string[];

  @Prop({ type: Date, default: null })
  lastLoginAt: Date;

  @Prop({ type: String, default: null })
  createdBy: string;
}

export const UserSchema = SchemaFactory.createForClass(User);
