import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useFx } from '../lib/fx';
import { activeTasksQuery } from '../lib/queries';
import { Logo } from './Logo';
import { HeroPortrait, moodForHp } from './Portrait';
import { t } from '../lib/i18n';

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg {...svg}>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 6 6M22 9l-6 6" />}
    </svg>
  );
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg {...svg}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ) : (
    <svg {...svg}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

/** Pictogramele din bara laterală, desenate cu linie, ca în restul interfeței. */
const ICONS: Record<string, ReactNode> = {
  quests: <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />,
  history: (
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l4 2" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
    </>
  ),
  shop: (
    <>
      <path d="M4 7h16l-1.5 12a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8z" />
      <path d="M9 10V6a3 3 0 0 1 6 0v4" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  logout: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />,
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return <svg {...svg}>{ICONS[name]}</svg>;
}

interface NavItem {
  to: string;
  label: string;
  icon: keyof typeof ICONS;
  end?: boolean;
}

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Joc',
    items: [
      { to: '/', label: 'Misiuni', icon: 'quests', end: true },
      { to: '/istoric', label: 'Cronică', icon: 'history' },
    ],
  },
  { title: 'Comunitate', items: [{ to: '/echipa', label: 'Echipă', icon: 'team' }] },
  {
    title: 'Erou',
    items: [
      { to: '/magazin', label: 'Magazin', icon: 'shop' },
      { to: '/profil', label: 'Profil', icon: 'profile' },
    ],
  },
];

const ALL_ITEMS = SECTIONS.flatMap((s) => s.items);

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
    isActive ? 'text-gold [&_svg]:drop-shadow-[0_0_8px_var(--color-gold)]' : 'text-muted hover:text-ink'
  }`;

const sideLinkClass = ({ isActive }: { isActive: boolean }) =>
  `group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition ${
    isActive
      ? 'bg-ink text-panel shadow-[0_6px_18px_rgb(0_0_0/0.35)]'
      : 'text-ink/80 hover:bg-white/[0.06] hover:text-ink'
  }`;

const toggleClass = (on: boolean) =>
  `inline-flex h-10 min-w-10 items-center justify-center rounded-full border px-2 text-xs font-bold ${
    on ? 'border-gold bg-gold/15 text-gold' : 'border-white/10 bg-white/[0.04] text-muted hover:text-ink'
  }`;

function Toggles() {
  const { settings, setSettings } = useFx();
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className={toggleClass(settings.sound && !settings.calm)}
        aria-pressed={settings.sound}
        aria-label={t('Sunet')}
        title={settings.sound ? t('Oprește sunetul') : t('Pornește sunetul')}
        onClick={() => setSettings({ sound: !settings.sound })}
      >
        <SoundIcon on={settings.sound} />
      </button>
      <button
        type="button"
        className={toggleClass(false)}
        aria-label={settings.theme === 'dark' ? t('Temă deschisă') : t('Temă întunecată')}
        title={settings.theme === 'dark' ? t('Temă deschisă') : t('Temă întunecată')}
        onClick={() => setSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
      >
        <ThemeIcon dark={settings.theme === 'dark'} />
      </button>
      <button
        type="button"
        className={toggleClass(settings.calm)}
        aria-pressed={settings.calm}
        title={t('Mod calm: fără animații, fără sunete')}
        onClick={() => setSettings({ calm: !settings.calm })}
      >
        {t('Calm')}
      </button>
    </div>
  );
}

/** Bara laterală (ecrane late) și bara de sus (telefon). Paginile își lasă loc cu lg:pl-72. */
export function AppHeader() {
  const { state, logout } = useAuth();
  const initial = state.status === 'authenticated' ? state.user : undefined;
  const { data: me = initial } = useQuery({ queryKey: ['me'], queryFn: api.me, initialData: initial, enabled: !!initial });
  const { data: tasks } = useQuery(activeTasksQuery);
  const overdue = (tasks?.items ?? []).filter((task) => task.status === 'OVERDUE').length;
  // Meniul de pe telefon se închide la o atingere în afara lui.
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const badges: Record<string, ReactNode> = {
    '/': overdue > 0 && (
      <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-blood px-1.5 text-xs font-bold text-white" aria-label={t('{0} restante', overdue)}>
        {overdue}
      </span>
    ),
    '/magazin': me && (
      <span className="ml-auto text-xs font-bold text-coin tabular-nums" aria-label={t('{0} monede de aur', me.coins)}>
        ◈ {me.coins}
      </span>
    ),
  };

  return (
    <>
      <aside
        aria-label={t('Navigare principală')}
        className="panel fixed top-4 bottom-4 left-4 z-30 hidden w-64 flex-col gap-5 overflow-y-auto rounded-[22px] p-4 lg:flex"
      >
        <div className="px-1 pt-1">
          <Logo />
          <p className="mt-1 pl-8 text-[11px] tracking-[0.25em] text-muted uppercase">{t('Cronicile termenelor')}</p>
        </div>

        {me && (
          <NavLink to="/profil" className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2 pr-3 hover:bg-white/[0.08]">
            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-wine to-abyss ring-2 ring-gold/40">
              <HeroPortrait mood={moodForHp(me.hp)} size={44} equipped={me.equipped} appearance={me.appearance} caption={false} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-bold text-ink">{me.nickname}</span>
              <span className="block text-xs text-muted">
                {t('Nivelul')} {me.level} · {me.hp}/{me.hpMax} ♥
              </span>
            </span>
          </NavLink>
        )}

        <nav className="flex flex-1 flex-col gap-4">
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="mb-1.5 px-3 text-[11px] font-bold tracking-[0.2em] text-muted/80 uppercase">{t(section.title)}</p>
              <ul className="space-y-1">
                {section.items.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} className={sideLinkClass}>
                      <Icon name={item.icon} />
                      <span>{t(item.label)}</span>
                      {badges[item.to]}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-3 border-t border-white/10 pt-4">
          <Toggles />
          <button type="button" onClick={() => void logout()} className={sideLinkClass({ isActive: false }) + ' w-full'}>
            <Icon name="logout" />
            <span>{t('Ieși')}</span>
          </button>
        </div>
      </aside>

      {/* Telefon: bară subțire sus, cu meniul de setări, și bara de file jos, ca într-o aplicație. */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-abyss/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Logo />
          <div className="flex items-center gap-2">
            {me && (
              <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-bold text-coin tabular-nums" aria-label={t('{0} monede de aur', me.coins)}>
                ◈ {me.coins}
              </span>
            )}
            <details ref={menu} className="group relative">
              <summary
                className="grid h-10 w-10 cursor-pointer list-none place-items-center overflow-hidden rounded-full bg-gradient-to-br from-wine to-abyss ring-2 ring-gold/40 [&::-webkit-details-marker]:hidden"
                aria-label={t('Setări')}
              >
                {me ? (
                  <HeroPortrait mood={moodForHp(me.hp)} size={40} equipped={me.equipped} appearance={me.appearance} caption={false} />
                ) : (
                  <span aria-hidden="true">☰</span>
                )}
              </summary>
              <div className="absolute top-12 right-0 z-40 w-64 space-y-3 rounded-2xl border border-white/10 bg-panel p-3 shadow-[0_18px_40px_rgb(0_0_0/0.6)]">
                {me && (
                  <div className="px-1">
                    <p className="truncate font-display text-sm font-bold text-ink">{me.nickname}</p>
                    <p className="text-xs text-muted">
                      {t('Nivelul')} {me.level} · {me.hp}/{me.hpMax} ♥
                    </p>
                  </div>
                )}
                <Toggles />
                <button type="button" onClick={() => void logout()} className={sideLinkClass({ isActive: false }) + ' w-full'}>
                  <Icon name="logout" />
                  <span>{t('Ieși')}</span>
                </button>
              </div>
            </details>
          </div>
        </div>
      </header>

      <nav
        aria-label={t('Navigare principală')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-abyss/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {ALL_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} className={tabClass}>
                <span className="relative">
                  <Icon name={item.icon} />
                  {item.to === '/' && overdue > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-blood px-1 text-[10px] font-bold text-white">
                      {overdue}
                    </span>
                  )}
                </span>
                <span>{t(item.label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
