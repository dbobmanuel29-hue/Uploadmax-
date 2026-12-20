// CompressBase's published browser modules run locally in the visitor's browser.
// The original media file is never sent to PostMax or CompressBase by these tools.
import { patchVideo } from "https://compressbase.com/method-api/client.mjs";
import { downscaleVideo } from "https://compressbase.com/method-api/downscale.mjs";

window.PostMaxCompressBase = { patchVideo, downscaleVideo };
