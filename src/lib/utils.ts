import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function maskStudentId(studentIdNumber: string): string {
  const trimmed = studentIdNumber.trim();
  if (trimmed.length <= 4) {
    return "•".repeat(trimmed.length);
  }
  if (trimmed.length <= 6) {
    return `${trimmed.slice(0, 1)}${"•".repeat(trimmed.length - 2)}${trimmed.slice(-1)}`;
  }
  const visiblePrefix = trimmed.slice(0, 2);
  const visibleSuffix = trimmed.slice(-2);
  const maskedMiddle = "•".repeat(trimmed.length - 4);
  return `${visiblePrefix}${maskedMiddle}${visibleSuffix}`;
}
