export type Cleanup = {
  add: (undo: () => Promise<unknown>) => void;
  run: () => Promise<void>;
};

// Undoes in reverse order and keeps going past failures, so one broken step
// does not leave the rest of the test workspace dirty
export const createCleanup = (): Cleanup => {
  const undoSteps: (() => Promise<unknown>)[] = [];

  return {
    add: (undo) => {
      undoSteps.push(undo);
    },
    run: async () => {
      const failures: unknown[] = [];

      while (undoSteps.length > 0) {
        const undo = undoSteps.pop() as () => Promise<unknown>;

        try {
          await undo();
        } catch (error) {
          failures.push(error);
        }
      }

      if (failures.length > 0) {
        throw new Error(
          `Test cleanup failed:\n${failures.map(String).join('\n')}`,
        );
      }
    },
  };
};
