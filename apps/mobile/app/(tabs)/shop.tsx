import {
  EQUIP_SLOT_LABELS,
  HP_POTION_ID,
  purchaseError,
  SHOP_KIND_LABELS,
  SHOP_KINDS,
  shopItem,
  type EquipSlot,
  type ShopActionResponse,
  type ShopItemDto,
} from '@deadlinehero/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Card, FormError, Label, Loading, Notice, Screen, Title } from '../../src/components/ui';
import { api, ApiRequestError } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { font, space, useTheme } from '../../src/lib/theme';
import { t } from '../../src/lib/i18n';

const REASON: Record<string, (item: ShopItemDto) => string> = {
  LEVEL_TOO_LOW: (item) => t('Nivelul {0}', item.minLevel),
  NOT_ENOUGH_COINS: () => t('Aur insuficient'),
  ALREADY_OWNED: () => t('Deținut'),
  UNKNOWN_ITEM: () => 'Indisponibil',
};

const newKey = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

export default function ShopScreen() {
  const { state } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const initialUser = state.status === 'authenticated' ? state.user : undefined;
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, initialData: initialUser }).data;
  const shop = useQuery({ queryKey: ['shop'], queryFn: api.shop.get });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const keys = useRef(new Map<string, string>());

  if (!me || shop.isLoading) return <Loading text={t('Negustorul își aranjează marfa…')} />;

  async function run(id: string, action: () => Promise<ShopActionResponse>, success: (r: ShopActionResponse) => string) {
    setBusy(id);
    setNotice(null);
    setError(undefined);
    try {
      const res = await action();
      queryClient.setQueryData(['shop'], res.shop);
      queryClient.setQueryData(['me'], res.user);
      setNotice(success(res));
      return true;
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : t('A apărut o eroare.'));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function buy(item: ShopItemDto) {
    const key = keys.current.get(item.id) ?? newKey();
    keys.current.set(item.id, key);
    if (await run(item.id, () => api.shop.purchase(item.id, key), () => t('Ai cumpărat {0}.', t(item.name)))) keys.current.delete(item.id);
  }

  const data = shop.data;
  const potion = data?.items.find((i) => i.id === HP_POTION_ID);

  return (
    <Screen onRefresh={() => void Promise.all([shop.refetch(), queryClient.invalidateQueries({ queryKey: ['me'] })])}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <Title>{t('Magazinul')}</Title>
        <Text accessibilityLabel={t('{0} monede de aur', me.coins)} style={[font.display, { color: colors.gold, fontSize: 20 }]}>
          ◈ {me.coins}
        </Text>
      </View>
      <Notice message={notice} />
      <FormError message={error} />

      <Card>
        <Label>{t('Eroul tău')}</Label>
        {(Object.keys(EQUIP_SLOT_LABELS) as EquipSlot[]).map((slot) => {
          const item = me.equipped[slot] ? shopItem(me.equipped[slot]!) : null;
          return (
            <Body key={slot}>
              {t(EQUIP_SLOT_LABELS[slot])}: {item ? `${item.icon} ${t(item.name)}` : '—'}
            </Body>
          );
        })}
        <Body>
          {t('🧊 Streak Freeze:')}{' '}{me.streakFreezes}{' '}{t('· 🧪 Poțiuni:')}{' '}{me.hpPotions}
          {data ? t(' (azi {0}/{1})', data.potionsUsedToday, data.potionsPerDay) : ''}
        </Body>
        <Button
          title={t('Bea o poțiune ({0}/{1} viață)', me.hp, me.hpMax)}
          variant="secondary"
          loading={busy === 'potion'}
          disabled={!potion?.owned || me.hp >= me.hpMax || (data ? data.potionsUsedToday >= data.potionsPerDay : true)}
          onPress={() => void run('potion', api.shop.usePotion, (r) => t('+{0} viață.', r.hpGained ?? 0))}
        />
      </Card>

      {shop.isError && <FormError message={t('Magazinul nu se poate încărca acum.')} />}
      {data &&
        SHOP_KINDS.map((kind) => (
          <View key={kind} style={{ gap: space.sm }}>
            <Label color={colors.gold}>{t(SHOP_KIND_LABELS[kind])}</Label>
            {data.items
              .filter((item) => item.kind === kind)
              .map((item) => {
                const reason = purchaseError(item.id, { coins: me.coins, level: me.level, owned: item.owned });
                const consumable = item.slot === null;
                return (
                  <Card key={item.id} tone={item.equipped ? 'gold' : undefined}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                      <Text style={[font.display, { color: colors.ink, fontSize: 16, flex: 1 }]}>
                        {item.icon} {t(item.name)}
                      </Text>
                      <Text style={[font.display, { color: colors.coin }]}>{item.price > 0 ? `◈ ${item.price}` : 'Trofeu'}</Text>
                    </View>
                    <Body muted>{t(item.description)}</Body>
                    <Body muted>
                      {item.minLevel > 1 ? t('Nivel minim {0} · ', item.minLevel) : ''}
                      {consumable ? t('Ai {0} / {1}', item.owned, item.maxOwned) : item.equipped ? 'Echipat' : item.owned ? t('Deținut') : t('Nedeținut')}
                    </Body>
                    {(consumable || !item.owned) && (
                      <Button
                        title={reason ? REASON[reason](item) : t('Cumpără · ◈ {0}', item.price)}
                        loading={busy === item.id}
                        disabled={reason !== null || busy !== null}
                        onPress={() => void buy(item)}
                      />
                    )}
                    {!consumable && item.owned > 0 && (
                      <Button
                        title={item.equipped ? 'Scoate' : t('Echipează')}
                        variant="secondary"
                        loading={busy === `equip:${item.id}`}
                        disabled={busy !== null}
                        onPress={() =>
                          void run(
                            `equip:${item.id}`,
                            () => (item.equipped ? api.shop.unequip(item.id) : api.shop.equip(item.id)),
                            () => (item.equipped ? t('Ai scos {0}.', t(item.name)) : t('Ai echipat {0}.', t(item.name))),
                          )
                        }
                      />
                    )}
                  </Card>
                );
              })}
          </View>
        ))}
    </Screen>
  );
}
