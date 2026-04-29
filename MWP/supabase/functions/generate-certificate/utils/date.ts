/** Форматирование даты по-русски (без "г.") */
export function formatDateRussian(date: Date): string {
  const formatted = new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
  return formatted.replace(/\s*г\.?\s*$/, "");
}



















