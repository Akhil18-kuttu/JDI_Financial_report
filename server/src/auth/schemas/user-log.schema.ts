import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type UserLogDocument = HydratedDocument<UserLog>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'user_logs' })
export class UserLog {
  @Prop({ type: String, default: null })
  userId: string;

  @Prop({ required: true, trim: true })
  username: string;

  @Prop({ required: true })
  action: string;

  @Prop({ required: true, enum: ['SUCCESS', 'FAILED', 'WARNING'], default: 'SUCCESS' })
  status: string;

  @Prop({ type: String, default: 'Unknown IP' })
  ipAddress: string;

  @Prop({ type: String, default: 'Unknown User-Agent' })
  userAgent: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  details: Record<string, any>;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

export const UserLogSchema = SchemaFactory.createForClass(UserLog);

// 7-day retention TTL index: MongoDB Atlas automatically purges logs 7 days (604,800 seconds) after createdAt
UserLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });
