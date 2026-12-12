/** MongoDB aborts conflicting transactions; replay the whole atomic operation. */
export const retryTransaction = async <T>(operation: () => Promise<T>): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try { return await operation(); }
    catch (error: any) {
      if (attempt >= 4 || !["P2034", 112, "112"].includes(error?.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 30 * (attempt + 1)));
    }
  }
};
