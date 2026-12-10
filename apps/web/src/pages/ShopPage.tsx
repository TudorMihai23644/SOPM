import {
  EQUIP_SLOT_LABELS,
  HP_POTION_ID,
  purchaseError,
  SHOP_KIND_LABELS,
  SHOP_KINDS,
  shopItem,
  STREAK_FREEZE_ID,
  type MeDto,
  type ShopActionResponse,
  type ShopItemDto,
} from '@deadlinehero/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { HeroPortrait, moodForHp } from '../components/Portrait';
import { api, ApiRequestError } from '../lib/api';
import { useFx } from '../lib/fx';
import { t } from '../lib/i18n';

const REASONS = {
  LEVEL_TOO_LOW: (item: ShopItemDto) => t('Nivelul {0}', item.minLevel),
  NOT_ENOUGH_COINS: () => t('Aur insuficient'),
  ALREADY_OWNED: () => t('Deținut'),
  UNKNOWN_ITEM: () => 'Indisponibil',
} as const;

function newKey(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;
}

export function ShopPage({ initialUser }: { initialUser: MeDto }) {
  const queryClient = useQueryClient();
  const fx = useFx();
  const { data: me = initialUser } = useQuery({ queryKey: ['me'], queryFn: api.me, initialData: initialUser });
  const { data: shop, isLoading, isError } = useQuery({ queryKey: ['shop'], queryFn: api.shop.get });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  // O cheie per obiect, păstrată până reușește cumpărarea: un dublu click nu cumpără de două ori.
  const keys = useRef(new Map<string, string>());

  async function run(id: string, action: () => Promise<ShopActionResponse>, success: (res: ShopActionResponse) => string) {
    setBusy(id);
    setMessage(null);
    try {
      const res = await action();
      queryClient.setQueryData(['shop'], res.shop);
      queryClient.setQueryData(['me'], res.user);
      setMessage({ tone: 'ok', text: success(res) });
      return res;
    } catch (error) {
      fx.sfx('denied');
      setMessage({ tone: 'error', text: error instanceof ApiRequestError ? error.message : t('A apărut o eroare.') });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function buy(item: ShopItemDto) {
    const key = keys.current.get(item.id) ?? newKey();
    keys.current.set(item.id, key);
    const res = await run(item.id, () => api.shop.purchase(item.id, key), () => t('Ai cumpărat {0}.', t(item.name)));
    if (res) {
      keys.current.delete(item.id);
      fx.float(t('−{0} aur', item.price), 'coin');
      fx.sfx('coin');
    }
  }

  async function drinkPotion() {
    const res = await run('potion', api.shop.usePotion, (r) => t('Ai băut o poțiune: +{0} viață.', r.hpGained ?? 0));
    if (res?.hpGained) {
      fx.float(t('+{0} viață', res.hpGained), 'hp');
      fx.sfx('coin');
    }
  }

  const potion = shop?.items.find((i) => i.id === HP_POTION_ID);
  const freeze = shop?.items.find((i) => i.id === STREAK_FREEZE_ID);

  return (
    <div className="min-h-screen lg:pl-72 pb-16">
      <AppHeader />
      <main className="mx-auto max-w-5xl lg:px-6 lg:py-8 space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="glow-gold font-display text-2xl font-bold text-gold">{t('Magazinul')}</h1>
            <p className="mt-1 text-muted">{t('Cheltuie aurul câștigat pe misiuni: teme, insigne, haine pentru erou și obiecte utile.')}</p>
          </div>
          <p className="panel glow-coin px-4 py-2 font-display text-lg font-bold text-coin" aria-label={t('{0} monede de aur', me.coins)}>
            ◈ {me.coins}{' '}{t('aur')}
          </p>
        </div>

        {message && (
          <p
            role={message.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border-2 px-3 py-2 text-sm ${
              message.tone === 'error' ? 'border-blood bg-blood/10 text-blood' : 'border-heal/60 bg-heal/10 text-heal'
            }`}
          >
            {message.tone === 'error' ? '✖' : '✓'} {message.text}
          </p>
        )}

        <section aria-labelledby="hero-title" className="panel panel-ornate grid gap-5 p-5 sm:grid-cols-[auto_1fr]">
          <HeroPortrait mood={moodForHp(me.hp)} size={150} equipped={me.equipped} appearance={me.appearance} />
          <div className="space-y-3">
            <h2 id="hero-title" className="font-display text-lg font-bold text-gold">
              {t('Eroul tău')}
            </h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
              {(Object.keys(EQUIP_SLOT_LABELS) as (keyof typeof EQUIP_SLOT_LABELS)[]).map((slot) => {
                const item = me.equipped[slot] ? shopItem(me.equipped[slot]!) : null;
                return (
                  <div key={slot}>
                    <dt className="font-display text-xs tracking-wider text-muted uppercase">{t(EQUIP_SLOT_LABELS[slot])}</dt>
                    <dd className="text-ink">{item ? `${item.icon} ${t(item.name)}` : '—'}</dd>
                  </div>
                );
              })}
            </dl>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
              <p className="text-sm">
                {t('🧊 Streak Freeze:')}{' '}<strong>{me.streakFreezes}</strong> / {freeze?.maxOwned ?? 2}
              </p>
              <p className="text-sm">
                {t('🧪 Poțiuni:')}{' '}<strong>{me.hpPotions}</strong>
                {shop && (
                  <span className="text-muted">
                    {' '}
                    {t('· azi')}{' '}{shop.potionsUsedToday}/{shop.potionsPerDay}
                  </span>
                )}
              </p>
              <Button
                variant="secondary"
                loading={busy === 'potion'}
                disabled={!potion?.owned || me.hp >= me.hpMax || (shop ? shop.potionsUsedToday >= shop.potionsPerDay : true)}
                onClick={() => void drinkPotion()}
                title={t('+25 viață, cel mult 2 pe zi')}
              >
                {t('Bea o poțiune (')}{me.hp}/{me.hpMax}{' '}{t('viață)')}
              </Button>
            </div>
          </div>
        </section>

        {isLoading && <p className="text-muted">{t('Negustorul își aranjează marfa…')}</p>}
        {isError && <p role="alert" className="text-blood">{t('Magazinul nu se poate încărca acum.')}</p>}

        {shop &&
          SHOP_KINDS.map((kind) => (
            <section key={kind} aria-labelledby={`kind-${kind}`} className="space-y-3">
              <h2 id={`kind-${kind}`} className="ornament font-display text-sm font-bold tracking-[0.2em] text-gold uppercase">
                <span>{t(SHOP_KIND_LABELS[kind])}</span>
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {shop.items
                  .filter((item) => item.kind === kind)
                  .map((item) => {
                    const reason = purchaseError(item.id, { coins: me.coins, level: me.level, owned: item.owned });
                    const consumable = item.slot === null;
                    return (
                      <li key={item.id} className={`panel tilt flex gap-3 p-4 ${item.equipped ? 'border-gold' : ''}`}>
                        <span aria-hidden className="text-3xl leading-none">
                          {item.icon}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-display font-bold text-ink">{t(item.name)}</h3>
                            <span className="font-display text-sm font-bold text-coin">{item.price > 0 ? `◈ ${item.price}` : t('Trofeu de raid')}</span>
                          </div>
                          <p className="text-sm text-muted">{t(item.description)}</p>
                          <p className="text-xs text-muted">
                            {item.minLevel > 1 && <>{t('Nivel minim')}{' '}{item.minLevel} · </>}
                            {consumable ? t('Ai {0} / {1}', item.owned, item.maxOwned) : item.equipped ? 'Echipat' : item.owned ? t('Deținut') : t('Nedeținut')}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(consumable || !item.owned) && (
                              <Button
                                loading={busy === item.id}
                                disabled={reason !== null || busy !== null}
                                onClick={() => void buy(item)}
                              >
                                {reason ? REASONS[reason](item) : t('Cumpără · ◈ {0}', item.price)}
                              </Button>
                            )}
                            {!consumable && item.owned > 0 && (
                              <Button
                                variant="secondary"
                                loading={busy === `equip:${item.id}`}
                                disabled={busy !== null}
                                onClick={() =>
                                  void run(
                                    `equip:${item.id}`,
                                    () => (item.equipped ? api.shop.unequip(item.id) : api.shop.equip(item.id)),
                                    () => (item.equipped ? t('Ai scos {0}.', t(item.name)) : t('Ai echipat {0}.', t(item.name))),
                                  )
                                }
                              >
                                {item.equipped ? 'Scoate' : t('Echipează')}
                              </Button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
      </main>
    </div>
  );
}
