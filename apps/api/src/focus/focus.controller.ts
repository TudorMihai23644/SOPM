import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { startFocusSchema, type FocusActionResponse, type FocusSummaryDto } from '@deadlinehero/shared';
import type { z } from 'zod';
import { CurrentUserId } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FocusService } from './focus.service';

@Controller('focus')
@UseGuards(JwtAuthGuard)
export class FocusController {
  constructor(private readonly focus: FocusService) {}

  /** Istoricul sesiunilor și statisticile zilei (web și mobil). */
  @Get('history')
  history(@CurrentUserId() userId: string): Promise<FocusSummaryDto> {
    return this.focus.summary(userId);
  }

  @Post('start')
  @HttpCode(HttpStatus.CREATED)
  start(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(startFocusSchema)) body: z.output<typeof startFocusSchema>,
  ): Promise<FocusActionResponse> {
    return this.focus.start(userId, body);
  }

  @Post(':id/finish')
  @HttpCode(HttpStatus.OK)
  finish(@CurrentUserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<FocusActionResponse> {
    return this.focus.finish(userId, id);
  }

  @Post(':id/interrupt')
  @HttpCode(HttpStatus.OK)
  interrupt(@CurrentUserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<FocusActionResponse> {
    return this.focus.interrupt(userId, id);
  }
}
