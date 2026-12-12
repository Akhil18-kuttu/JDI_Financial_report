import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type SubmissionDocument = HydratedDocument<Submission>;

export enum SubmissionStatus {
  NEW = 'NEW',
  UNDER_REVIEW = 'UNDER REVIEW',
  INFORMATION_REQUIRED = 'INFORMATION REQUIRED',
  VERIFIED = 'VERIFIED',
  CALCULATING = 'CALCULATING',
  REPORT_READY = 'REPORT READY',
  SENT = 'SENT',
}

@Schema({ timestamps: true, collection: 'submissions' })
export class Submission {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: false, trim: true, index: true })
  email: string;

  @Prop({ required: false, trim: true })
  mobile: string;

  @Prop({ required: false })
  dob: string;

  @Prop({ required: false })
  gender: string;

  @Prop({ required: false })
  city: string;

  @Prop({ required: false })
  occupation: string;

  @Prop({
    type: String,
    enum: Object.values(SubmissionStatus),
    default: SubmissionStatus.NEW,
    index: true,
  })
  status: SubmissionStatus;

  @Prop({ type: String, default: null, index: true })
  assignedPlanner: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  formData: Record<string, any>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  reportData: Record<string, any>;

  @Prop({ default: false, index: true })
  isArchived: boolean;
}

export const SubmissionSchema = SchemaFactory.createForClass(Submission);
