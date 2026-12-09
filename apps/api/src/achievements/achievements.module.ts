import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AchievementsController } from './achievements.controller';

@Module({
  imports: [AuthModule],
  controllers: [AchievementsController],
})
export class AchievementsModule {}
