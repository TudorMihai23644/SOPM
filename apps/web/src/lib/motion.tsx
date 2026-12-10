import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';

gsap.registerPlugin(useGSAP);

/** Fără animații în modul calm (setare din profil) sau cu „reduce motion” din sistem. */
export function motionOff(): boolean {
  return document.documentElement.dataset.calm === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Un număr care urcă sau coboară animat până la valoarea nouă (XP, aur, HP). */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    if (motionOff()) {
      shown.current = value;
      el.textContent = String(value);
      return;
    }
    gsap.to(shown, {
      current: value,
      duration: 0.9,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = String(Math.round(shown.current));
      },
    });
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

/**
 * Orice element cu clasa .tilt se înclină spre cursor, cu o lucire care îl urmează.
 * Un singur ascultător pe document, montat o dată în App.
 */
export function useTiltCards(): void {
  useGSAP(() => {
    if (window.matchMedia?.('(hover: none)').matches) return;
    let current: HTMLElement | null = null;
    const release = (el: HTMLElement) => gsap.to(el, { rotationX: 0, rotationY: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
    const move = (event: PointerEvent) => {
      const el = (event.target as Element | null)?.closest<HTMLElement>('.tilt') ?? null;
      if (el !== current && current) release(current);
      current = el;
      if (!el || motionOff()) return;
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      el.style.setProperty('--gx', `${x * 100}%`);
      el.style.setProperty('--gy', `${y * 100}%`);
      gsap.to(el, { rotationY: (x - 0.5) * 9, rotationX: (0.5 - y) * 9, transformPerspective: 900, duration: 0.4, ease: 'power2.out' });
    };
    document.addEventListener('pointermove', move);
    return () => document.removeEventListener('pointermove', move);
  });
}

/** Explozia de la o misiune îndeplinită: cardul pulsează, iar scântei și monede zboară din el. */
export function burst(el: HTMLElement | null): void {
  if (!el || motionOff()) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  gsap.fromTo(
    el,
    { scale: 1, boxShadow: '0 0 0 rgb(232 80 106 / 0)' },
    { scale: 1.04, boxShadow: '0 0 48px rgb(232 80 106 / 0.75)', duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'scale,boxShadow' },
  );
  for (let i = 0; i < 18; i++) {
    const coin = i % 3 === 0;
    const spark = document.createElement('span');
    spark.setAttribute('aria-hidden', 'true');
    spark.className = coin ? 'burst-coin' : 'burst-spark';
    if (coin) spark.textContent = '◈';
    spark.style.left = `${cx}px`;
    spark.style.top = `${cy}px`;
    document.body.appendChild(spark);
    const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.4;
    const distance = 70 + Math.random() * 90;
    gsap
      .timeline({ onComplete: () => spark.remove() })
      .fromTo(
        spark,
        { x: 0, y: 0, scale: 0.4, opacity: 1 },
        { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance - 30, scale: coin ? 1.4 : 1, duration: 0.55, ease: 'power3.out' },
      )
      .to(spark, { y: '-=60', opacity: 0, duration: 0.6, ease: 'power1.in' });
  }
}

/** Intrarea paginii: panourile urcă pe rând, cu un mic salt. */
export function usePageEntry(key: string): void {
  useGSAP(() => {
    const targets = document.querySelectorAll('main > *');
    if (!targets.length || motionOff()) return;
    gsap.from(targets, {
      y: 28,
      opacity: 0,
      duration: 0.6,
      stagger: 0.07,
      ease: 'back.out(1.7)',
      clearProps: 'transform,opacity',
    });
  }, [key]);
}
