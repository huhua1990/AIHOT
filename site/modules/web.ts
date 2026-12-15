// What the site's modules add to the web pages (site/modules/index.ts).
import type { WebModule } from "@aihot/web/modules";
import nbaWebModule from "../../modules/nba/web.tsx";

export const WEB_MODULES: readonly WebModule[] = [nbaWebModule];
