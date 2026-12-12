import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as jwt from 'jsonwebtoken';
import { User, UserDocument } from '../schemas/user.schema';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Check for @Public() route decorator
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader =
      request.headers['authorization'] || request.headers['Authorization'];

    if (!authHeader || typeof authHeader !== 'string') {
      throw new UnauthorizedException('Authentication token is missing');
    }

    const [bearer, token] = authHeader.split(' ');
    if (bearer !== 'Bearer' || !token) {
      throw new UnauthorizedException(
        'Invalid authorization format. Expected Bearer <token>',
      );
    }

    const secret = this.configService.get<string>(
      'JWT_SECRET',
      'jdi_financial_super_secret_jwt_key_2026_x89a4b',
    );
    const expectedIssuer = this.configService.get<string>(
      'JWT_ISSUER',
      'jdi-financial-api',
    );
    const expectedAudience = this.configService.get<string>(
      'JWT_AUDIENCE',
      'jdi-client-portal',
    );

    try {
      // 2. Explicit algorithm, issuer and audience restrictions
      const decoded = jwt.verify(token, secret, {
        algorithms: ['HS256'],
        issuer: expectedIssuer,
        audience: expectedAudience,
      }) as {
        sub: string;
        username: string;
        email: string;
        role: string;
        sessionId?: string;
        exp?: number;
      };

      // 3. User account status check in DB
      const user = await this.userModel
        .findById(decoded.sub)
        .select('-password')
        .exec();

      if (!user) {
        throw new UnauthorizedException('User account no longer exists');
      }

      if (!user.isActive) {
        throw new UnauthorizedException(
          'User account has been deactivated. Please contact administrator.',
        );
      }

      request.user = {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
        sessionId: decoded.sessionId,
        lastLoginAt: user.lastLoginAt,
      };

      return true;
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Access token expired. Please refresh session.');
      }
      throw new UnauthorizedException(
        err.message || 'Invalid authentication token',
      );
    }
  }
}
