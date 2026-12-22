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
}


def suppressions(source: str) -> Counter[str]:
    tokens = tokenize.generate_tokens(io.StringIO(source).readline)
    matches = Counter(
        token.string
        for token in tokens
        if token.type == tokenize.COMMENT
        and re.search(
            r"#\s*(noqa|type:\s*ignore|pyright:\s*ignore)\b",
            token.string,
            re.IGNORECASE,
        )
    )
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Call) and ast.unparse(node.func) in RESTRICTIONS:
            matches[ast.unparse(node)] += 1
        if isinstance(node, ast.Attribute) and ast.unparse(node) in RESTRICTIONS:
            matches[ast.unparse(node)] += 1
    return matches


before, after = json.load(sys.stdin)
print("review" if suppressions(after) - suppressions(before) else "clear")
