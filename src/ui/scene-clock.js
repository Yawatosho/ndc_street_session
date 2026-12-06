// Elapsed time for presentation only. The arcade answering clock uses real time.
export function createSceneClock(now = () => performance.now()) {
  let pausedAt = null;
  let excluded = 0;
  const jobs = new Set();
  const time = () => (pausedAt ?? now()) - excluded;
  function arm(job) {
    job.id = setTimeout(() => {
      jobs.delete(job);
      job.callback();
    }, Math.max(0, job.due - time()));
  }
  function after(callback, delay) {
    const job = {callback, due: time() + delay};
    jobs.add(job);
    if (pausedAt === null) arm(job);
    return () => { clearTimeout(job.id); jobs.delete(job); };
  }
  function pause(value) {
    if (value === (pausedAt !== null)) return;
    if (value) {
      pausedAt = now();
      for (const job of jobs) clearTimeout(job.id);
    } else {
      excluded += now() - pausedAt;
      pausedAt = null;
      for (const job of jobs) arm(job);
    }
  }
  return {time, after, pause};
}
