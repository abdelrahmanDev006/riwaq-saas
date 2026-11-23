// Test resets must wait for fire-and-forget persistence already started by a
// request. Production delivery behavior remains unchanged.
const pending = new Set<Promise<unknown>>();
export const trackBackgroundTask = <T>(task: Promise<T>): Promise<T> => {
  if (process.env.NODE_ENV === "test") {
    pending.add(task);
    void task.finally(() => pending.delete(task)).catch(() => {});
  }
  return task;
};
export const drainBackgroundTasks = async (): Promise<void> => {
  while (pending.size) await Promise.allSettled([...pending]);
};
