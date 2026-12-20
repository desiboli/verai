import { closeSync, constants, fstatSync, openSync, readFileSync, writeSync } from "node:fs";

function recordActivity(log: string) {
  const event = JSON.parse(readFileSync(0, "utf8"));
  const { hook_event_name: name, agent_type: role, agent_id: id } = event;
  if (name !== "SubagentStart" && name !== "SubagentStop") return;
  if (![role, id].every((value) => typeof value === "string" && /^[\w:-]{1,100}$/.test(value)))
    return;
  const fd = openSync(
    log,
    constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const file = fstatSync(fd);
    if (file.isFile() && file.nlink === 1) {
      writeSync(
        fd,
        JSON.stringify({ time: new Date().toISOString(), event: name, role, id }) + "\n",
      );
    }
  } finally {
    closeSync(fd);
  }
}

try {
  const log = process.argv[2];
  if (log) recordActivity(log);
} catch (error) {
  if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
    console.error("Could not record agent activity.");
  }
}
