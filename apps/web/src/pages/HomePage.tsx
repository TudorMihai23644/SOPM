import type { MeDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { AppHeader } from '../components/AppHeader';
import { AgendaCard, Greeting, HeroCard, StatTiles } from '../components/Dashboard';
import { Hud } from '../components/Hud';
import { QuestLog } from '../components/QuestLog';
import { api } from '../lib/api';

export function HomePage({ initialUser }: { initialUser: MeDto }) {
  // Profilul se reîmprospătează la un minut, ca HP-ul pierdut pe misiunile ratate să apară singur.
  const { data: me = initialUser } = useQuery({
    queryKey: ['me'],
    queryFn: api.me,
    initialData: initialUser,
    refetchInterval: 60_000,
  });

  return (
    <div className="min-h-screen pb-28 lg:pl-72">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 lg:px-6 lg:py-8">
        <Greeting me={me} />
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <HeroCard me={me} />
          </div>
          <AgendaCard />
        </div>
        <StatTiles me={me} />
        <Hud me={me} />
        <QuestLog />
      </main>
    </div>
  );
}
