// Time Format Utilities
// Converts between PostgreSQL TIME format (HH:MM:SS) and display format (h:mm AM/PM)

/**
 * Convert PostgreSQL TIME format to 12-hour display format
 * @param timeString - "09:45:00" or "09:45"
 * @returns "9:45 AM"
 */
export function formatTimeForDisplay(timeString: string | null | undefined): string {
  if (!timeString) return "";

  // Handle both "HH:MM:SS" and "HH:MM" formats
  const [hoursStr, minutesStr] = timeString.split(":");
  const hours24 = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";

  if (isNaN(hours24)) return "";

  const ampm = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;

  return `${hours12}:${minutes} ${ampm}`;
}

/**
 * Convert 12-hour display format to PostgreSQL TIME format
 * @param displayTime - "9:45 AM"
 * @returns "09:45:00"
 */
export function formatTimeForDatabase(displayTime: string | null | undefined): string {
  if (!displayTime) return "";

  const [time, modifier] = displayTime.split(" ");
  if (!time || !modifier) return "";

  let [hoursStr, minutesStr] = time.split(":");
  let hours = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";

  if (isNaN(hours)) return "";

  // Convert to 24-hour format
  if (modifier === "PM" && hours !== 12) {
    hours += 12;
  } else if (modifier === "AM" && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, "0")}:${minutes}:00`;
}

/**
 * Convert HTML time input (HH:MM) to 12-hour display format
 * @param timeInput - "09:45" from <input type="time">
 * @returns "9:45 AM"
 */
export function convertTimeInputToDisplay(timeInput: string): string {
  if (!timeInput) return "";

  const [hoursStr, minutesStr] = timeInput.split(":");
  const hours24 = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";

  if (isNaN(hours24)) return "";

  const ampm = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;

  return `${hours12}:${minutes} ${ampm}`;
}

/**
 * Convert 12-hour display format to HTML time input format
 * @param displayTime - "9:45 AM"
 * @returns "09:45" for <input type="time">
 */
export function convertDisplayToTimeInput(displayTime: string | null | undefined): string {
  if (!displayTime) return "";

  const [time, modifier] = displayTime.split(" ");
  if (!time || !modifier) return "";

  let [hoursStr, minutesStr] = time.split(":");
  let hours = parseInt(hoursStr, 10);
  const minutes = minutesStr || "00";

  if (isNaN(hours)) return "";

  // Convert to 24-hour format
  if (modifier === "PM" && hours !== 12) {
    hours += 12;
  } else if (modifier === "AM" && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, "0")}:${minutes}`;
}
