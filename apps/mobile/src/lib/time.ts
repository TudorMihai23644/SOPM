import { getLocale, t } from './i18n';

const MONTHS = {
  ro: ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const DAYS = {
  ro: ['dum.', 'lun.', 'mar.', 'mie.', 'joi', 'vin.', 'sâm.'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const pad = (n: number) => String(n).padStart(2, '0');

/** „lun. 15 dec., 18:00” / „Mon 15 Dec, 18:00” (fără Intl, care lipsește pe unele motoare JS). */
export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const locale = getLocale();
  return `${DAYS[locale][d.getDay()]} ${d.getDate()} ${MONTHS[locale][d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Timpul rămas până la termen: „2z 05h”, „03:14:09”, sau null dacă a trecut. */
export function formatRemaining(deadline: string, now = Date.now()): string | null {
  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return null;
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return t('{0}z {1}h', days, pad(hours));
  return `${pad(hours)}:${pad(minutes)}:${pad(total % 60)}`;
}

/** „acum 5 min”, „acum 3 ore”, „ieri”. */
export function formatAgo(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t('chiar acum');
  if (minutes < 60) return t('acum {0} min', minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? t('acum o oră') : t('acum {0} ore', hours);
  const days = Math.round(hours / 24);
  return days === 1 ? t('ieri') : t('acum {0} zile', days);
}
