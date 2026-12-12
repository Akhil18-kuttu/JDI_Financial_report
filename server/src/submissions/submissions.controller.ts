import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SubmissionsService } from './submissions.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { UpdateSubmissionDto } from './dto/update-submission.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../auth/schemas/user.schema';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  /**
   * Public Client Intake Endpoint
   * Clients submit their financial intake form without needing advisor credentials
   */
  @Public()
  @Post()
  create(@Body() createSubmissionDto: CreateSubmissionDto) {
    return this.submissionsService.create(createSubmissionDto);
  }

  /**
   * List all client submissions
   * Accessible by SUPER_ADMIN, ADMIN, and PLANNER
   */
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PLANNER)
  @Get()
  findAll(
    @CurrentUser() user: any,
    @Query('includeArchived') includeArchived?: string,
  ) {
    return this.submissionsService.findAll(user, includeArchived === 'true');
  }

  /**
   * Get single submission by ID (with IDOR protection)
   */
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PLANNER)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.submissionsService.findOne(id, user);
  }

  /**
   * Update client submission status or financial fields
   */
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.PLANNER)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateSubmissionDto: UpdateSubmissionDto,
    @CurrentUser() user: any,
  ) {
    return this.submissionsService.update(id, updateSubmissionDto, user);
  }

  /**
   * Delete submission record
   * Restricted strictly to SUPER_ADMIN and ADMIN
   */
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.submissionsService.remove(id, user);
  }
}
