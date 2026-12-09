import { RAID_REWARD_COINS, shopItem, type MeDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { api } from '../lib/api';
import { font, space, useTheme } from '../lib/theme';
import { Body, Card, FormError, Label, Loading, StatBar } from './ui';

/** Raidul de echipă pe mobil: bossul săptămânii și cine l-a lovit. */
export function RaidCard({ me }: { me: MeDto }) {
  const { colors } = useTheme();
  const { data, isPending, isError } = useQuery({ queryKey: ['raid'], queryFn: api.teams.raid, refetchInterval: 30_000 });
  if (isPending) return <Loading text="Bossul se apropie…" />;
  if (isError) return <FormError message="Raidul nu s-a putut încărca." />;
  const raid = data.current;
  const defeated = raid.status === 'DEFEATED';
  const reward = raid.myReward;
  const item = reward?.itemId ? shopItem(reward.itemId) : null;

  return (
    <Card tone={defeated ? 'gold' : 'blood'}>
      <Label>Raidul săptămânii</Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text style={{ fontSize: 36, opacity: defeated ? 0.5 : 1 }}>{raid.bossIcon}</Text>
        <Text accessibilityRole="header" style={[font.display, { color: colors.ink, fontSize: 18, flex: 1 }]}>
          {raid.bossName}
          {defeated ? ' · învins!' : ''}
        </Text>
      </View>
      <StatBar label="Viața bossului" value={raid.hp} max={raid.maxHp} kind="hp" />
      <Body muted>
        XP-ul câștigat la timp de oricare membru îi ia bossului viață. Învins până duminică la 23:59: ◈ {RAID_REWARD_COINS} aur și un
        trofeu pentru fiecare.
      </Body>
      {reward && (
        <Body style={{ color: colors.heal }}>
          Recompensa ta: ◈ {reward.coins}
          {item ? ` și ${item.icon} ${item.name}` : ''}
        </Body>
      )}
      {raid.contributors.map((c) => (
        <Body key={c.userId}>
          {c.nickname}
          {c.userId === me.id ? ' (tu)' : ''}: −{c.damage} HP
        </Body>
      ))}
      {data.previous && (
        <Body muted>
          Săptămâna trecută: {data.previous.bossIcon} {data.previous.bossName} —{' '}
          {data.previous.status === 'DEFEATED' ? 'învins' : `a scăpat cu ${data.previous.hp} HP`}.
        </Body>
      )}
    </Card>
  );
}
