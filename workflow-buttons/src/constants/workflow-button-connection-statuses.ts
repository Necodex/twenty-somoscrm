export const WORKFLOW_BUTTON_CONNECTION_STATUSES = [
  { value: 'CONNECTED', label: 'Connected', color: 'green' },
  { value: 'NOT_CONNECTED', label: 'Not connected', color: 'gray' },
] as const;

export type WorkflowButtonConnectionStatus =
  (typeof WORKFLOW_BUTTON_CONNECTION_STATUSES)[number]['value'];
