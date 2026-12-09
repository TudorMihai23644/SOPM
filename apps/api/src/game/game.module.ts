import { Global, Module } from '@nestjs/common';
import { GameService } from './game.service';
import { RaidJob } from './raid.job';
import { RaidService } from './raid.service';

@Global()
@Module({
  providers: [GameService, RaidService, RaidJob],
  exports: [GameService, RaidService],
})
export class GameModule {}
