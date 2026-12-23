import { type ButtonPressRefusalReason } from 'src/constants/button-press-outcomes';

// Widen as the press route learns new refusals; each needs a side panel message
export type PressWorkflowButtonRefusalReason = Extract<
  ButtonPressRefusalReason,
  'NO_PERMISSION' | 'OVER_CAP' | 'NOT_CONNECTED' | 'UNREADABLE_RECORD'
>;

export type PressWorkflowButtonAnswer =
  | { outcome: 'STARTED' }
  | { outcome: 'REFUSED'; reason: PressWorkflowButtonRefusalReason };
