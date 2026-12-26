"use client";

import roster from "./pages/membership/page";
import addParcel from "./pages/membership/new/page";
import officers from "./pages/membership/officers/page";
import importExport from "./pages/membership/import/page";
import layout from "./pages/layout";

export default {
	membership: roster,
	"membership/new": addParcel,
	"membership/officers": officers,
	"membership/import": importExport,
	layout,
};
