import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { RaidService } from './raid.service';

/** Job-ul raid-payout: plătește membrilor recompensele bossilor învinși. */
@Injectable()
export class RaidJob {
  private readonly logger = new Logger('raid-payout');
  private running = false;

  constructor(private readonly raid: RaidService) {}

  @Interval('raid-payout', 60_000)
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const count = await this.raid.payout();
      if (count > 0) this.logger.log(`${count} recompense de raid plătite`);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    } finally {
      this.running = false;
    }
  }
}
