export const BUTTON_PRESS_OUTCOMES = [
  { value: 'STARTED', label: 'Started', color: 'green' },
  { value: 'REFUSED', label: 'Refused', color: 'red' },
] as const;

export type ButtonPressOutcome =
  (typeof BUTTON_PRESS_OUTCOMES)[number]['value'];

export const BUTTON_PRESS_REFUSAL_REASONS = [
  { value: 'NO_PERMISSION', label: 'No permission', color: 'orange' },
  { value: 'UNREADABLE_RECORD', label: 'Unreadable record', color: 'orange' },
  { value: 'OVER_CAP', label: 'Over the cap', color: 'orange' },
  { value: 'NOT_CONNECTED', label: 'Not connected', color: 'gray' },
] as const;

export type ButtonPressRefusalReason =
  (typeof BUTTON_PRESS_REFUSAL_REASONS)[number]['value'];
