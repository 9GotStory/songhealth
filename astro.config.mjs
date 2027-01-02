// Songhealth's Astro configuration: one server-rendered Astro + EmDash application
// (docs/website-modernization-docs/current/10-system-blueprint.md §20.1, Native Runtime
// Configuration Contract).
//
// - `output: "server"` with @astrojs/node 11.1.15 in standalone mode: the build's own Node entry
//   starts the HTTP server, reading HOST and PORT from the environment when it starts
//   (dist/standalone.js `standalone`).
// - React: EmDash's Admin does not hydrate without @astrojs/react (emdash 1.1.0
//   src/astro/integration/index.ts `missingReactIntegrationWarning`).
// - EmDash's PostgreSQL and local storage adapters. Core migrations run in mode "check" outside
//   `astro dev` and "auto" in it (src/database/migrations/policy.ts
//   `resolveRuntimeMigrationMode`).
//
// The PostgreSQL adapter gets no connection value. EmDash hands its config to a pg Pool
// (src/db/postgres.ts `createDialect`), and pg 8.23.1 fills each field left unset from PGHOST,
// PGPORT, PGDATABASE, PGUSER and PGPASSWORD when a connection's parameters are built
// (lib/connection-parameters.js `val`), so no credential or environment-specific value reaches
// the build output. EmDash's migration commands connect through the variable that
// `migrationConnectionStringEnv` names, EMDASH_MIGRATION_DATABASE_URL, and `astro build` and
// `astro sync` write that name, never its value, into .emdash/migrations.json
// (src/db/adapters.ts `postgres`; src/astro/integration/index.ts `astro:config:done`).
// Media lives at ./media, the application's mount path: an ignored directory in development, the
// persistent media volume in production.
//
// .env.example documents the external configuration names. EmDash reads EMDASH_SITE_URL from the
// environment at run time (src/api/public-url.ts `getEnvSiteUrl`), checks EMDASH_ENCRYPTION_KEY
// when its runtime starts (src/emdash-runtime.ts `validateEncryptionKeyAtStartup`), and finds the
// seed at seed/seed.json (src/astro/integration/virtual-modules.ts `generateSeedModule`).

import { fileURLToPath } from "node:url";

import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import emdash, { local } from "emdash/astro";
import { postgres } from "emdash/db";
import { EGP_IMPORTER_PLUGIN } from "./src/lib/egp-announcements.ts";
import { OFFICE_CONTACT_PLUGIN } from "./src/lib/office-contact-settings.ts";
import { ANUPHAN, MITR, fontVariants } from "./src/lib/typefaces.ts";

// Fail-fast runtime configuration validation. `astro dev`, `astro build`, `astro sync` and
// `astro preview` each load this file (astro 7.4.14 dist/core/config/config.js `resolveConfig`),
// so the required inputs are validated here: each
// must be present and well formed, and the PG* inputs and EMDASH_MIGRATION_DATABASE_URL must
// agree on the database's non-secret identity (host, port, database, user). The load fails
// closed, listing every problem found. Errors name fields and components only and never echo a
// configured value, password, full URL or secret; nothing is logged on success.

const POSTGRESQL_URL_PROTOCOLS = new Set(["postgres:", "postgresql:"]);
// A migration URL may omit the port; it then targets the PostgreSQL default,
// which is the port identity the PG* inputs must agree with.
const POSTGRESQL_DEFAULT_PORT = "5432";
// pg 8.23.1 parses the migration URL with pg-connection-string 2.14.1
// (lib/connection-parameters.js). The parser copies every query option into the connection
// config, and a host, port or user option replaces the URL's own (pg-connection-string
// index.js `parse`), so such an option could aim the migration at another database than the
// identity checked here. Any of them fails closed. A database option fails too, although the
// parser takes the database from the path, and keys match in any case. Other options, such as
// SSL settings, pass.
const IDENTITY_OVERRIDE_QUERY_KEYS = new Set(["host", "port", "user", "database"]);

const REQUIRED_INPUT_NAMES = [
  "PGHOST",
  "PGPORT",
  "PGDATABASE",
  "PGUSER",
  "PGPASSWORD",
  "EMDASH_MIGRATION_DATABASE_URL",
  "EMDASH_SITE_URL",
  "HOST",
  "PORT",
  "EMDASH_ENCRYPTION_KEY",
];

/** @param {string | undefined} value */
function isMissingInput(value) {
  return typeof value !== "string" || value.trim() === "";
}

/** @param {string | undefined} value */
function isTcpPort(value) {
  return /^[0-9]+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535;
}

/** @param {URL} url */
function databaseNameFromUrl(url) {
  return url.pathname.replace(/^\//, "");
}

// A public origin is exactly scheme://host[:port]: an absolute http:// or
// https:// URL with a non-empty host and no userinfo, path, query, or
// fragment (.env.example documents the form with no trailing slash).
// Acceptance requires the unmodified input to equal its own canonical WHATWG
// origin serialization (url.origin), which contains exactly that form and
// nothing else — so a missing, doubled, or backslashed authority separator,
// surrounding or control whitespace, userinfo, path, query, fragment, or
// trailing slash (anything the parser would silently normalize away) makes
// the input differ from its origin form and fails closed.
/** @param {string | undefined} value */
function parseAbsoluteHttpOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const isOrigin =
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.hostname !== "" &&
    value === url.origin;
  return isOrigin ? url : null;
}

/** @param {Record<string, string | undefined>} env */
function validateRuntimeConfiguration(env) {
  const problems = [];
  const missing = REQUIRED_INPUT_NAMES.filter((name) => isMissingInput(env[name]));
  for (const name of missing) {
    problems.push(`missing required input ${name}`);
  }

  for (const name of ["PGPORT", "PORT"]) {
    if (!missing.includes(name) && !isTcpPort(env[name])) {
      problems.push(`input ${name} must be a TCP port number from 1 to 65535`);
    }
  }

  if (
    !missing.includes("EMDASH_SITE_URL") &&
    parseAbsoluteHttpOrigin(env.EMDASH_SITE_URL) === null
  ) {
    problems.push(
      "input EMDASH_SITE_URL must be an absolute http:// or https:// origin (scheme, host, optional port only: no userinfo, path, query, or fragment)",
    );
  }

  let migrationUrl = null;
  if (!missing.includes("EMDASH_MIGRATION_DATABASE_URL")) {
    try {
      migrationUrl = new URL(env.EMDASH_MIGRATION_DATABASE_URL);
    } catch {
      migrationUrl = null;
    }
    if (migrationUrl === null || !POSTGRESQL_URL_PROTOCOLS.has(migrationUrl.protocol)) {
      problems.push(
        "input EMDASH_MIGRATION_DATABASE_URL must be a PostgreSQL connection URL (scheme postgresql:// or postgres://)",
      );
    } else {
      if (migrationUrl.username === "" || databaseNameFromUrl(migrationUrl) === "") {
        problems.push(
          "input EMDASH_MIGRATION_DATABASE_URL must include its user and database identity components",
        );
      }
      if (
        [...migrationUrl.searchParams.keys()].some((key) =>
          IDENTITY_OVERRIDE_QUERY_KEYS.has(key.toLowerCase()),
        )
      ) {
        problems.push(
          "input EMDASH_MIGRATION_DATABASE_URL must not carry connection options that can override its PostgreSQL identity components (host, port, user, database)",
        );
      }
    }
  }

  const identityComparable =
    migrationUrl !== null &&
    POSTGRESQL_URL_PROTOCOLS.has(migrationUrl.protocol) &&
    migrationUrl.username !== "" &&
    databaseNameFromUrl(migrationUrl) !== "" &&
    ["PGHOST", "PGPORT", "PGDATABASE", "PGUSER"].every((name) => !missing.includes(name));
  if (identityComparable) {
    const urlPort = migrationUrl.port === "" ? POSTGRESQL_DEFAULT_PORT : migrationUrl.port;
    if (env.PGHOST.toLowerCase() !== migrationUrl.hostname) {
      problems.push("host identity disagrees between PGHOST and EMDASH_MIGRATION_DATABASE_URL");
    }
    if (env.PGPORT !== urlPort) {
      problems.push("port identity disagrees between PGPORT and EMDASH_MIGRATION_DATABASE_URL");
    }
    if (env.PGDATABASE !== databaseNameFromUrl(migrationUrl)) {
      problems.push(
        "database identity disagrees between PGDATABASE and EMDASH_MIGRATION_DATABASE_URL",
      );
    }
    if (env.PGUSER !== migrationUrl.username) {
      problems.push("user identity disagrees between PGUSER and EMDASH_MIGRATION_DATABASE_URL");
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Songhealth runtime configuration is invalid (see .env.example): ${problems.join("; ")}`,
    );
  }
}

validateRuntimeConfiguration(process.env);

export default defineConfig({
  output: "server",
  // A page is drawn whole before any of it is sent (@astrojs/runtime 0.1.4
  // dist/internal/server/render/page.js `renderPage`), so a page that fails while it is drawn, as
  // when the database is down, answers 500 with src/pages/500.astro. Streamed, a page whose own
  // part reads nothing had sent its 200 before the layout's read failed, and the visitor got a
  // broken page (#716 comment 8286006128, item 3). The option is experimental in @astrojs/node
  // 11.1.15 (dist/types.d.ts), so an upgrade of the adapter reads the pages with the database down
  // again, on the built image, by scripts/database-down.ts (docs/design/DESIGN.md §7.8).
  adapter: node({ mode: "standalone", experimentalDisableStreaming: true }),
  // Application server boundary (blueprint §20.1): Astro's server options take the validated
  // HOST and PORT, so `astro dev` and `astro preview` bind exactly the configured address instead
  // of a default `localhost` that may resolve differently from the configured loopback. The port
  // becomes the number Astro's schema requires (astro 7.4.14 dist/core/config/schemas/base.js).
  // The built standalone server reads HOST and PORT itself when it starts (@astrojs/node 11.1.15
  // dist/standalone.js), so production behaviour is unchanged.
  server: {
    host: process.env.HOST,
    port: Number(process.env.PORT),
  },
  // Feature 003 (#52): `astro dev` serves public pages as citizens get them.
  // The dev toolbar would add its client scripts and overlay to every page and
  // annotate the server-rendered HTML (including the Feature 001 marker), so
  // the browser suites and Product Owner review would see a different page.
  // In astro 7.4.14 the source annotations are on only while the toolbar is,
  // and never in Vite's test mode (astro's @astrojs/vite-plugin-astro 0.1.6
  // dist/internal/core/compile/compile.js, `annotateSourceFile`). Production
  // builds never include the toolbar.
  devToolbar: {
    enabled: false,
  },
  // Public presentation (ADR 0001): Tailwind CSS v4 through its official Vite
  // plugin. It generates CSS at build time and ships no client JavaScript; the
  // design tokens live in src/styles/global.css.
  vite: {
    plugins: [tailwindcss()],
  },
  // The public site's typefaces (#693; spec #692 "Foundations"): Anuphan for text and
  // Mitr for headings and titles, self-hosted through Astro's Fonts API. The local provider serves
  // the committed files (src/assets/fonts/, with their OFL licences and provenance) from the site's
  // own origin, so no page sends a font request elsewhere. Mitr has no fallback of its own: its
  // text takes Anuphan, the next family of the heading's stack (src/styles/global.css
  // --font-heading), until its files arrive. With Astro 7.4.14's default, sans-serif
  // (dist/assets/fonts/constants.js), metric copies of local fonts would stand before Anuphan
  // (dist/assets/fonts/core/optimize-fallbacks.js).
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Anuphan",
      cssVariable: "--font-anuphan",
      options: { variants: fontVariants(ANUPHAN) },
    },
    {
      provider: fontProviders.local(),
      name: "Mitr",
      cssVariable: "--font-mitr",
      fallbacks: [],
      options: { variants: fontVariants(MITR) },
    },
  ],
  integrations: [
    react(),
    emdash({
      database: postgres({
        migrationConnectionStringEnv: "EMDASH_MIGRATION_DATABASE_URL",
      }),
      storage: local({
        directory: "./media",
        baseUrl: "/_emdash/api/media/file",
      }),
      migrations: {
        runtime: "check",
        dev: "auto",
      },
      // The Songhealth Office Contact plugin (#62): a native-format plugin whose entrypoint
      // exports createPlugin() (emdash 1.1.0 src/astro/integration/runtime.ts PluginDescriptor).
      // The path is absolute, so it resolves the same under the development runtime's /src root.
      plugins: [
        {
          ...OFFICE_CONTACT_PLUGIN,
          entrypoint: fileURLToPath(new URL("./src/plugins/office-contact.ts", import.meta.url)),
        },
        // The e-GP importer (#681), registered the same way.
        {
          ...EGP_IMPORTER_PLUGIN,
          entrypoint: fileURLToPath(new URL("./src/plugins/egp-importer.ts", import.meta.url)),
        },
      ],
      // The admin change log (#115; ADR 0005) wraps EmDash's whole request pipeline, so it also
      // logs the refusals EmDash's own middleware answers (emdash 1.1.0
      // src/astro/integration/runtime.ts `middleware`; #115 comment 6559591057).
      middleware: {
        outer: fileURLToPath(new URL("./src/middleware/admin-change-log.ts", import.meta.url)),
      },
      // MCP stays off in V1: it runs publish, schema, taxonomy and menu tools behind one path,
      // which the admin change log cannot tell apart (ADR 0005; emdash 1.1.0
      // src/astro/integration/index.ts injects `/_emdash/api/mcp` unless `mcp` is false).
      mcp: false,
    }),
  ],
});
