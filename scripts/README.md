# Offline TypeScript project checks

Run this from a checkout with AbhiForge dependencies installed. Use Node 24 and pass the folder containing the root tsconfig.json.

    node scripts/check-project.mjs "D:\Demo\Project"

The command checks local TypeScript files in memory and prints a JSON summary. Diagnostics contain file locations and TypeScript codes. Exit 0 means at least one file was checked with no findings or withheld files. Exit 1 means findings, withheld files or an empty check. Exit 2 indicates an invalid folder, unreadable project or exceeded limit.

- The checker uses the bundled TypeScript compiler and its standard libraries. It follows local tsconfig.*.json inheritance, solution references and path aliases. Composite references with emission enabled supply fresh declaration outputs in memory (32 MiB maximum). No disk writes or project plugins.
- Local .ts, .tsx, .mts, .cts and declaration files are supported. The checker follows root dependencies (including devDependencies) and their runtime, peer and optional dependencies through local node_modules. It selects the nearest installed copy, including hoisted packages, with a limit of 50,000 package lookup attempts. Only manifests and declarations are read from packages. Linked packages are excluded. No installation, JavaScript inputs or outside configuration files. A missing dependency may produce a diagnostic even when another development environment can resolve it.
- The checker skips ignored files, hidden folders, dependency folders, common generated directories and symbolic links. Sensitive or invalid source files are counted as withheld. A blocked or missing config produces a diagnostic. Use a disposable, stable checkout for a reproducible result.
- Limits are 100,000 visited entries, 10,000 snapshot files, 4 MiB per file, 64 MiB total input and 64 configurations. Up to 200 diagnostics are shown. The desktop Quality panel offers the same check in a separate process with a two-minute timeout. Its automatic snapshot check uses smaller limits.

Run node --test scripts/check-project.test.mjs for the disposable regression fixtures.
Set ABHIFORGE_CORPUS=1 to include a strict check of the locally installed Zod v4 sources copied into a disposable project. The fixture excludes upstream tests and uses its own compiler settings.

## Offline Gradle checks for Java

The source checkout also includes a Windows command-line runner for trusted Gradle builds. It uses Docker Desktop Linux containers and the locally installed Gradle 8.14.3 JDK 21 image. It never pulls images. Inspect the file list first, then use the second command only for a project whose build scripts you trust.

    node scripts/gradle-check.mjs --plan "D:\Demo\JavaProject"
    node scripts/gradle-check.mjs --run "D:\Demo\JavaProject"

The plan prints the required image digest, included paths and bytes. The run command takes a fresh snapshot and executes the Gradle check task with network access disabled, no wrapper, no host directory mounts and no inherited Gradle cache. Build scripts execute inside a disposable non-root container. Exit 0 means Gradle returned success for that snapshot. A build may define no test tasks. Exit 1 means the build returned a failure. Exit 2 indicates an invalid snapshot or runtime problem. Build logs are withheld.

Supported inputs are root build.gradle or build.gradle.kts, optional settings.gradle or settings.gradle.kts, and UTF-8 Java sources under src/main/java and src/test/java. Ignored files, wrappers, properties, project caches and resources are omitted. Dependencies and plugins requiring downloads will fail offline. Use a stable project directory. The checker limits input to 20,000 visited entries, 2,000 selected files, 1 MiB per file and 8 MiB total. The container has a 90-second deadline and 1 GiB memory limit.

The preview rejects competing settings files. A root build can include up to 32 projects including intermediate directories using literal lines such as include 'lib', 'app' or include(":services:api", ":services:lib"). The runner rejects missing leaf build files, remapped subprojects and composite builds. Review the preview before approving code.

Terminal also supports sh Test.sh with the pinned Node Alpine image and mvn -o -N validate with the following image. Only the root POM is supplied. This checks the model offline without compiling sources or running unit tests.

    docker --context desktop-linux pull maven@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320

Run node --test scripts/gradle-check.test.mjs with ABHIFORGE_DOCKER=1 for the offline success and failure fixtures. The same runner is available in Terminal with Docker isolation enabled.

## Local module browser journeys

Use a trusted static project and a local installation of Microsoft Edge. The source checkout includes a Playwright runner for multi-file modules and multi-step checks.

    node scripts/browser-check.mjs --run "D:\Demo\Site" "D:\Demo\journey.json"

A journey JSON file can look like this.

    {
      "files": ["index.html", "app.js", "format.mjs", "ui.css"],
      "steps": [
        {"action": "fill", "selector": "#name", "value": "demo"},
        {"action": "click", "selector": "button"},
        {"action": "text", "selector": "output", "value": "Saved demo"},
        {"action": "click", "selector": "#done"},
        {"action": "checked", "selector": "#done"}
      ]
    }

List each HTML, CSS, JS or MJS input explicitly. The first must be an HTML entry page. Use project-relative paths with forward slashes. The runner snapshots up to 32 files of 1 MiB each and 4 MiB total. Give each step a CSS selector. Supported actions are click, fill, visible, text and checked. Include at least one assertion and no more than 30 steps. Use synthetic inputs only, never passwords or real personal data.

Each width (1100 and 390 pixels) gets a fresh browser context. The runner serves listed files from memory under a synthetic origin. It blocks unlisted requests, external connections through the page policy, service workers, popups and WebSocket routes. Browser-level restrictions are not host network isolation. Use only trusted projects. The result records step counts, layout overflow, page error counts and blocked requests. A failure reports the step number without page text. Exit 0 means both runs passed, 1 means a journey failed, and 2 indicates a setup or input problem.

Run node --test scripts/browser-check.test.mjs for disposable fixtures. This tool is separate from the installed Quality panel.
