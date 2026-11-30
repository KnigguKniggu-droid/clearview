export class PageRequestTimeout extends Error {
  constructor() { super('The page did not respond in time.'); }
}

// A deadline bounds the UI wait. It does not cancel an operation already sent
// to the page; callers must rescan before allowing another mutation.
export async function beforeDeadline<T>(request: Promise<T>, deadline: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new PageRequestTimeout()), Math.max(0, deadline - Date.now()));
      })
    ]);
  } finally { clearTimeout(timer); }
}
