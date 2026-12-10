import {
  createTeamSchema,
  joinTeamSchema,
  TEAM_MIN_MEMBERS_FOR_QUESTS,
  type MeDto,
  type QuestDto,
  type TeamDto,
  type TeamEvent,
  type TeamEventPayload,
} from '@deadlinehero/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { QuestCard, type QuestActions } from '../../src/components/QuestCard';
import { RaidCard } from '../../src/components/RaidCard';
import { Body, Button, Card, Empty, Field, FormError, Label, Loading, Notice, Screen, StatBar, Title } from '../../src/components/ui';
import { api, ApiRequestError, fieldErrors } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { validate } from '../../src/lib/form';
import { useTeamRealtime } from '../../src/lib/realtime';
import { font, radius, space, useTheme } from '../../src/lib/theme';
import { t } from '../../src/lib/i18n';

const EVENT_MESSAGES: Partial<Record<TeamEvent, (p: TeamEventPayload) => string>> = {
  'team.member_joined': (p) => t('{0} s-a alăturat echipei.', p.nickname ?? 'Un erou nou'),
  'team.member_left': () => t('Un membru a părăsit echipa.'),
  'team.level_up': (p) => t('Echipa a urcat la nivelul {0}!', p.level),
  'quest.review_requested': () => t('Un coleg așteaptă validarea unui quest.'),
};

const message = (error: unknown) => (error instanceof ApiRequestError ? error.message : t('Acțiunea nu a reușit.'));

/** Fără echipă: creezi una sau intri cu un cod de invitație. */
function NoTeam({ onTeam }: { onTeam: (team: TeamDto) => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);

  async function submit(kind: 'create' | 'join') {
    const { errors: clientErrors } = kind === 'create' ? validate(createTeamSchema, { name }) : validate(joinTeamSchema, { code });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;
    setBusy(kind);
    try {
      onTeam(kind === 'create' ? await api.teams.create(name) : await api.teams.join(code));
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields.form ? { [kind === 'create' ? 'name' : 'code']: fields.form } : fields);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Card>
        <Title size={18}>{t('Întemeiază o ghildă')}</Title>
        <Body muted>{t('Până la 4 membri. Primești un cod de invitație pe care îl trimiți colegilor.')}</Body>
        <Field label={t('Numele echipei')} value={name} error={errors.name} maxLength={30} onChangeText={setName} />
        <Button title={t('Creează echipa')} loading={busy === 'create'} onPress={() => void submit('create')} />
      </Card>
      <Card>
        <Title size={18}>{t('Alătură-te unei ghilde')}</Title>
        <Field
          label={t('Cod de invitație')}
          value={code}
          error={errors.code}
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="ABC234"
          onChangeText={(text) => setCode(text.toUpperCase())}
        />
        <Button title={t('Intră în echipă')} variant="secondary" loading={busy === 'join'} onPress={() => void submit('join')} />
      </Card>
    </>
  );
}

function TeamPanel({ team, me }: { team: TeamDto; me: MeDto }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const isLeader = team.leaderId === me.id;
  const [error, setError] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['team'] });

  const leave = useMutation({
    mutationFn: api.teams.leave,
    onSuccess: () => {
      queryClient.setQueryData(['team'], { team: null });
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (e) => setError(message(e)),
  });
  const kick = useMutation({ mutationFn: api.teams.kick, onSuccess: refresh, onError: (e) => setError(message(e)) });
  const regenerate = useMutation({ mutationFn: api.teams.regenerateCode, onSuccess: refresh, onError: (e) => setError(message(e)) });

  return (
    <Card tone="gold">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Label>{t('Ghilda')}</Label>
          <Title>{team.name}</Title>
          <Text style={{ color: colors.muted }}>
            {t('Nivelul')}{' '}{team.level} · {team.members.length}/{team.maxMembers}{' '}{t('membri')}
          </Text>
          <Text style={{ color: colors.muted }}>
            {t('Bonusuri de grup azi:')}{' '}{team.groupBonusesToday}/{team.groupBonusesMax}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Label>{t('Seif')}</Label>
          <Text accessibilityLabel={t('Seiful echipei: {0} monede', team.vaultCoins)} style={[font.display, { color: colors.gold, fontSize: 22 }]}>
            ◈ {team.vaultCoins}
          </Text>
        </View>
      </View>
      <StatBar label={t('XP echipă · nivelul {0}', team.level)} value={team.xpInLevel} max={team.xpToNextLevel} kind="xp" />

      <View style={{ gap: space.sm }}>
        <Label>{t('Cod de invitație')}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
          <Text
            selectable
            accessibilityLabel={t('Codul de invitație: {0}', team.inviteCode.split('').join(' '))}
            style={[
              font.display,
              { color: colors.gold, fontSize: 22, letterSpacing: 6, borderWidth: 2, borderColor: colors.gold, borderRadius: radius.sm },
              { paddingHorizontal: space.md, paddingVertical: space.xs, backgroundColor: colors.bg },
            ]}
          >
            {team.inviteCode}
          </Text>
          <Button
            title={t('Trimite')}
            variant="secondary"
            accessibilityLabel={t('Trimite codul de invitație')}
            onPress={() => void Share.share({ message: t('Intră în echipa „{0}” din DeadlineHero cu codul {1}', team.name, team.inviteCode) })}
          />
          {isLeader && <Button title={t('Cod nou')} variant="ghost" loading={regenerate.isPending} onPress={() => regenerate.mutate()} />}
        </View>
      </View>

      <Label>{t('Membri')}</Label>
      {team.members.map((m) => (
        <View
          key={m.userId}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderColor: colors.line, paddingTop: space.sm }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontWeight: '700' }}>
              {m.nickname}
              {m.userId === me.id ? ' (tu)' : ''}
              {m.role === 'LEADER' ? t('  ♛ Lider') : ''}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{t('nivelul')}{' '}{m.level}</Text>
          </View>
          {isLeader && m.userId !== me.id && (
            <Button
              title={t('Scoate')}
              variant="ghost"
              accessibilityLabel={t('Scoate pe {0} din echipă', m.nickname)}
              loading={kick.isPending && kick.variables === m.userId}
              onPress={() =>
                Alert.alert(t('Scoți membrul?'), t('{0} iese din echipă și din quest-urile deschise.', m.nickname), [
                  { text: t('Renunță'), style: 'cancel' },
                  { text: t('Scoate'), style: 'destructive', onPress: () => kick.mutate(m.userId) },
                ])
              }
            />
          )}
        </View>
      ))}

      <FormError message={error ?? undefined} />
      <Button
        title={t('Părăsește echipa')}
        variant="danger"
        loading={leave.isPending}
        onPress={() => {
          const note = isLeader && team.members.length > 1 ? t(' Conducerea trece la cel mai vechi membru.') : '';
          Alert.alert(t('Părăsești echipa?'), t('Ieși din „{0}”.{1}', team.name, note), [
            { text: t('Rămân'), style: 'cancel' },
            { text: t('Părăsește'), style: 'destructive', onPress: () => leave.mutate() },
          ]);
        }}
      />
    </Card>
  );
}

function QuestBoard({ team, me, haptics }: { team: TeamDto; me: MeDto; haptics: boolean }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const quests = useQuery({ queryKey: ['quests'], queryFn: api.quests.list, refetchInterval: 60_000 });
  const tooSmall = team.members.length < TEAM_MIN_MEMBERS_FOR_QUESTS;

  const apply = (quest: QuestDto) => {
    queryClient.setQueryData<QuestDto[]>(['quests'], (list) => list?.map((q) => (q.id === quest.id ? quest : q)));
    void queryClient.invalidateQueries({ queryKey: ['me'] });
    void queryClient.invalidateQueries({ queryKey: ['team'] });
  };
  const actions: QuestActions = {
    done: async (id) => apply(await api.quests.done(id)),
    validate: async (id, userId) => apply(await api.quests.validate(id, userId)),
    reject: async (id, userId, reason) => apply(await api.quests.reject(id, userId, reason)),
    excuse: async (id, userId) => apply(await api.quests.excuse(id, userId)),
    cancel: async (id) => apply(await api.quests.cancel(id)),
  };

  const list = quests.data ?? [];
  const open = list.filter((q) => q.status === 'OPEN');
  const closed = list.filter((q) => q.status !== 'OPEN');
  const card = (q: QuestDto) => (
    <QuestCard key={q.id} quest={q} meId={me.id} isLeader={team.leaderId === me.id} actions={actions} haptics={haptics} />
  );

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Title size={20}>{t('Shared Quests')}</Title>
        <Button title={t('+ Quest')} disabled={tooSmall} accessibilityLabel={t('Shared Quest nou')} onPress={() => router.push('/quest-new')} />
      </View>
      {tooSmall && <Body muted>{t('E nevoie de cel puțin 2 membri. Trimite codul de invitație colegilor.')}</Body>}
      {quests.isPending ? (
        <Loading />
      ) : quests.isError ? (
        <Empty text={t('Quest-urile nu s-au putut încărca.')} action={<Button title={t('Încearcă din nou')} onPress={() => void quests.refetch()} />} />
      ) : list.length === 0 ? (
        !tooSmall && <Empty text={t('Niciun quest încă. Lansează primul și terminați-l împreună pentru bonusul de grup.')} />
      ) : (
        <>
          {open.map(card)}
          {closed.length > 0 && <Label color={colors.muted}>{t('Încheiate')}</Label>}
          {closed.map(card)}
        </>
      )}
    </View>
  );
}

export default function TeamScreen() {
  const { state } = useAuth();
  const { settings } = useTheme();
  const queryClient = useQueryClient();
  const initialUser = state.status === 'authenticated' ? state.user : undefined;
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, initialData: initialUser });
  const team = useQuery({ queryKey: ['team'], queryFn: api.teams.mine });
  const [notice, setNotice] = useState<string | null>(null);
  const meId = me.data?.id;

  const onEvent = useCallback(
    (event: TeamEvent, payload: TeamEventPayload) => {
      if (event === 'team.member_left' && payload.userId === meId) {
        setNotice(t('Ai fost scos din echipă.'));
        return;
      }
      const text = EVENT_MESSAGES[event];
      if (text && payload.userId !== meId) setNotice(text(payload));
    },
    [meId],
  );
  useTeamRealtime(Boolean(team.data?.team), onEvent);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['team'] });
    void queryClient.invalidateQueries({ queryKey: ['quests'] });
    void queryClient.invalidateQueries({ queryKey: ['raid'] });
  };

  return (
    <Screen refreshing={team.isRefetching} onRefresh={refresh}>
      <Title size={26}>{t('Echipa')}</Title>
      <Body muted>{t('Sarcini comune, validate de colegi, cu bonus de grup când toată lumea termină la timp.')}</Body>
      <Notice tone="gold" message={notice} />
      {team.isPending || !me.data ? (
        <Loading text={t('Se caută ghilda…')} />
      ) : team.isError ? (
        <Empty text={t('Echipa nu s-a putut încărca.')} action={<Button title={t('Încearcă din nou')} onPress={() => void team.refetch()} />} />
      ) : team.data.team ? (
        <>
          <TeamPanel team={team.data.team} me={me.data} />
          <RaidCard me={me.data} />
          <QuestBoard team={team.data.team} me={me.data} haptics={!settings.calm} />
        </>
      ) : (
        <NoTeam
          onTeam={(created) => {
            queryClient.setQueryData(['team'], { team: created });
            void queryClient.invalidateQueries({ queryKey: ['me'] });
          }}
        />
      )}
    </Screen>
  );
}
