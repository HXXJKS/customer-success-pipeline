import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { createTaskAction, updateTaskAction } from "@/app/actions";
import { BucketSelect, OwnerSelect, TaskStatusSelect } from "@/components/forms";
import { StatusPill } from "@/components/status-pill";
import { requireUser } from "@/lib/auth";
import { taskBuckets, taskBucketLabels } from "@/lib/domain";
import { getRepository } from "@/lib/prisma-repository";

export default async function PlanningPage() {
  await requireUser();
  const repo = getRepository();
  const [tasks, users] = await Promise.all([repo.listTasks(), repo.listUsers()]);
  const grouped = Object.fromEntries(taskBuckets.map((bucket) => [bucket, tasks.filter((task) => task.bucket === bucket)]));

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Planning Board</h1>
          <p className="mt-1 text-sm muted">{tasks.length} tasks across planning buckets</p>
        </div>
      </header>

      <section className="panel panel-pad mb-6">
        <h2 className="mb-4 font-bold">Create task</h2>
        <form action={createTaskAction} className="grid gap-3 lg:grid-cols-[1.2fr_180px_180px_150px_auto]">
          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" name="title" required />
          </label>
          <label className="field">
            <span className="field-label">Bucket</span>
            <BucketSelect defaultValue="future" />
          </label>
          <label className="field">
            <span className="field-label">Owner</span>
            <OwnerSelect users={users} />
          </label>
          <label className="field">
            <span className="field-label">Target week</span>
            <input className="input" name="targetWeek" type="week" />
          </label>
          <div className="flex items-end">
            <button className="btn btn-primary w-full" type="submit">
              <Plus size={16} aria-hidden="true" />
              Add
            </button>
          </div>
          <label className="field lg:col-span-5">
            <span className="field-label">Description</span>
            <textarea className="textarea" name="description" />
          </label>
        </form>
      </section>

      <section className="grid gap-4 xl:grid-cols-4">
        {taskBuckets.map((bucket) => (
          <div key={bucket} className="panel min-h-[360px]">
            <div className="border-b border-line px-4 py-3">
              <h2 className="font-bold">{taskBucketLabels[bucket]}</h2>
              <p className="text-sm muted">{grouped[bucket].length} tasks</p>
            </div>
            <div className="grid gap-3 p-3">
              {grouped[bucket].length === 0 ? (
                <div className="rounded-md border border-dashed border-line p-4 text-sm muted">No tasks.</div>
              ) : (
                grouped[bucket].map((task) => (
                  <article key={task.id} className="rounded-md border border-line bg-white p-3 shadow-soft">
                    <div className="mb-2 flex flex-wrap gap-2">
                      <StatusPill value={task.status} />
                      {task.owner ? <span className="pill">{task.owner.name}</span> : <span className="pill">Unassigned</span>}
                    </div>
                    <h3 className="font-semibold leading-snug">{task.title}</h3>
                    {task.description ? <p className="mt-2 line-clamp-3 text-sm muted">{task.description}</p> : null}
                    <div className="mt-2 grid gap-1 text-sm">
                      {task.issue ? (
                        <Link className="font-semibold text-[#2f6f73]" href={`/issues/${task.issue.id}`}>
                          {task.issue.title}
                        </Link>
                      ) : null}
                      {task.sourceNote ? <span className="muted">From note</span> : null}
                      {task.targetWeek ? <span className="muted">Week {task.targetWeek}</span> : null}
                    </div>
                    <form action={updateTaskAction} className="mt-4 grid gap-2">
                      <input type="hidden" name="taskId" value={task.id} />
                      <label className="field">
                        <span className="field-label">Bucket</span>
                        <BucketSelect defaultValue={task.bucket} />
                      </label>
                      <label className="field">
                        <span className="field-label">Status</span>
                        <TaskStatusSelect defaultValue={task.status} />
                      </label>
                      <label className="field">
                        <span className="field-label">Owner</span>
                        <OwnerSelect users={users} defaultValue={task.ownerId} />
                      </label>
                      <label className="field">
                        <span className="field-label">Target week</span>
                        <input className="input" name="targetWeek" type="week" defaultValue={task.targetWeek ?? ""} />
                      </label>
                      <button className="btn btn-secondary" type="submit">
                        <Check size={15} aria-hidden="true" />
                        Update
                      </button>
                    </form>
                  </article>
                ))
              )}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
