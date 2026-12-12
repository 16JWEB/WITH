"""Look up and record locally verified development work."""

import argparse
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from html import escape, unescape
import os
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile


MODULES = (
    "mocap", "joint-correction", "retargeting", "character", "comfyui",
    "video", "blender", "deployment", "knowledge",
)
ID_PATTERN = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
KST = timezone(timedelta(hours=9))


def identifier(value):
    if len(value) > 80 or not ID_PATTERN.fullmatch(value):
        raise argparse.ArgumentTypeError("Use a lowercase hyphenated identifier (1 to 80 characters).")
    return value


def cell(value):
    clean = " ".join(value.split())
    if not clean:
        raise ValueError("Registry fields must contain text.")
    return escape(clean, quote=False).replace("\\", "&#92;").replace("|", "&#124;")


def fields(row):
    return tuple(part.strip() for part in row.strip().strip("|").split("|"))


def row(values):
    return "| " + " | ".join(values) + " |"


def section(document, name):
    begin, end = f"<!-- knowledge:{name} -->\n", f"<!-- /knowledge:{name} -->"
    if document.count(begin) != 1 or document.count(end) != 1:
        raise ValueError(f"Expected one {name} section in TECH_REGISTRY.md.")
    start = document.index(begin) + len(begin)
    stop = document.index(end)
    if stop <= start:
        raise ValueError(f"Invalid order of {name} section markers.")
    lines = document[start:stop].strip().splitlines()
    if len(lines) < 2 or any(not line.startswith("|") for line in lines):
        raise ValueError(f"Expected a Markdown table in the {name} section.")
    header, divider = lines[:2]
    count = len(fields(header))
    rows = [fields(line) for line in lines[2:]]
    if len(fields(divider)) != count or any(len(item) != count for item in rows):
        raise ValueError(f"Inconsistent columns in {name} section.")
    ids = [item[0] for item in rows]
    if len(set(ids)) != len(ids):
        raise ValueError(f"Duplicate identifiers in {name} section.")
    return start, stop, [header, divider], rows


def replace_table(document, name, rows):
    start, stop, header, _ = section(document, name)
    return document[:start] + "\n".join([*header, *(row(item) for item in rows)]) + "\n" + document[stop:]


def checkpoints(history):
    latest = {}
    for task, module, stamp, status, summary, evidence, next_step in history:
        latest[module] = (module, task, stamp, status, summary, evidence, next_step)
    return [latest[module] for module in MODULES if module in latest]


def read_registry(registry):
    document = registry.read_text(encoding="utf-8")
    _, _, _, techniques = section(document, "technologies")
    _, _, _, history = section(document, "history")
    _, _, _, saved_checkpoints = section(document, "checkpoints")
    for rows, width, name in ((techniques, 6, "technologies"), (history, 7, "history")):
        for item in rows:
            if len(item) != width or not ID_PATTERN.fullmatch(item[0]) or item[1] not in MODULES:
                raise ValueError(f"Invalid ID, module or columns in {name}: {item[0]}")
    if saved_checkpoints != checkpoints(history):
        raise ValueError("Checkpoint table does not match the development history.")
    return document, techniques, history


@contextmanager
def lock_registry(registry):
    lock_path = registry.with_suffix(".lock")
    with lock_path.open("a+b") as handle:
        if not handle.tell():
            handle.write(b"0")
            handle.flush()
        handle.seek(0)
        if os.name == "nt":
            import msvcrt

            msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
        else:
            import fcntl

            fcntl.flock(handle, fcntl.LOCK_EX)
        yield


def atomic_write(path, content):
    temporary = None
    try:
        with NamedTemporaryFile(mode="w", encoding="utf-8", newline="\n",
                                dir=path.parent, prefix=".registry-", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def evidence_files(workspace, evidence):
    paths = []
    for value in evidence:
        path = (workspace / value).resolve(strict=True)
        if not path.is_file() or not path.is_relative_to(workspace):
            raise ValueError("Evidence must be an existing file inside the workspace.")
        relative = path.relative_to(workspace).as_posix()
        if relative not in paths:
            paths.append(relative)
    return cell(", ".join(paths)) if paths else "—"


def complete(args):
    evidence = evidence_files(args.workspace, args.evidence)
    tech = (args.tech_id, args.tech_name, args.entrypoint, args.scope)
    if any(tech) and not all(tech):
        raise ValueError("Supply --tech-id, --tech-name, --entrypoint and --scope together.")
    if args.status == "verified" and evidence == "—":
        raise ValueError("Verified work requires at least one --evidence file.")
    if args.tech_id and args.status != "verified":
        raise ValueError("Register a technique only after its verification passes.")

    with lock_registry(args.registry):
        document, techniques, history = read_registry(args.registry)
        if args.tech_id:
            entry = (
                args.tech_id, args.module, cell(args.tech_name), cell(args.entrypoint),
                cell(args.scope), evidence,
            )
            for index, previous in enumerate(techniques):
                if previous[0] == args.tech_id:
                    if previous[1] != args.module:
                        raise ValueError(f"Technique {args.tech_id} already belongs to {previous[1]}.")
                    techniques[index] = entry
                    break
            else:
                techniques.append(entry)

        previous = next((item for item in history if item[0] == args.task), None)
        if previous and previous[1] != args.module:
            raise ValueError(f"Task {args.task} already belongs to {previous[1]}.")
        result = (args.status, cell(args.summary), evidence, cell(args.next_step))
        if previous is None or previous[3:] != result:
            stamp = datetime.now(KST).isoformat(timespec="seconds")
            history = [item for item in history if item[0] != args.task]
            history.append((args.task, args.module, stamp, *result))

        updated = replace_table(document, "technologies", techniques)
        updated = replace_table(updated, "history", history)
        updated = replace_table(updated, "checkpoints", checkpoints(history))
        if updated == document:
            print(f"Already recorded: {args.task}")
        else:
            atomic_write(args.registry, updated)
            print(f"Recorded: {args.task} ({args.status})")
        print(args.registry)


def start(args):
    _, techniques, history = read_registry(args.registry)
    matches = [item for item in techniques if not args.module or item[1] == args.module]
    if args.query:
        terms = args.query.casefold().split()
        matches = [item for item in matches if all(term in unescape(" ".join(item)).casefold() for term in terms)]
    print(f"Registry: {args.registry}")
    print(" · ".join(MODULES))
    for tech_id, module, name, entry, scope, evidence in matches:
        print(unescape(f"\n[{module}] {tech_id} — {name}\n  {entry}\n  {scope}\n  {evidence}"))
    if not matches:
        print("\nNo matching technique. Try the module without a search term.")
    for module, task, stamp, status, summary, evidence, next_step in checkpoints(history):
        if not args.module or module == args.module:
            print(unescape(f"\nCheckpoint [{module}] {task} {stamp} ({status})\n  {summary}\n  {evidence}\n  {next_step}"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workspace", required=True, type=Path, help="Root used to resolve evidence paths.")
    parser.add_argument("--registry", type=Path, default=Path(__file__).with_name("knowledge") / "TECH_REGISTRY.md")
    commands = parser.add_subparsers(dest="command", required=True)
    lookup = commands.add_parser("start", help="Read matching techniques and latest module checkpoints.")
    lookup.add_argument("--module", choices=MODULES)
    lookup.add_argument("--query")
    record = commands.add_parser("complete", help="Update history, checkpoint and optional verified technique.")
    record.add_argument("--task", required=True, type=identifier)
    record.add_argument("--module", required=True, choices=MODULES)
    record.add_argument("--status", required=True, choices=("verified", "partial", "blocked"))
    record.add_argument("--summary", required=True)
    record.add_argument("--evidence", action="append", default=[])
    record.add_argument("--next-step", default="—")
    record.add_argument("--tech-id", type=identifier)
    record.add_argument("--tech-name")
    record.add_argument("--entrypoint")
    record.add_argument("--scope")
    commands.add_parser("check", help="Validate registry tables and report counts.")
    args = parser.parse_args()
    try:
        args.workspace = args.workspace.resolve(strict=True)
        if not args.workspace.is_dir():
            raise ValueError("Workspace must be a directory.")
        if args.command == "start":
            start(args)
        elif args.command == "complete":
            complete(args)
        else:
            _, techniques, history = read_registry(args.registry)
            print(f"{len(techniques)} techniques, {len(history)} development records")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
