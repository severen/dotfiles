/**
 * Resolve Pi's packages from its global install, as Pi does for the
 * extensions it loads. Load this before running tests:
 *
 *   node --import ./testing/register.mjs --test
 *
 * Packages that resolve normally are left alone, so this only fills in the
 * ones Pi would otherwise supply (`@earendil-works/*`, `typebox`, ...). Only
 * a missing package triggers the fallback; other resolution errors propagate
 * unchanged.
 */

import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

/** Pi's global `node_modules`, matching the paths in `tsconfig.json`. */
const PI_MODULES_URL = pathToFileURL("/usr/lib/node_modules/pi/node_modules/");

/** Regex for specifiers that name a path or URL rather than a package. */
const NON_PACKAGE_SPECIFIER = /^(?:\.|\/|[a-z][a-z\d+.-]*:)/i;

/** Return whether a resolution error means the package could not be found. */
function isModuleNotFound(error) {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "ERR_MODULE_NOT_FOUND"
  );
}

// Retry bare package specifiers from Pi's install when normal resolution
// cannot find the package.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (NON_PACKAGE_SPECIFIER.test(specifier) || !isModuleNotFound(error)) {
        throw error;
      }

      return nextResolve(specifier, {
        ...context,
        parentURL: PI_MODULES_URL.href,
      });
    }
  },
});
