// Offering another object means adding it here and redeploying
export const WORKFLOW_BUTTON_TARGET_OBJECTS = [
  {
    value: 'PERSON',
    objectNameSingular: 'person',
    objectNamePlural: 'people',
    label: 'Person',
    color: 'blue',
  },
  {
    value: 'OPPORTUNITY',
    objectNameSingular: 'opportunity',
    objectNamePlural: 'opportunities',
    label: 'Opportunity',
    color: 'purple',
  },
  {
    value: 'TASK',
    objectNameSingular: 'task',
    objectNamePlural: 'tasks',
    label: 'Task',
    color: 'green',
  },
] as const;

export type WorkflowButtonTargetObject =
  (typeof WORKFLOW_BUTTON_TARGET_OBJECTS)[number]['value'];
