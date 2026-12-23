import io
import json
import sys
import tokenize


def comments(source: str) -> list[int]:
    tokens = tokenize.generate_tokens(io.StringIO(source, newline=None).readline)
    return [
        token.start[0]
        for token in tokens
        if token.type == tokenize.COMMENT
        and not (token.start == (1, 0) and token.string.startswith("#!"))
    ]


if __name__ == "__main__":
    json.dump([comments(source) for source in json.load(sys.stdin)], sys.stdout)
