import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { VerifyMfaDto } from './dto/verify-mfa.dto';
import { EnableMfaDto } from './dto/enable-mfa.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { UserRole } from './schemas/user.schema';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getClientInfo(req: Request) {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string'
        ? forwarded.split(',')[0]
        : req.socket?.remoteAddress) || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Unknown User-Agent';
    return { ip, userAgent };
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/auth',
    });
  }

  /**
   * Login endpoint with throttling protection (5 requests per minute per IP)
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    const result = await this.authService.login(loginDto, ip, userAgent);

    if (result.mfaRequired === true) {
      return {
        mfaRequired: true,
        tempToken: result.tempToken,
        username: result.username,
        role: result.role,
      };
    }

    this.setRefreshCookie(res, result.refreshToken);

    return {
      mfaRequired: false,
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  /**
   * Verify MFA TOTP code to complete login
   */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('verify-mfa')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(
    @Body() verifyMfaDto: VerifyMfaDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    const result = await this.authService.verifyMfa(
      verifyMfaDto,
      ip,
      userAgent,
    );

    this.setRefreshCookie(res, result.refreshToken);

    return {
      mfaRequired: false,
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  /**
   * Refresh session with automatic token rotation
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    const rawRefreshToken = req.cookies ? req.cookies['refreshToken'] : null;

    const result = await this.authService.refreshSession(
      rawRefreshToken,
      ip,
      userAgent,
    );

    this.setRefreshCookie(res, result.newRefreshToken);

    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  /**
   * Server-side logout: revokes active session and clears HttpOnly cookie
   */
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies ? req.cookies['refreshToken'] : null;
    await this.authService.logout(rawRefreshToken);
    this.clearRefreshCookie(res);
    return { success: true, message: 'Logged out and session revoked.' };
  }

  /**
   * Profile verification
   */
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@CurrentUser() user: any) {
    return {
      authenticated: true,
      user,
    };
  }

  /**
   * Generate MFA Secret & QR Code
   */
  @UseGuards(JwtAuthGuard)
  @Post('mfa/generate')
  generateMfa(@CurrentUser() currentUser: any) {
    return this.authService.generateMfaSecret(currentUser);
  }

  /**
   * Enable MFA after scanning QR code and verifying test code
   */
  @UseGuards(JwtAuthGuard)
  @Post('mfa/enable')
  enableMfa(
    @CurrentUser() currentUser: any,
    @Body() body: EnableMfaDto & { secret: string },
    @Req() req: Request,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.enableMfa(
      currentUser,
      body.secret,
      body.totpCode,
      ip,
      userAgent,
    );
  }

  /**
   * Create user (Guarded)
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @Post('create-user')
  createUser(
    @CurrentUser() currentUser: any,
    @Body() createUserDto: CreateUserDto,
    @Req() req: Request,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.createUser(
      currentUser,
      createUserDto,
      ip,
      userAgent,
    );
  }

  /**
   * List users (Guarded)
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @Get('users')
  getUsers(@CurrentUser() currentUser: any) {
    return this.authService.getUsers(currentUser);
  }

  /**
   * Delete user (SUPER_ADMIN only)
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Delete('users/:id')
  deleteUser(
    @CurrentUser() currentUser: any,
    @Param('id') targetUserId: string,
    @Req() req: Request,
  ) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.deleteUser(
      currentUser,
      targetUserId,
      ip,
      userAgent,
    );
  }

  /**
   * View audit logs (SUPER_ADMIN only)
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('logs')
  getLogs(@CurrentUser() currentUser: any, @Query('limit') limit?: number) {
    return this.authService.getLogs(currentUser, limit);
  }
}
