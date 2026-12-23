import { useCallback, useEffect, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import {
  useSelectedObjectMetadata,
  useSelectedRecordIds,
  useTranslate,
} from 'twenty-sdk/front-component';
import { LightButton, MainButton } from 'twenty-ui/components/input';
import { Loader } from 'twenty-ui/primitives/feedback';
import { ListItem } from 'twenty-ui/primitives/navigation';
import { Text } from 'twenty-ui/primitives/typography';
import { useTheme } from 'twenty-ui/theme';

import { MAX_RECORDS_PER_PRESS } from 'src/constants/max-records-per-press';
import { RUN_WORKFLOW_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import {
  type ListedWorkflowButton,
  type ListWorkflowButtonsAnswer,
} from 'src/types/list-workflow-buttons-answer';
import {
  type PressWorkflowButtonAnswer,
  type PressWorkflowButtonRefusalReason,
} from 'src/types/press-workflow-button-answer';

type ListState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'loaded'; answer: ListWorkflowButtonsAnswer };

type PressState =
  | { step: 'list' }
  | { step: 'confirm'; workflowButton: ListedWorkflowButton }
  | { step: 'pressing'; workflowButton: ListedWorkflowButton }
  | {
      step: 'result';
      workflowButton: ListedWorkflowButton;
      answer: PressWorkflowButtonAnswer | { outcome: 'FAILED' };
    };

type FetchedRecord = {
  name?: string | { firstName?: string; lastName?: string };
  title?: string;
};

// Label fields of the objects Workflow buttons can target: person, opportunity, task
const getRecordLabel = (record: FetchedRecord) => {
  if (typeof record.name === 'string') {
    return record.name;
  }

  if (record.name !== undefined) {
    return [record.name.firstName, record.name.lastName]
      .filter((namePart) => namePart !== undefined && namePart !== '')
      .join(' ');
  }

  return record.title ?? '';
};

const useRecordLabel = (
  namePlural: string | undefined,
  nameSingular: string | undefined,
  recordId: string | undefined,
) => {
  const [recordLabel, setRecordLabel] = useState<string>();

  useEffect(() => {
    if (
      namePlural === undefined ||
      nameSingular === undefined ||
      recordId === undefined
    ) {
      return;
    }

    new RestApiClient()
      .get<{ data: Record<string, FetchedRecord> }>(
        `/rest/${namePlural}/${recordId}`,
      )
      .then(({ data }) => setRecordLabel(getRecordLabel(data[nameSingular])))
      .catch(() => setRecordLabel(undefined));
  }, [namePlural, nameSingular, recordId]);

  return recordLabel;
};

const RunWorkflow = () => {
  const { t } = useTranslate();
  const theme = useTheme();
  const objectMetadata = useSelectedObjectMetadata();
  const objectNameSingular = objectMetadata?.nameSingular;
  const recordIds = useSelectedRecordIds();
  const isSingleRecord = recordIds.length === 1;
  const recordLabel = useRecordLabel(
    objectMetadata?.namePlural,
    objectNameSingular,
    isSingleRecord ? recordIds[0] : undefined,
  );
  const [listState, setListState] = useState<ListState>({ status: 'loading' });
  const [pressState, setPressState] = useState<PressState>({ step: 'list' });

  const refusalMessages: Record<PressWorkflowButtonRefusalReason, string> = {
    NO_PERMISSION: t(
      "You don't have access to workflow buttons. Ask an admin.",
    ),
    NOT_CONNECTED: t(
      'This workflow button is not set up yet. Ask a workflow manager.',
    ),
    OVER_CAP: t(
      'A workflow button runs on at most {maxRecords} records at a time. Select fewer records.',
      { maxRecords: MAX_RECORDS_PER_PRESS },
    ),
    UNREADABLE_RECORD: t(
      "You can't access every selected record, so nothing was run.",
    ),
  };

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

  const pressWorkflowButton = async (workflowButton: ListedWorkflowButton) => {
    setPressState({ step: 'pressing', workflowButton });

    try {
      const answer = await new RestApiClient().post<PressWorkflowButtonAnswer>(
        '/s/workflow-buttons/press',
        { workflowButtonId: workflowButton.id, recordIds },
      );

      setPressState({ step: 'result', workflowButton, answer });
    } catch {
      setPressState({
        step: 'result',
        workflowButton,
        answer: { outcome: 'FAILED' },
      });
    }
  };

  const backToList = () => setPressState({ step: 'list' });

  const renderConfirm = (
    workflowButton: ListedWorkflowButton,
    isPressing: boolean,
  ) => (
    <>
      <Text>
        {!isSingleRecord
          ? t('Run {buttonName} on {recordCount} records?', {
              buttonName: workflowButton.name,
              recordCount: recordIds.length,
            })
          : recordLabel === undefined || recordLabel === ''
            ? t('Run {buttonName} on this record?', {
                buttonName: workflowButton.name,
              })
            : t('Run {buttonName} on {recordLabel}?', {
                buttonName: workflowButton.name,
                recordLabel,
              })}
      </Text>
      <Text size="sm" color="secondary">
        {t(
          "The workflow runs with its creator's permissions. Your press is recorded.",
        )}
      </Text>
      <div style={{ display: 'flex', gap: theme.spacing[2] }}>
        <MainButton
          color="accent"
          loading={isPressing}
          disabled={isPressing}
          onClick={() => void pressWorkflowButton(workflowButton)}
        >
          {t('Run')}
        </MainButton>
        <LightButton disabled={isPressing} onClick={backToList}>
          {t('Back')}
        </LightButton>
      </div>
    </>
  );

  const renderResult = (
    workflowButton: ListedWorkflowButton,
    answer: PressWorkflowButtonAnswer | { outcome: 'FAILED' },
  ) => (
    <>
      {answer.outcome === 'STARTED' ? (
        <Text role="status" weight="medium">
          {isSingleRecord
            ? t('{buttonName} started', { buttonName: workflowButton.name })
            : t('{buttonName} started on {recordCount} records', {
                buttonName: workflowButton.name,
                recordCount: recordIds.length,
              })}
        </Text>
      ) : (
        <Text role="alert">
          {answer.outcome === 'REFUSED'
            ? refusalMessages[answer.reason]
            : t('Could not run {buttonName}. Try again.', {
                buttonName: workflowButton.name,
              })}
        </Text>
      )}
      <div>
        <LightButton onClick={backToList}>
          {t('Back to workflow buttons')}
        </LightButton>
      </div>
    </>
  );

  const renderList = () => {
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
        <Text role="status">
          {isSingleRecord
            ? t('No workflow buttons for this record.')
            : t('No workflow buttons for these records.')}
        </Text>
      );
    }

    return (
      <>
        <Text size="sm" color="secondary">
          {isSingleRecord
            ? t('Available on this record')
            : t('Available on these records')}
        </Text>
        <div role="list" style={{ display: 'flex', flexDirection: 'column' }}>
          {answer.workflowButtons.map((workflowButton) => (
            <ListItem
              key={workflowButton.id}
              role="listitem"
              render={<button type="button" />}
              descriptionPlacement="below"
              description={workflowButton.description ?? undefined}
              onClick={() => setPressState({ step: 'confirm', workflowButton })}
            >
              {workflowButton.name}
            </ListItem>
          ))}
        </div>
      </>
    );
  };

  const renderContent = () => {
    switch (pressState.step) {
      case 'confirm':
        return renderConfirm(pressState.workflowButton, false);
      case 'pressing':
        return renderConfirm(pressState.workflowButton, true);
      case 'result':
        return renderResult(pressState.workflowButton, pressState.answer);
      default:
        return renderList();
    }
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
  description:
    'Lists the Workflow buttons a Button user can press on a record and presses one',
  component: RunWorkflow,
});
