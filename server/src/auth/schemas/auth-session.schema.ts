import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AuthSessionDocument = HydratedDocument<AuthSession>;

@Schema({ timestamps: true, collection: 'auth_sessions' })
export class AuthSession {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  username: string;

  @Prop({ required: true, unique: true, index: true })
  refreshTokenHash: string;

  @Prop({ default: '127.0.0.1' })
  ipAddress: string;

  @Prop({ default: 'Unknown User-Agent' })
  userAgent: string;

  @Prop({ default: false, index: true })
  isRevoked: boolean;

  @Prop({ required: true, index: true })
  expiresAt: Date;
}

export const AuthSessionSchema = SchemaFactory.createForClass(AuthSession);
