const DATE_FORMAT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** "dd/mm/aaaa" en UTC: el mismo texto en el servidor y en el navegador. */
export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
