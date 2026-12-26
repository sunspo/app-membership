import * as r0 from "./routes/membership/route";
import * as r1 from "./routes/membership/[id]/route";
import * as r2 from "./routes/membership/officers/route";

export default {
	membership: r0,
	"membership/[id]": r1,
	"membership/officers": r2,
};
