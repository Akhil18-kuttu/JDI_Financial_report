import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import * as QRCode from 'qrcode';
import { User, UserDocument, UserRole } from './schemas/user.schema';
import { UserLog, UserLogDocument } from './schemas/user-log.schema';
import {
  AuthSession,
  AuthSessionDocument,
} from './schemas/auth-session.schema';
import { LoginDto } from './dto/login.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { VerifyMfaDto } from './dto/verify-mfa.dto';

export interface LoginSuccess {
  mfaRequired: false;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    username: string;
    email: string;
    role: UserRole;
    isMfaEnabled: boolean;
    lastLoginAt: Date;
  };
}

export interface MfaRequiredResponse {
  mfaRequired: true;
  tempToken: string;
  username: string;
  role: UserRole;
}

export type LoginResult = LoginSuccess | MfaRequiredResponse;

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger('AuthService');

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(UserLog.name)
    private readonly userLogModel: Model<UserLogDocument>,
    @InjectModel(AuthSession.name)
    private readonly sessionModel: Model<AuthSessionDocument>,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.seedDefaultUsers();
    await this.pruneExpiredLogs();
  }

  /**
   * Automatic 7-day retention: prunes user audit logs older than 7 days
   */
  async pruneExpiredLogs() {
    try {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const res = await this.userLogModel.deleteMany({
        createdAt: { $lt: sevenDaysAgo },
      });
      if (res.deletedCount > 0) {
        this.logger.log(`🧹 Cleaned up ${res.deletedCount} user logs older than 7 days.`);
      }
    } catch (err: any) {
      this.logger.error(`Error pruning expired logs: ${err.message}`);
    }
  }

  private async seedDefaultUsers() {
    try {
      const superAdminExists = await this.userModel.findOne({
        $or: [
          { username: 'superadmin@123' },
          { email: 'superadmin@123@gmail.com' },
        ],
      });

      if (!superAdminExists) {
        const hashedPassword = await bcrypt.hash('superadmin@123', 10);
        await this.userModel.create({
          username: 'superadmin@123',
          email: 'superadmin@123@gmail.com',
          password: hashedPassword,
          role: UserRole.SUPER_ADMIN,
          isActive: true,
          createdBy: 'SYSTEM_SEED',
        });
        this.logger.log('✅ Seeded default SUPER_ADMIN: superadmin@123');
      }

      const adminExists = await this.userModel.findOne({
        $or: [{ username: 'admin@123' }, { email: 'admin@123@gmail.com' }],
      });

      if (!adminExists) {
        const hashedPassword = await bcrypt.hash('admin@123', 10);
        await this.userModel.create({
          username: 'admin@123',
          email: 'admin@123@gmail.com',
          password: hashedPassword,
          role: UserRole.ADMIN,
          isActive: true,
          createdBy: 'SYSTEM_SEED',
        });
        this.logger.log('✅ Seeded default ADMIN: admin@123');
      }
    } catch (err: any) {
      this.logger.error(`Error seeding default users: ${err.message}`);
    }
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private signAccessToken(user: any, sessionId: string): string {
    const secret = this.configService.get<string>(
      'JWT_SECRET',
      'jdi_financial_super_secret_jwt_key_2026_x89a4b',
    );
    const issuer = this.configService.get<string>(
      'JWT_ISSUER',
      'jdi-financial-api',
    );
    const audience = this.configService.get<string>(
      'JWT_AUDIENCE',
      'jdi-client-portal',
    );
    const expiresIn = this.configService.get<string>(
      'ACCESS_TOKEN_EXPIRES_IN',
      '24h',
    );

    const payload = {
      sub: user._id ? user._id.toString() : user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      sessionId,
    };

    return jwt.sign(payload, secret, {
      algorithm: 'HS256',
      expiresIn: expiresIn as any,
      issuer,
      audience,
    });
  }

  private async createSession(
    user: any,
    ipAddress: string,
    userAgent: string,
  ): Promise<{ rawRefreshToken: string; session: AuthSessionDocument }> {
    const rawRefreshToken = crypto.randomBytes(40).toString('hex');
    const refreshTokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const session = await this.sessionModel.create({
      userId: user._id.toString(),
      username: user.username,
      refreshTokenHash,
      ipAddress,
      userAgent,
      isRevoked: false,
      expiresAt,
    });

    return { rawRefreshToken, session };
  }

  async recordLog(params: {
    userId?: string;
    username: string;
    action: string;
    status: 'SUCCESS' | 'FAILED' | 'WARNING';
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, any>;
  }) {
    try {
      await this.userLogModel.create({
        userId: params.userId || null,
        username: params.username,
        action: params.action,
        status: params.status,
        ipAddress: params.ipAddress || 'Unknown IP',
        userAgent: params.userAgent || 'Unknown User-Agent',
        details: params.details || {},
      });
    } catch (err: any) {
      this.logger.error(`Failed to record audit log: ${err.message}`);
    }
  }

  async login(
    loginDto: LoginDto,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginResult> {
    const input = loginDto.usernameOrEmail.trim().toLowerCase();
    const password = loginDto.password;

    const user = await this.userModel.findOne({
      $or: [{ username: input }, { email: input }],
    });

    if (!user) {
      await this.recordLog({
        username: input,
        action: 'LOGIN_ATTEMPT',
        status: 'FAILED',
        ipAddress,
        userAgent,
        details: { reason: 'User not found' },
      });
      throw new UnauthorizedException(
        'Invalid credentials. Please verify your username and password.',
      );
    }

    if (!user.isActive) {
      await this.recordLog({
        userId: user._id.toString(),
        username: user.username,
        action: 'LOGIN_ATTEMPT',
        status: 'FAILED',
        ipAddress,
        userAgent,
        details: { reason: 'Account deactivated' },
      });
      throw new UnauthorizedException(
        'Account has been deactivated. Please contact your administrator.',
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await this.recordLog({
        userId: user._id.toString(),
        username: user.username,
        action: 'LOGIN_ATTEMPT',
        status: 'FAILED',
        ipAddress,
        userAgent,
        details: { reason: 'Incorrect password' },
      });
      throw new UnauthorizedException(
        'Invalid credentials. Please verify your username and password.',
      );
    }

    if (user.isMfaEnabled && user.mfaSecret) {
      const secret = this.configService.get<string>(
        'JWT_SECRET',
        'jdi_financial_super_secret_jwt_key_2026_x89a4b',
      );
      const tempToken = jwt.sign(
        { sub: user._id.toString(), username: user.username, isMfaStep: true },
        secret,
        { expiresIn: '5m' },
      );

      return {
        mfaRequired: true,
        tempToken,
        username: user.username,
        role: user.role,
      };
    }

    return this.completeLoginSession(user, ipAddress, userAgent);
  }

  private async completeLoginSession(
    user: any,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginSuccess> {
    user.lastLoginAt = new Date();
    await user.save();

    const { rawRefreshToken, session } = await this.createSession(
      user,
      ipAddress,
      userAgent,
    );
    const accessToken = this.signAccessToken(user, session._id.toString());

    await this.recordLog({
      userId: user._id.toString(),
      username: user.username,
      action: 'LOGIN_SUCCESS',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
      details: { role: user.role, sessionId: session._id.toString() },
    });

    return {
      mfaRequired: false,
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: 86400, // 24 hours in seconds
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
        isMfaEnabled: user.isMfaEnabled || false,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  async verifyMfa(
    verifyMfaDto: VerifyMfaDto,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginSuccess> {
    const secret = this.configService.get<string>(
      'JWT_SECRET',
      'jdi_financial_super_secret_jwt_key_2026_x89a4b',
    );

    let decoded: any;
    try {
      decoded = jwt.verify(verifyMfaDto.tempToken, secret);
    } catch {
      throw new UnauthorizedException(
        'MFA verification session expired. Please sign in again.',
      );
    }

    if (!decoded.isMfaStep) {
      throw new UnauthorizedException('Invalid MFA token state.');
    }

    const user = await this.userModel.findById(decoded.sub);
    if (!user || !user.isMfaEnabled || !user.mfaSecret) {
      throw new UnauthorizedException('MFA not configured for this user.');
    }

    const isValid = verifySync({
      token: verifyMfaDto.totpCode,
      secret: user.mfaSecret,
    });

    if (!isValid) {
      await this.recordLog({
        userId: user._id.toString(),
        username: user.username,
        action: 'MFA_VERIFY',
        status: 'FAILED',
        ipAddress,
        userAgent,
        details: { reason: 'Incorrect TOTP code' },
      });
      throw new UnauthorizedException('Invalid 6-digit authenticator code.');
    }

    return this.completeLoginSession(user, ipAddress, userAgent);
  }

  async generateMfaSecret(currentUser: any) {
    const user = await this.userModel.findById(currentUser.id);
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const secret = generateSecret();
    const otpAuthUrl = generateURI({
      issuer: 'JDI Financial Manager',
      label: user.email || user.username,
      secret,
    });

    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUrl);

    return {
      secret,
      qrCodeDataUrl,
    };
  }

  async enableMfa(
    currentUser: any,
    secret: string,
    totpCode: string,
    ipAddress: string,
    userAgent: string,
  ) {
    const isValid = verifySync({
      token: totpCode,
      secret,
    });

    if (!isValid) {
      throw new BadRequestException(
        'Invalid verification code. Please check your authenticator app and try again.',
      );
    }

    const user = await this.userModel.findById(currentUser.id);
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    user.isMfaEnabled = true;
    user.mfaSecret = secret;
    await user.save();

    await this.recordLog({
      userId: user._id.toString(),
      username: user.username,
      action: 'MFA_ENABLED',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      message: 'Two-Factor Authentication is now enabled for your account.',
    };
  }

  async refreshSession(
    rawRefreshToken: string,
    ipAddress: string,
    userAgent: string,
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required.');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const session = await this.sessionModel.findOne({
      refreshTokenHash: tokenHash,
    });

    if (session && session.isRevoked) {
      await this.sessionModel.updateMany(
        { userId: session.userId },
        { $set: { isRevoked: true } },
      );

      await this.recordLog({
        userId: session.userId,
        username: session.username,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        status: 'WARNING',
        ipAddress,
        userAgent,
        details: { message: 'Revoked all active sessions due to token reuse' },
      });

      throw new UnauthorizedException(
        'Security alert: Session compromised. Please sign in again.',
      );
    }

    if (!session || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired or invalid.');
    }

    const user = await this.userModel.findById(session.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account disabled or removed.');
    }

    session.isRevoked = true;
    await session.save();

    const { rawRefreshToken: newRefreshToken, session: newSession } =
      await this.createSession(user, ipAddress, userAgent);

    const accessToken = this.signAccessToken(user, newSession._id.toString());

    return {
      accessToken,
      newRefreshToken,
      expiresIn: 86400, // 24 hours in seconds
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
        isMfaEnabled: user.isMfaEnabled || false,
      },
    };
  }

  async logout(rawRefreshToken: string, currentUser?: any) {
    if (rawRefreshToken) {
      const tokenHash = this.hashToken(rawRefreshToken);
      await this.sessionModel.deleteOne({ refreshTokenHash: tokenHash });
    }

    if (currentUser?.sessionId) {
      await this.sessionModel.findByIdAndUpdate(currentUser.sessionId, {
        isRevoked: true,
      });
    }

    return { success: true, message: 'Logged out and session revoked.' };
  }

  async createUser(
    currentUser: { id: string; username: string; role: UserRole },
    createUserDto: CreateUserDto,
    ipAddress: string,
    userAgent: string,
  ) {
    const targetRole = createUserDto.role;

    if (currentUser.role === UserRole.ADMIN) {
      if (
        targetRole === UserRole.SUPER_ADMIN ||
        targetRole === UserRole.ADMIN
      ) {
        throw new ForbiddenException(
          'Administrators are only permitted to create STAFF or PLANNER accounts.',
        );
      }
    } else if (currentUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('You do not have permission to create users.');
    }

    const cleanUsername = createUserDto.username.trim().toLowerCase();
    const cleanEmail = createUserDto.email.trim().toLowerCase();

    const existing = await this.userModel.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }],
    });

    if (existing) {
      throw new ConflictException(
        existing.username === cleanUsername
          ? 'A user with this username already exists.'
          : 'A user with this email address already exists.',
      );
    }

    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);

    const newUser = await this.userModel.create({
      username: cleanUsername,
      email: cleanEmail,
      password: hashedPassword,
      role: targetRole,
      isActive: true,
      createdBy: currentUser.username,
    });

    await this.recordLog({
      userId: currentUser.id,
      username: currentUser.username,
      action: 'CREATE_USER',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
      details: {
        createdUserId: newUser._id.toString(),
        createdUsername: newUser.username,
        createdRole: newUser.role,
      },
    });

    return {
      id: newUser._id.toString(),
      username: newUser.username,
      email: newUser.email,
      role: newUser.role,
      isActive: newUser.isActive,
      createdAt: (newUser as any).createdAt,
    };
  }

  async getUsers(currentUser: { id: string; username: string; role: UserRole }) {
    if (
      currentUser.role !== UserRole.SUPER_ADMIN &&
      currentUser.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException('Access denied');
    }

    const users = await this.userModel
      .find()
      .select('-password -mfaSecret')
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    return users.map((u: any) => ({
      id: u._id.toString(),
      username: u.username,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      isMfaEnabled: u.isMfaEnabled || false,
      lastLoginAt: u.lastLoginAt,
      createdBy: u.createdBy,
      createdAt: u.createdAt,
    }));
  }

  async deleteUser(
    currentUser: { id: string; username: string; role: UserRole },
    targetUserId: string,
    ipAddress: string,
    userAgent: string,
  ) {
    if (currentUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only a SUPER_ADMIN can remove user accounts.');
    }

    if (currentUser.id === targetUserId) {
      throw new ForbiddenException('You cannot delete your own Super Admin account.');
    }

    const targetUser = await this.userModel.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundException('User not found.');
    }

    if (targetUser.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Another Super Admin account cannot be deleted.');
    }

    await this.userModel.findByIdAndDelete(targetUserId);
    await this.sessionModel.deleteMany({ userId: targetUserId });

    await this.recordLog({
      userId: currentUser.id,
      username: currentUser.username,
      action: 'DELETE_USER',
      status: 'SUCCESS',
      ipAddress,
      userAgent,
      details: {
        deletedUserId: targetUserId,
        deletedUsername: targetUser.username,
        deletedRole: targetUser.role,
      },
    });

    return { message: `User ${targetUser.username} successfully deleted.` };
  }

  async getLogs(
    currentUser: { id: string; username: string; role: UserRole },
    limit = 50,
  ) {
    if (currentUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can inspect security and user audit logs.',
      );
    }

    const logs = await this.userLogModel
      .find()
      .sort({ createdAt: -1 })
      .limit(Number(limit) || 50)
      .lean()
      .exec();

    return logs.map((log: any) => ({
      id: log._id.toString(),
      userId: log.userId,
      username: log.username,
      action: log.action,
      status: log.status,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      details: log.details,
      timestamp: log.createdAt,
    }));
  }
}
