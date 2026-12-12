import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';
import { Submission, SubmissionDocument } from './schemas/submission.schema';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { UpdateSubmissionDto } from './dto/update-submission.dto';
import { UserRole } from '../auth/schemas/user.schema';

@Injectable()
export class SubmissionsService {
  constructor(
    @InjectModel(Submission.name)
    private submissionModel: Model<SubmissionDocument>,
  ) {}

  /**
   * Public client intake: Creates a new submission
   */
  async create(createSubmissionDto: CreateSubmissionDto): Promise<Submission> {
    const created = new this.submissionModel(createSubmissionDto);
    return created.save();
  }

  /**
   * RBAC + Resource-Level Filter:
   * Super Admins and Admins can view all.
   * Planners only view assigned or unassigned submissions.
   */
  async findAll(user: any, includeArchived = false): Promise<Submission[]> {
    const filter: any = includeArchived ? {} : { isArchived: { $ne: true } };

    if (user && user.role === UserRole.PLANNER) {
      filter.$or = [
        { assignedPlanner: user.username },
        { assignedPlanner: null },
      ];
    }

    return this.submissionModel.find(filter).sort({ createdAt: -1 }).lean().exec() as any;
  }

  /**
   * IDOR Protection & Resource Ownership Check
   */
  async findOne(id: string, user: any): Promise<Submission> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid submission ID format: ${id}`);
    }

    const submission = await this.submissionModel.findById(id).exec();
    if (!submission) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }

    // IDOR / Resource Authorization check for Planners
    if (
      user &&
      user.role === UserRole.PLANNER &&
      submission.assignedPlanner &&
      submission.assignedPlanner !== user.username
    ) {
      throw new ForbiddenException(
        'Access denied: You are not the assigned financial planner for this client profile.',
      );
    }

    return submission;
  }

  /**
   * Guarded update with ID validation
   */
  async update(
    id: string,
    updateSubmissionDto: UpdateSubmissionDto,
    user: any,
  ): Promise<Submission> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid submission ID format: ${id}`);
    }

    // Verify ownership before update
    await this.findOne(id, user);

    const updated = await this.submissionModel
      .findByIdAndUpdate(id, updateSubmissionDto, { new: true })
      .exec();

    if (!updated) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }

    return updated;
  }

  /**
   * Guarded removal: Only Admin / Super Admin
   */
  async remove(id: string, user: any): Promise<{ message: string }> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid submission ID format: ${id}`);
    }

    if (user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only Administrators can delete client records.');
    }

    const result = await this.submissionModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException(`Submission with ID ${id} not found`);
    }

    return { message: `Submission with ID ${id} successfully deleted` };
  }
}
