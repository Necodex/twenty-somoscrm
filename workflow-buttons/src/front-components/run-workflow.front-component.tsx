import { useCallback, useEffect, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import {
  useSelectedObjectMetadata,
  useTranslate,
} from 'twenty-sdk/front-component';
import { LightButton } from 'twenty-ui/components/input';
import { Loader } from 'twenty-ui/primitives/feedback';
import { ListItem } from 'twenty-ui/primitives/navigation';
import { Text } from 'twenty-ui/primitives/typography';
import { useTheme } from 'twenty-ui/theme';

import { RUN_WORKFLOW_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { type ListWorkflowButtonsAnswer } from 'src/types/list-workflow-buttons-answer';

type ListState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'loaded'; answer: ListWorkflowButtonsAnswer };

const RunWorkflow = () => {
  const { t } = useTranslate();
  const theme = useTheme();
  const objectMetadata = useSelectedObjectMetadata();
  const objectNameSingular = objectMetadata?.nameSingular;
  const [listState, setListState] = useState<ListState>({ status: 'loading' });

  const loadWorkflowButtons = useCallback(async () => {
    setListState({ status: 'loading' });

    try {
      const answer = await new RestApiClient().post<ListWorkflowButtonsAnswer>(
        '/s/workflow-buttons/list',
        { objectNameSingular },
      );

      setListState({ status: 'loaded', answer });
    } catch {
      setListState({ status: 'failed' });
    }
  }, [objectNameSingular]);

  useEffect(() => {
    void loadWorkflowButtons();
  }, [loadWorkflowButtons]);

  const renderContent = () => {
    if (listState.status === 'loading') {
      return <Loader aria-label={t('Loading workflow buttons')} />;
    }

    if (listState.status === 'failed') {
      return (
        <>
          <Text role="alert">{t('Could not load workflow buttons.')}</Text>
          <div>
            <LightButton onClick={() => void loadWorkflowButtons()}>
              {t('Retry')}
            </LightButton>
          </div>
        </>
      );
    }

    const { answer } = listState;

    if (answer.answer === 'NO_ACCESS') {
      return (
        <Text role="status">
          {t("You don't have access to workflow buttons. Ask an admin.")}
        </Text>
      );
    }

    if (answer.answer === 'NONE') {
      return (
        <Text role="status">{t('No workflow buttons for this record.')}</Text>
      );
    }

    return (
      <>
        <Text size="sm" color="secondary">
          {t('Available on this record')}
        </Text>
        <div role="list" style={{ display: 'flex', flexDirection: 'column' }}>
          {answer.workflowButtons.map((workflowButton) => (
            <ListItem
              key={workflowButton.id}
              role="listitem"
              render={<button type="button" />}
              descriptionPlacement="below"
              description={workflowButton.description ?? undefined}
            >
              {workflowButton.name}
            </ListItem>
          ))}
        </div>
      </>
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing[2],
        padding: theme.spacing[3],
      }}
    >
      {renderContent()}
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: RUN_WORKFLOW_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'run-workflow',
  description: 'Lists the Workflow buttons a Button user can press on a record',
  component: RunWorkflow,
});
