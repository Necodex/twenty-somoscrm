export type PressWorkflowButtonRefusalReason = 'NO_PERMISSION';

export type PressWorkflowButtonAnswer =
  | { outcome: 'STARTED' }
  | { outcome: 'REFUSED'; reason: PressWorkflowButtonRefusalReason };
