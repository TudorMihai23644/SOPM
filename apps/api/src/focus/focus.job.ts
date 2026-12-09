import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { FocusService } from './focus.service';

/** Job-ul focus-cleanup: sesiunile rămase RUNNING după durata planificată + 5 minute devin INTERRUPTED. */
@Injectable()
export class FocusJob {
  private readonly logger = new Logger('focus-cleanup');
  private running = false;

  constructor(private readonly focus: FocusService) {}

  @Interval('focus-cleanup', 60_000)
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const count = await this.focus.cleanup();
      if (count > 0) this.logger.log(`${count} sesiuni Focus întrerupte`);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    } finally {
      this.running = false;
    }
  }
}
