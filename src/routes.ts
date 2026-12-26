import * as r0 from "./routes/membership/route";
import * as r1 from "./routes/membership/[id]/route";
import * as r2 from "./routes/membership/officers/route";
import * as r3 from "./routes/membership/export/route";
import * as r4 from "./routes/membership/import/route";
import * as r5 from "./routes/membership/parcel/[id]/route";
import * as r6 from "./routes/membership/prefs/route";

export default {
	membership: r0,
	"membership/[id]": r1,
	"membership/officers": r2,
	"membership/export": r3,
	"membership/import": r4,
	"membership/parcel/[id]": r5,
	"membership/prefs": r6,
};
