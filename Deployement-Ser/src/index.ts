
import { createClient } from "redis";
import { copyFinalDist, downloadS3Folder } from "./aws";
import { buildProject } from "./utils";
const subscriber = createClient();
subscriber.connect();

const publisher = createClient();
publisher.connect();

async function main() {
    while(1) {
        const res = await subscriber.brPop("build-queue", 0);
        if (!res) {
            continue;
        }
        const id = res.element;

        try {
            await downloadS3Folder(`output/${id}`);
            await buildProject(id);
            await copyFinalDist(id);
            await publisher.hSet("status", id, "deployed");
        } catch (err) {
            const message = err instanceof Error ? err.message : "build_failed";
            await publisher.hSet("status", id, "failed");
            await publisher.hSet("deployment-failure-reason", id, message);
            console.error("Deployment failed for", id, message);
        }
    }
}
main();