import ast
import io
import json
import re
import sys
import tokenize
from collections import Counter

RESTRICTIONS = {
    "pytest.mark.skip",
    "pytest.mark.skipif",
    "pytest.mark.xfail",
    "pytest.skip",
    "pytest.xfail",
    "pytest.importorskip",
}
DIRECTIVE = re.compile(
    r"#\s*(?:(?:(?:ruff|flake8):\s*)?noqa\b|type:\s*ignore\b|pyright:(?!\s*strict\s*$))",
    re.IGNORECASE,
)


def resolve_pytest_names(tree: ast.Module) -> dict[str, str]:
    names: dict[str, str] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for module in node.names:
                if module.name == "pytest":
                    names[module.asname or module.name] = "pytest"
        if isinstance(node, ast.ImportFrom) and node.module == "pytest":
            for member in node.names:
                names[member.asname or member.name] = f"pytest.{member.name}"
    return names


def suppressions(source: str) -> Counter[str]:
    tokens = tokenize.generate_tokens(io.StringIO(source).readline)
    matches = Counter(
        token.string
        for token in tokens
        if token.type == tokenize.COMMENT and DIRECTIVE.search(token.string)
    )
    tree = ast.parse(source)
    names = resolve_pytest_names(tree)
    for node in ast.walk(tree):
        if not isinstance(node, (ast.Call, ast.Attribute, ast.Name)):
            continue
        target = ast.unparse(node.func if isinstance(node, ast.Call) else node)
        root, dot, member = target.partition(".")
        if names.get(root, root) + dot + member in RESTRICTIONS:
            matches[ast.unparse(node)] += 1
    return matches


before, after = json.load(sys.stdin)
print("review" if suppressions(after) - suppressions(before) else "clear")
