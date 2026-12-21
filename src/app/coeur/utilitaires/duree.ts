/** Durée en secondes : « 0:42 ». */
export function minutesSecondes(s: number): string {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « 28 décembre ». */
export function dateLongue(d: Date): string {
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}`;
}
/** « 10 h 42 ». */
export function heure(d: Date): string {
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}
export function memeJour(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
/** « Aujourd'hui », « Hier », puis la date. */
export function separateurJour(d: Date, maintenant = new Date()): string {
  if (memeJour(d, maintenant)) return 'Aujourd’hui';
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (memeJour(d, hier)) return 'Hier';
  return dateLongue(d);
}
/** Jours restants avant la suppression d'un dossier clos. */
export function joursRestants(closLe: Date, conservationJ: number, maintenant = new Date()): number {
  const ecoules = Math.floor((maintenant.getTime() - closLe.getTime()) / 86_400_000);
  return Math.max(0, conservationJ - ecoules);
}
export function ilYaJours(n: number, base = new Date()): Date {
  const d = new Date(base);
  d.setDate(d.getDate() - n);
  return d;
}
export function taille(octets: number): string {
  return octets < 1_048_576 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1_048_576).toFixed(1).replace('.', ',')} Mo`;
}
