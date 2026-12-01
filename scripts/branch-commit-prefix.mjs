import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const messagePath = process.argv[2]
if (!messagePath) {
  console.error("Commit message file path is required")
  process.exit(1)
}

const branch = execFileSync("git", ["branch", "--show-current"], {
  encoding: "utf8",
}).trim()

const excludedBranches = new Set(["main", "staging-release"])

if (branch && !excludedBranches.has(branch)) {
  const message = readFileSync(messagePath, "utf8")
  const prefix = branch.toUpperCase()
  const content = execFileSync("git", ["stripspace", "--strip-comments"], {
    input: message,
    encoding: "utf8",
  })

  if (content.trim() && !message.startsWith(`${prefix} `)) {
    writeFileSync(messagePath, `${prefix} ${message}`)
  }
}
