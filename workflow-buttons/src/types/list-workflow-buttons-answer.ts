export type ListedWorkflowButton = {
  id: string;
  name: string;
  description: string | null;
};

export type ListWorkflowButtonsAnswer =
  | { answer: 'BUTTONS'; workflowButtons: ListedWorkflowButton[] }
  | { answer: 'NO_ACCESS' }
  | { answer: 'NONE' };
