export function calendarTypeBadgeClass(calendarType: string): string {
  switch (calendarType) {
    case "ALL_365":
      return "border-primary/30 bg-primary/10 text-foreground";
    case "EXCEPT_HOLIDAYS":
      return "border-[#14532d]/20 bg-[#85fc83]/45 text-[#14532d]";
    case "EXCEPT_SUN_AND_HOLIDAYS":
    default:
      return "border-border bg-muted text-foreground";
  }
}

export function calendarTypeShortLabel(calendarType: string): string {
  switch (calendarType) {
    case "ALL_365":
      return "ALL 365";
    case "EXCEPT_HOLIDAYS":
      return "EX HOL";
    case "EXCEPT_SUN_AND_HOLIDAYS":
      return "EX SUN + HOL";
    default:
      return calendarType;
  }
}
