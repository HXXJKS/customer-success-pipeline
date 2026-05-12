import {
  issuePriorities,
  issuePriorityLabels,
  issueStatuses,
  issueStatusLabels,
  taskBuckets,
  taskBucketLabels,
  taskStatuses,
  taskStatusLabels,
  type UserRecord,
} from "@/lib/domain";

export function OwnerSelect({
  users,
  name = "ownerId",
  defaultValue,
  allowUnassigned = true,
}: {
  users: UserRecord[];
  name?: string;
  defaultValue?: string | null;
  allowUnassigned?: boolean;
}) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} className="select">
      {allowUnassigned ? <option value="">Unassigned</option> : null}
      {users.map((user) => (
        <option key={user.id} value={user.id}>
          {user.name}
        </option>
      ))}
    </select>
  );
}

export function StatusSelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="status" defaultValue={defaultValue ?? "new"} className="select">
      {issueStatuses.map((status) => (
        <option key={status} value={status}>
          {issueStatusLabels[status]}
        </option>
      ))}
    </select>
  );
}

export function PrioritySelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="priority" defaultValue={defaultValue ?? "medium"} className="select">
      {issuePriorities.map((priority) => (
        <option key={priority} value={priority}>
          {issuePriorityLabels[priority]}
        </option>
      ))}
    </select>
  );
}

export function BucketSelect({ defaultValue, name = "bucket" }: { defaultValue?: string; name?: string }) {
  return (
    <select name={name} defaultValue={defaultValue ?? "future"} className="select">
      {taskBuckets.map((bucket) => (
        <option key={bucket} value={bucket}>
          {taskBucketLabels[bucket]}
        </option>
      ))}
    </select>
  );
}

export function TaskStatusSelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="status" defaultValue={defaultValue ?? "todo"} className="select">
      {taskStatuses.map((status) => (
        <option key={status} value={status}>
          {taskStatusLabels[status]}
        </option>
      ))}
    </select>
  );
}
