import { printToDevice } from './printer';

export type JobStatus = 'queued' | 'printing' | 'completed' | 'failed';

export interface PrintJob {
  id: string;
  receiptLines: string[];
  connectionType: 'usb' | 'network';
  networkAddress?: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 1000;

let jobCounter = 0;
const jobs: Map<string, PrintJob> = new Map();
let processing = false;

function generateJobId(): string {
  jobCounter += 1;
  return `pj-${Date.now()}-${jobCounter}`;
}

export function addJob(
  receiptLines: string[],
  connectionType: 'usb' | 'network' = 'usb',
  networkAddress?: string,
): string {
  const id = generateJobId();
  const job: PrintJob = {
    id,
    receiptLines,
    connectionType,
    networkAddress,
    status: 'queued',
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    createdAt: new Date(),
  };
  jobs.set(id, job);
  processQueue();
  return id;
}

export function getJobStatus(jobId: string): PrintJob | undefined {
  return jobs.get(jobId);
}

export function getQueueStatus(): {
  total: number;
  queued: number;
  printing: number;
  completed: number;
  failed: number;
} {
  let queued = 0;
  let printing = 0;
  let completed = 0;
  let failed = 0;

  for (const job of jobs.values()) {
    switch (job.status) {
      case 'queued':
        queued++;
        break;
      case 'printing':
        printing++;
        break;
      case 'completed':
        completed++;
        break;
      case 'failed':
        failed++;
        break;
    }
  }

  return { total: jobs.size, queued, printing, completed, failed };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;

  try {
    while (true) {
      // Find next queued job
      let nextJob: PrintJob | undefined;
      for (const job of jobs.values()) {
        if (job.status === 'queued') {
          nextJob = job;
          break;
        }
      }

      if (!nextJob) break;

      nextJob.status = 'printing';
      nextJob.attempts += 1;

      try {
        await printToDevice(
          nextJob.receiptLines,
          nextJob.connectionType,
          nextJob.networkAddress,
        );
        nextJob.status = 'completed';
        nextJob.completedAt = new Date();
      } catch (err: any) {
        console.error(`Print job ${nextJob.id} attempt ${nextJob.attempts} failed:`, err.message);

        if (nextJob.attempts < nextJob.maxAttempts) {
          // Exponential backoff before retry
          const backoff = BASE_BACKOFF_MS * Math.pow(2, nextJob.attempts - 1);
          nextJob.status = 'queued';
          nextJob.error = err.message;
          await sleep(backoff);
        } else {
          nextJob.status = 'failed';
          nextJob.error = err.message;
          nextJob.completedAt = new Date();
        }
      }
    }
  } finally {
    processing = false;
  }

  // Clean up old completed/failed jobs (keep last 100)
  const allJobs = Array.from(jobs.entries());
  const doneJobs = allJobs.filter(
    ([, j]) => j.status === 'completed' || j.status === 'failed',
  );
  if (doneJobs.length > 100) {
    const toRemove = doneJobs.slice(0, doneJobs.length - 100);
    for (const [id] of toRemove) {
      jobs.delete(id);
    }
  }
}
