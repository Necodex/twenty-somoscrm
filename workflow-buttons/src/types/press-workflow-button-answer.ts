import { type ButtonPressRefusalReason } from 'src/constants/button-press-outcomes';

export type PressWorkflowButtonAnswer =
  | { outcome: 'STARTED' }
  | { outcome: 'REFUSED'; reason: ButtonPressRefusalReason };
