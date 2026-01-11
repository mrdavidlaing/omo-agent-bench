# gitclean

A simple CLI tool that helps you keep your git repository clean by removing merged branches.

## Features

- 🧹 Remove merged branches locally
- 👀 Preview changes with `--dry-run` flag
- 🌐 Clean remote branches with `--remote` flag
- 🚫 Skip important branches with `--exclude` flag
- ⚡ Fast and safe operations with confirmations

## Installation

```bash
# Global installation
npm install -g gitclean

# Local installation
npm install gitclean
```

## Usage

### Basic Usage

```bash
# Preview what branches would be deleted (recommended first step)
gitclean --dry-run

# Remove merged local branches
gitclean

# Remove merged branches from both local and remote
gitclean --remote

# Exclude specific branches from deletion
gitclean --exclude main,develop,staging

# Combine flags
gitclean --dry-run --remote --exclude main,develop
```

### Command Line Options

| Option | Description | Example |
|--------|-------------|---------|
| `--dry-run` | Preview what would be deleted without actually deleting | `gitclean --dry-run` |
| `--remote` | Also clean up remote branches (origin) | `gitclean --remote` |
| `--exclude` | Comma-separated list of branches to skip | `gitclean --exclude main,develop` |
| `--help` | Show help information | `gitclean --help` |
| `--version` | Show version information | `gitclean --version` |

### Examples

**Safe workflow:**
```bash
# 1. First, see what would be deleted
gitclean --dry-run

# 2. If it looks good, run without dry-run
gitclean

# 3. For remote cleanup
gitclean --dry-run --remote
gitclean --remote
```

**Exclude important branches:**
```bash
# Keep main and develop branches
gitclean --exclude main,develop

# Keep multiple protected branches
gitclean --exclude main,develop,staging,production
```

## Safety Features

- **Dry Run Mode**: Always preview changes before applying them
- **Confirmation**: Interactive confirmation before deleting branches
- **Protected Branches**: Common branches like `main`, `master`, `develop` are excluded by default
- **Remote Safety**: Requires explicit `--remote` flag to touch remote branches

## What it does

### Local Branch Cleaning
- Scans all local branches
- Identifies branches that have been merged into the current branch
- Offers to delete them safely

### Remote Branch Cleaning
- Scans remote branches on `origin`
- Identifies remote branches that have been merged
- Deletes them from the remote repository
- Also cleans up local tracking references

## Requirements

- Node.js 14 or higher
- Git repository with at least one remote (for `--remote` functionality)

## Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## License

MIT License - see the [LICENSE](LICENSE) file for details.

## FAQ

**Q: Will it delete my main branch?**
A: No. The tool excludes common protected branches like `main`, `master`, and `develop` by default.

**Q: Can I recover deleted branches?**
A: Local branches can be recovered using `git reflog` if acted upon quickly. Remote branches require recreation.

**Q: Does it work with other remote names besides 'origin'?**
A: Currently, `--remote` only works with `origin`. Support for multiple remotes is planned.

**Q: What if a branch is merged but I still need it?**
A: Use the `--exclude` flag to protect branches you want to keep, or run with `--dry-run` to review before deletion.