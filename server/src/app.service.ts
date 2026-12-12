import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Injectable()
export class AppService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Database');

  constructor(@InjectConnection() private readonly connection: Connection) {}

  onApplicationBootstrap() {
    this.connection.on('connected', () => {
      this.logger.log(
        `🟢 MongoDB connected successfully [Database: ${this.connection.name}]`,
      );
    });

    this.connection.on('error', (err) => {
      this.logger.error(`🔴 MongoDB connection error: ${err.message}`);
    });

    this.connection.on('disconnected', () => {
      this.logger.warn(`🟡 MongoDB disconnected`);
    });

    if (this.connection.readyState === 1) {
      this.logger.log(
        `🟢 MongoDB is connected [Database: ${this.connection.name}]`,
      );
    }
  }

  getHealthStatus() {
    const stateMap: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    const isConnected = this.connection.readyState === 1;

    return {
      status: isConnected ? 'ok' : 'database_disconnected',
      service: 'JDI Financial Manager API',
      database: {
        connected: isConnected,
        state: stateMap[this.connection.readyState] || 'unknown',
        databaseName: this.connection.name || 'financial_planning',
        host: this.connection.host || 'MongoDB Atlas',
      },
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
