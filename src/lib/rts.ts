/** Denis's naming: "RTS 11-3.pdf"; two or more the same day: "RTS 11-25(1).pdf", "RTS 11-25(2).pdf". */
export function rtsReportFileName(isoDate: string, seq: number): string {
  const m = Number(isoDate.slice(5, 7)), d = Number(isoDate.slice(8, 10));
  return `RTS ${m}-${d}${seq > 0 ? `(${seq})` : ""}.pdf`;
}
