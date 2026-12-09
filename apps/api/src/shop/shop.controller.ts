import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { purchaseSchema, type ShopActionResponse, type ShopDto } from '@deadlinehero/shared';
import type { z } from 'zod';
import { CurrentUserId } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ShopService } from './shop.service';

/** Cheia de idempotență acceptată: până la 64 de caractere sigure; altfel se ignoră. */
function idempotencyKey(value: string | undefined): string | undefined {
  return value && /^[A-Za-z0-9_-]{8,64}$/.test(value) ? value : undefined;
}

@Controller('shop')
@UseGuards(JwtAuthGuard)
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Get()
  get(@CurrentUserId() userId: string): Promise<ShopDto> {
    return this.shop.get(userId);
  }

  @Post('purchase')
  @HttpCode(HttpStatus.OK)
  purchase(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(purchaseSchema)) body: z.output<typeof purchaseSchema>,
    @Headers('idempotency-key') key?: string,
  ): Promise<ShopActionResponse> {
    return this.shop.purchase(userId, body.itemId, idempotencyKey(key));
  }

  @Post('items/:itemId/equip')
  @HttpCode(HttpStatus.OK)
  equip(@CurrentUserId() userId: string, @Param('itemId') itemId: string): Promise<ShopActionResponse> {
    return this.shop.equip(userId, itemId);
  }

  @Post('items/:itemId/unequip')
  @HttpCode(HttpStatus.OK)
  unequip(@CurrentUserId() userId: string, @Param('itemId') itemId: string): Promise<ShopActionResponse> {
    return this.shop.unequip(userId, itemId);
  }

  @Post('potion/use')
  @HttpCode(HttpStatus.OK)
  usePotion(@CurrentUserId() userId: string): Promise<ShopActionResponse> {
    return this.shop.usePotion(userId);
  }
}
