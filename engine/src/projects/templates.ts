import fs from "node:fs";
import path from "node:path";

export type TemplateId = "vanilla" | "vite-react";

export interface TemplateSpec {
  id: TemplateId;
  label: string;
  /** Empty string means "served statically, no process to spawn". `{{PORT}}` is substituted at spawn time. */
  devCommand: string;
  buildCommand: string;
  buildOutputDir: string;
  scaffold: (dir: string, projectId: string) => void;
}

function write(dir: string, relPath: string, content: string) {
  const full = path.join(dir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function scaffoldVanilla(dir: string) {
  write(
    dir,
    "index.html",
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New App</title>
    <link rel="stylesheet" href="./style.css" />
  </head>
  <body>
    <h1>Hello! Tell Claude what to build.</h1>
    <script src="./script.js"></script>
  </body>
</html>
`
  );
  write(dir, "style.css", `body { font-family: system-ui, sans-serif; margin: 2rem; }\n`);
  write(dir, "script.js", `console.log("ready");\n`);
}

/**
 * A minimal, hand-authored Vite + React + TS scaffold (not `npm create vite`)
 * so we have full control over injecting the `/preview/<id>/` base path and
 * HMR websocket config the reverse proxy requires.
 */
function scaffoldViteReact(dir: string, projectId: string) {
  const previewBase = `/preview/${projectId}/`;

  write(
    dir,
    "package.json",
    JSON.stringify(
      {
        name: "app",
        private: true,
        version: "0.0.1",
        type: "module",
        scripts: {
          dev: "vite",
          build: "vite build",
        },
        dependencies: {
          react: "^18.3.1",
          "react-dom": "^18.3.1",
        },
        devDependencies: {
          "@types/react": "^18.3.18",
          "@types/react-dom": "^18.3.5",
          "@vitejs/plugin-react": "^4.3.4",
          typescript: "^5.7.3",
          vite: "^6.0.7",
        },
      },
      null,
      2
    )
  );

  write(
    dir,
    "vite.config.ts",
    `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base + hmr are set so this dev server works correctly when reverse-proxied
// by the engine under ${JSON.stringify(previewBase)} instead of served at the origin root.
export default defineConfig({
  plugins: [react()],
  base: ${JSON.stringify(previewBase)},
  server: {
    hmr: {
      clientPort: 443,
      path: ${JSON.stringify(previewBase + "__hmr")},
    },
  },
});
`
  );

  write(
    dir,
    "tsconfig.json",
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2022", "DOM"],
          module: "ESNext",
          moduleResolution: "Bundler",
          jsx: "react-jsx",
          strict: true,
          skipLibCheck: true,
        },
        include: ["src"],
      },
      null,
      2
    )
  );

  write(
    dir,
    "index.html",
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
  );

  write(
    dir,
    "src/main.tsx",
    `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`
  );

  write(
    dir,
    "src/App.tsx",
    `export default function App() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", margin: "2rem" }}>
      <h1>Hello! Tell Claude what to build.</h1>
    </div>
  );
}
`
  );
}

export const templates: Record<TemplateId, TemplateSpec> = {
  vanilla: {
    id: "vanilla",
    label: "Plain HTML/CSS/JS",
    devCommand: "",
    buildCommand: "",
    buildOutputDir: ".",
    scaffold: scaffoldVanilla,
  },
  "vite-react": {
    id: "vite-react",
    label: "React (Vite)",
    devCommand: "npm run dev -- --port {{PORT}} --strictPort --host 127.0.0.1",
    buildCommand: "npm run build",
    buildOutputDir: "dist",
    scaffold: scaffoldViteReact,
  },
};
