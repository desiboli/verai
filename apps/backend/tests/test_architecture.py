from pathlib import Path

import verai


def test_import_linter_can_see_every_python_package() -> None:
    root = Path(verai.__file__).parent
    missing = {
        directory
        for source in root.rglob("*.py")
        for directory in source.relative_to(root).parents
        if not (root / directory / "__init__.py").is_file()
    }
    assert not missing, (
        f"Missing package markers hide imports from lint-imports: {missing}"
    )
