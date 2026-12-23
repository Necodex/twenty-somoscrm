const TEST_RUN_ID = Date.now().toString(36);

// Names carry the run id so leftovers from an aborted run are easy to find
export const uniqueTestName = (name: string) => `[test ${TEST_RUN_ID}] ${name}`;
