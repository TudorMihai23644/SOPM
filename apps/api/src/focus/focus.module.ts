import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { FocusController } from './focus.controller';
import { FocusJob } from './focus.job';
import { FocusService } from './focus.service';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [FocusController],
  providers: [FocusService, FocusJob],
})
export class FocusModule {}
