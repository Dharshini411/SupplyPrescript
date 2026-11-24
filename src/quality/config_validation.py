from pathlib import Path

REQUIRED_PATHS = [
    "data",
    "src",
    "tests",
    "docs"
]

def validate_project_structure():
    missing = []

    for folder in REQUIRED_PATHS:
        if not Path(folder).exists():
            missing.append(folder)

    if missing:
        print("Missing project folders:", missing)
        return False

    print("Project structure validation successful!")
    return True


if __name__ == "__main__":
    validate_project_structure()
